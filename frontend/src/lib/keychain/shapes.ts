/**
 * Formas base para llaveros: anillos (Ring) de placas y del agujero de argolla.
 * Todas se devuelven en orientación CCW (outer) vía ensureWinding del motor 3D.
 */

import type { Ring } from "../3d/types";
import { ensureWinding } from "../3d/geom";

const EPS = 1e-6;

/** Círculo de radio r centrado en (cx, cy). Sirve de placa redonda o de agujero. */
export function circleRing(cx: number, cy: number, r: number, segments = 64): Ring {
  const ring: Ring = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return ensureWinding(ring, true);
}

/** Rectángulo de w×h centrado en (cx, cy) con esquinas redondeadas de `radius`. */
export function roundedRectRing(
  cx: number,
  cy: number,
  w: number,
  h: number,
  radius: number,
  segPerCorner = 10,
): Ring {
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.max(0, Math.min(radius, hw, hh));

  if (r < EPS) {
    return ensureWinding(
      [
        [cx + hw, cy - hh],
        [cx + hw, cy + hh],
        [cx - hw, cy + hh],
        [cx - hw, cy - hh],
      ],
      true,
    );
  }

  // Centro de cada arco de esquina + ángulo inicial, recorridos en CCW.
  const arcs: [number, number, number][] = [
    [cx + hw - r, cy - hh + r, -Math.PI / 2], // abajo-derecha
    [cx + hw - r, cy + hh - r, 0], // arriba-derecha
    [cx - hw + r, cy + hh - r, Math.PI / 2], // arriba-izquierda
    [cx - hw + r, cy - hh + r, Math.PI], // abajo-izquierda
  ];

  const ring: Ring = [];
  for (const [acx, acy, start] of arcs) {
    for (let i = 0; i <= segPerCorner; i++) {
      const a = start + (i / segPerCorner) * (Math.PI / 2);
      ring.push([acx + r * Math.cos(a), acy + r * Math.sin(a)]);
    }
  }
  return ensureWinding(ring, true);
}

/** Cápsula (stadium): rectángulo con los lados cortos completamente redondeados. */
export function capsuleRing(
  cx: number,
  cy: number,
  w: number,
  h: number,
  segPerCorner = 16,
): Ring {
  return roundedRectRing(cx, cy, w, h, Math.min(w, h) / 2, segPerCorner);
}
