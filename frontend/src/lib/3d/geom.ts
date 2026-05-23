/**
 * Utilidades de geometría 2D puras, compartidas por el resto del pipeline.
 * Sin dependencias externas — sólo aritmética sobre anillos de puntos.
 */

import type { Ring, Vec2 } from "./types";

/** Área con signo (shoelace). >0 = CCW, <0 = CW. */
export function signedArea(ring: Ring): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

/** Devuelve el anillo con la orientación pedida (CCW si wantCCW, si no CW). */
export function ensureWinding(ring: Ring, wantCCW: boolean): Ring {
  return signedArea(ring) > 0 === wantCCW ? ring : [...ring].reverse();
}

/** Test punto-en-anillo por ray casting (eje +X). */
export function pointInRing(pt: Vec2, ring: Ring): boolean {
  const [px, py] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}
