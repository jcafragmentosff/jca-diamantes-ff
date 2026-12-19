
const ITERATIONS = 210000;

function randomToken(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...data))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256"
    },
    key,
    256
  );

  const toHex = bytes =>
    Array.from(bytes)
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");

  return `pbkdf2$${ITERATIONS}$${toHex(salt)}$${toHex(new Uint8Array(bits))}`;
}

async function hashToken(token) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );

  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.DB) {
      return Response.json(
        { ok: false, error: "Base de datos no disponible" },
        { status: 500 }
      );
    }

    const body = await request.json();

    const nombre = String(body.nombre || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (nombre.length < 2 || nombre.length > 80) {
      return Response.json(
        { ok: false, error: "Nombre inválido" },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return Response.json(
        { ok: false, error: "Correo electrónico inválido" },
        { status: 400 }
      );
    }

    if (password.length < 10 || password.length > 128) {
      return Response.json(
        { ok: false, error: "La contraseña debe tener entre 10 y 128 caracteres" },
        { status: 400 }
      );
    }

    const existing = await env.DB.prepare(
      "SELECT id FROM usuarios WHERE email = ? LIMIT 1"
    ).bind(email).first();

    if (existing) {
      return Response.json(
        { ok: false, error: "Este correo ya está registrado" },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const sessionId = crypto.randomUUID();
    const sessionToken = randomToken();
    const tokenHash = await hashToken(sessionToken);
    const passwordHash = await hashPassword(password);

    const expiration = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO usuarios
         (id, nombre, email, password_hash)
         VALUES (?, ?, ?, ?)`
      ).bind(userId, nombre, email, passwordHash),

      env.DB.prepare(
        `INSERT INTO billeteras (usuario_id, saldo_centimos)
         VALUES (?, 0)`
      ).bind(userId),

      env.DB.prepare(
        `INSERT INTO sesiones
         (id, usuario_id, token_hash, expira_en)
         VALUES (?, ?, ?, ?)`
      ).bind(sessionId, userId, tokenHash, expiration)
    ]);

    return new Response(
      JSON.stringify({
        ok: true,
        mensaje: "Cuenta creada correctamente",
        usuario: { id: userId, nombre, email }
      }),
      {
        status: 201,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Set-Cookie":
            `jca_session=${sessionToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`
        }
      }
    );

  } catch (error) {
    return Response.json(
      { ok: false, error: "No se pudo completar el registro" },
      { status: 500 }
    );
  }
}
