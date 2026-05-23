/**
 * Exportador STL binario.
 *
 * Formato STL binario:
 *   - 80 bytes  header (libre)
 *   -  4 bytes  uint32 little-endian: cantidad de triángulos
 *   - por triángulo (50 bytes):
 *       12 bytes  normal   (3 × float32 LE)
 *       36 bytes  vértices (3 × 3 × float32 LE)
 *        2 bytes  attribute byte count (0)
 */

import type { Mesh, Vec3 } from "./types";

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len === 0) return [0, 0, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Normal de un triángulo por la regla de la mano derecha (winding CCW). */
export function faceNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  return normalize(cross(sub(b, a), sub(c, a)));
}

/** Serializa una malla a STL binario. */
export function meshToStlBinary(mesh: Mesh): Uint8Array {
  const triCount = mesh.faces.length;
  const buffer = new ArrayBuffer(84 + triCount * 50);
  const view = new DataView(buffer);

  // Header (80 bytes) queda en cero; el count va en el offset 80.
  view.setUint32(80, triCount, true);

  let offset = 84;
  for (const [i0, i1, i2] of mesh.faces) {
    const a = mesh.vertices[i0];
    const b = mesh.vertices[i1];
    const c = mesh.vertices[i2];
    const n = faceNormal(a, b, c);

    view.setFloat32(offset, n[0], true);
    view.setFloat32(offset + 4, n[1], true);
    view.setFloat32(offset + 8, n[2], true);
    offset += 12;

    for (const v of [a, b, c]) {
      view.setFloat32(offset, v[0], true);
      view.setFloat32(offset + 4, v[1], true);
      view.setFloat32(offset + 8, v[2], true);
      offset += 12;
    }

    view.setUint16(offset, 0, true); // attribute byte count
    offset += 2;
  }

  return new Uint8Array(buffer);
}
