import type { APIRoute } from "astro";
import { loadDefaultFont } from "../../../lib/3d/font";
import { parseKeychainParams } from "../../../lib/keychain/params";
import { buildKeychainGeometry } from "../../../lib/keychain/pipeline";
import { keychainToSvg } from "../../../lib/keychain/svg";

/**
 * POST /api/keychain/preview (público)
 * Devuelve un SVG con la placa (y su agujero de argolla) + el texto en relieve.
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

  const parsed = parseKeychainParams(body);
  if (!parsed.ok) return jsonError(400, parsed.error);

  try {
    const font = await loadDefaultFont();
    const geo = buildKeychainGeometry(font, parsed.params);
    const svg = keychainToSvg(geo);
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[keychain/preview] error:", err);
    return jsonError(500, "No se pudo generar el preview.");
  }
};
