
export async function onRequestGet({ request }) {
  const { searchParams } = new URL(request.url);
  const uid = searchParams.get("uid");

  if (!uid || !/^\d{5,15}$/.test(uid)) {
    return Response.json(
      { ok: false, error: "UID inválido" },
      { status: 400 }
    );
  }

  try {
    const url = new URL("https://freefireapis.lat/GetPlayer");
    url.searchParams.set("uid", uid);
    url.searchParams.set("region", "SAC");
    url.searchParams.set("formatar", "true");

    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      return Response.json(
        { ok: false, error: "Servicio de consulta no disponible" },
        { status: 502 }
      );
    }

    const data = await response.json();

    const nickname =
      data?.result?.accountInfo?.accountName ||
      data?.result?.Nickname ||
      data?.result?.nickname ||
      data?.accountInfo?.accountName;

    if (!nickname) {
      return Response.json(
        { ok: false, error: "No se encontró el nickname", detalle: data },
        { status: 404 }
      );
    }

    return Response.json({
      ok: true,
      uid,
      nickname,
      region: "SAC"
    });

  } catch {
    return Response.json(
      { ok: false, error: "Error al consultar el servicio" },
      { status: 502 }
    );
  }
}
