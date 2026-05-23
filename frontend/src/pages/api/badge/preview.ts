import type { APIRoute } from "astro";
import { loadDefaultFont } from "../../../lib/3d/font";
import { parseBadgeParams } from "../../../lib/badge/params";
import { buildBadgePolygons } from "../../../lib/badge/pipeline";
import { badgeToSvg } from "../../../lib/badge/svg";

/**
 * POST /api/badge/preview (público)
 *
 * Recibe los parámetros del badge y devuelve un SVG con las 3 capas pintadas.
 * Es liviano (no rasteriza), pensado para preview en vivo mientras el usuario
 * ajusta los controles.
 */

function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "JSON inválido.");
  }

  const parsed = parseBadgeParams(body);
  if (!parsed.ok) return jsonError(400, parsed.error);

  try {
    const font = await loadDefaultFont();
    const poly = buildBadgePolygons(font, parsed.params);
    const svg = badgeToSvg(poly);
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[badge/preview] error:", err);
    return jsonError(500, "No se pudo generar el preview.");
  }
};
