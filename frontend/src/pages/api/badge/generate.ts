import type { APIRoute } from "astro";
import { zipSync } from "fflate";
import { loadBadgeFont } from "../../../lib/badge/font";
import { parseBadgeParams } from "../../../lib/badge/params";
import { buildBadgeLayers } from "../../../lib/badge/pipeline";
import { meshesTo3mf, type NamedMesh } from "../../../lib/badge/threemf";
import { meshToStlBinary } from "../../../lib/badge/stl";

/**
 * POST /api/badge/generate (público, con rate-limit)
 *
 * Genera los archivos 3D del badge. Según `fmt`:
 *   - "3mf" → un .3mf multi-objeto (default, listo para OrcaSlicer/Bambu)
 *   - "stl" → ZIP con las 3 capas en STL separados
 *   - "all" → ZIP con el .3mf + los 3 STL
 *
 * Rate limit en memoria: 1 request por IP cada 3s. Generar usa CPU, así que
 * limitamos abuso básico (mismo enfoque que /api/quote-request).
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
  // Reenvolvemos en un Uint8Array con ArrayBuffer concreto para satisfacer
  // BodyInit (mismo patrón que los endpoints OG del proyecto).
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(data.length),
    },
  });
}

function safeName(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "badge";
}

export const POST: APIRoute = async ({ request }) => {
  const ip = getClientIp(request);
  const now = Date.now();
  if (now - (lastByIp.get(ip) ?? 0) < RATE_LIMIT_MS) {
    return jsonError(429, "Esperá un momento antes de generar otro badge.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "JSON inválido.");
  }

  const parsed = parseBadgeParams(body);
  if (!parsed.ok) return jsonError(400, parsed.error);

  try {
    const font = await loadBadgeFont();
    const layers = buildBadgeLayers(font, parsed.params);
    const parts: NamedMesh[] = [
      { mesh: layers.outer, name: "negro_exterior" },
      { mesh: layers.white, name: "borde_blanco" },
      { mesh: layers.letter, name: "letras" },
    ];
    const name = safeName(parsed.params.text);
    lastByIp.set(ip, now);

    if (parsed.fmt === "3mf") {
      return fileResponse(meshesTo3mf(parts), `${name}.3mf`, "model/3mf");
    }

    const files: Record<string, Uint8Array> = {};
    if (parsed.fmt === "stl" || parsed.fmt === "all") {
      for (const part of parts) {
        if (part.mesh.faces.length === 0) continue;
        files[`${name}_${part.name}.stl`] = meshToStlBinary(part.mesh);
      }
    }
    if (parsed.fmt === "all") {
      files[`${name}.3mf`] = meshesTo3mf(parts);
    }
    return fileResponse(zipSync(files, { level: 6 }), `${name}_badge.zip`, "application/zip");
  } catch (err) {
    console.error("[badge/generate] error:", err);
    return jsonError(500, "No se pudo generar el badge.");
  }
};
