/**
 * Extrusión de polígonos 2D a mallas 3D sólidas (watertight).
 *
 * Cada polígono se extruye entre dos planos Z generando:
 *   - tapa superior (triangulada con earcut, normal +Z)
 *   - tapa inferior (misma triangulación invertida, normal -Z)
 *   - paredes laterales (un quad por arista de cada anillo)
 *
 * Convención de winding: outer en CCW, holes en CW. Con esa orientación,
 * el mismo armado de quads produce normales hacia afuera del material tanto
 * en el contorno como en los huecos.
 */

import earcut from "earcut";
import type { Mesh, MultiPolygon, Polygon, Ring, Vec3 } from "./types";
import { ensureWinding, signedArea } from "./geom";

// Re-export para los tests/módulos que importan signedArea desde acá.
export { signedArea };

const EPS = 1e-9;

/**
 * Limpia un anillo: colapsa vértices consecutivos duplicados (que generan
 * aristas de longitud cero y rompen el manifold, p.ej. en una cápsula donde
 * dos arcos comparten extremo) y quita el punto de cierre redundante.
 */
function cleanRing(ring: Ring): Ring {
  const out: Ring = [];
  for (const pt of ring) {
    const last = out[out.length - 1];
    if (!last || Math.abs(pt[0] - last[0]) >= EPS || Math.abs(pt[1] - last[1]) >= EPS) {
      out.push(pt);
    }
  }
  if (out.length > 1) {
    const f = out[0];
    const l = out[out.length - 1];
    if (Math.abs(f[0] - l[0]) < EPS && Math.abs(f[1] - l[1]) < EPS) out.pop();
  }
  return out;
}

const EMPTY: Mesh = { vertices: [], faces: [] };

/** Extruye un polígono (con huecos) entre zBot y zTop. */
export function extrudePolygon(poly: Polygon, zBot: number, zTop: number): Mesh {
  const outer = ensureWinding(cleanRing(poly.outer), true);
  if (outer.length < 3) return EMPTY;
  const holes = poly.holes
    .map((h) => ensureWinding(cleanRing(h), false))
    .filter((h) => h.length >= 3);

  const rings = [outer, ...holes];

  // Aplanado para earcut: coords [x0,y0,x1,y1,...] + índices de inicio de hueco.
  const flat: number[] = [];
  const holeIndices: number[] = [];
  let count = 0;
  rings.forEach((ring, ri) => {
    if (ri > 0) holeIndices.push(count);
    for (const [x, y] of ring) {
      flat.push(x, y);
      count++;
    }
  });
  const n = count; // cantidad de vértices del perfil 2D

  const tri = earcut(flat, holeIndices, 2);
  if (tri.length === 0) return EMPTY;

  // Vértices: [0, n) arriba (zTop), [n, 2n) abajo (zBot).
  const vertices: Vec3[] = [];
  for (let i = 0; i < n; i++) vertices.push([flat[2 * i], flat[2 * i + 1], zTop]);
  for (let i = 0; i < n; i++) vertices.push([flat[2 * i], flat[2 * i + 1], zBot]);

  const faces: [number, number, number][] = [];

  // Tapa superior (winding de earcut con outer CCW → normal +Z).
  for (let i = 0; i < tri.length; i += 3) {
    faces.push([tri[i], tri[i + 1], tri[i + 2]]);
  }
  // Tapa inferior: misma triangulación, índices +n, winding invertido → -Z.
  for (let i = 0; i < tri.length; i += 3) {
    faces.push([tri[i + 2] + n, tri[i + 1] + n, tri[i] + n]);
  }

  // Paredes: por cada anillo, un quad (2 triángulos) por arista.
  let start = 0;
  for (const ring of rings) {
    const len = ring.length;
    for (let k = 0; k < len; k++) {
      const a = start + k;
      const b = start + ((k + 1) % len);
      const tA = a;
      const tB = b;
      const bA = a + n;
      const bB = b + n;
      faces.push([bA, bB, tB]);
      faces.push([bA, tB, tA]);
    }
    start += len;
  }

  return { vertices, faces };
}

/** Extruye un MultiPolygon y concatena las mallas resultantes. */
export function extrudeMulti(mp: MultiPolygon, zBot: number, zTop: number): Mesh {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (const poly of mp) {
    const mesh = extrudePolygon(poly, zBot, zTop);
    const base = vertices.length;
    vertices.push(...mesh.vertices);
    for (const [a, b, c] of mesh.faces) {
      faces.push([a + base, b + base, c + base]);
    }
  }
  return { vertices, faces };
}
