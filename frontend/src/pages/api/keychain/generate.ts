import type { APIRoute } from "astro";
import { zipSync } from "fflate";
import { loadDefaultFont } from "../../../lib/3d/font";
import { parseKeychainParams } from "../../../lib/keychain/params";
import { buildKeychainLayers } from "../../../lib/keychain/pipeline";
import { meshesTo3mf, type NamedMesh } from "../../../lib/3d/threemf";
import { meshToStlBinary } from "../../../lib/3d/stl";

/**
 * POST /api/keychain/generate (público, con rate-limit)
 * Genera el llavero: placa + texto. fmt = "3mf" | "stl" | "all".
 */

const lastByIp = new Map<string, number>();
const RATE_LIMIT_MS = 3000;

function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fileResponse(data: Uint8Array, filename: string, contentType: string): Response {
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(data.length),
    },
  });
}

function safeName(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "llavero";
}

export const POST: APIRoute = async ({ request }) => {
  const ip = getClientIp(request);
  const now = Date.now();
  if (now - (lastByIp.get(ip) ?? 0) < RATE_LIMIT_MS) {
    return jsonError(429, "Esperá un momento antes de generar otro llavero.");
  }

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
    const layers = buildKeychainLayers(font, parsed.params);
    const parts: NamedMesh[] = [
      { mesh: layers.base, name: "placa" },
      { mesh: layers.text, name: "texto" },
    ];
    const name = safeName(parsed.params.text);
    lastByIp.set(ip, now);

    if (parsed.fmt === "3mf") {
      return fileResponse(meshesTo3mf(parts), `${name}_llavero.3mf`, "model/3mf");
    }

    const files: Record<string, Uint8Array> = {};
    if (parsed.fmt === "stl" || parsed.fmt === "all") {
      for (const part of parts) {
        if (part.mesh.faces.length === 0) continue;
        files[`${name}_${part.name}.stl`] = meshToStlBinary(part.mesh);
      }
    }
    if (parsed.fmt === "all") {
      files[`${name}_llavero.3mf`] = meshesTo3mf(parts);
    }
    return fileResponse(zipSync(files, { level: 6 }), `${name}_llavero.zip`, "application/zip");
  } catch (err) {
    console.error("[keychain/generate] error:", err);
    return jsonError(500, "No se pudo generar el llavero.");
  }
};
