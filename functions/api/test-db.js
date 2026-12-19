
export async function onRequest(context) {
  try {
    const db = context.env.DB;

    if (!db) {
      return Response.json(
        { ok: false, error: "D1 no está conectado" },
        { status: 500 }
      );
    }

    const result = await db.prepare(
      "SELECT COUNT(*) AS total FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    ).first();

    return Response.json({
      ok: true,
      mensaje: "Conexión con D1 correcta",
      tablas: result.total
    });

  } catch (error) {
    return Response.json(
      { ok: false, error: "No se pudo consultar la base de datos" },
      { status: 500 }
    );
  }
}
