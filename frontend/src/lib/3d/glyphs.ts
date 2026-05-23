/**
 * Texto + fuente → MultiPolygon en milímetros.
 *
 * Usa opentype.js para obtener los contornos vectoriales de los glifos (no
 * rasteriza), aplana las curvas a polilíneas, invierte el eje Y (las fuentes
 * vienen con Y hacia abajo; el 3D usa Y hacia arriba) y clasifica cada contorno
 * como exterior o hueco por anidamiento (even-odd). Finalmente escala al ancho
 * pedido y centra el conjunto en el origen.
 */

import opentype from "opentype.js";
import type { Font, PathCommand } from "opentype.js";
import type { MultiPolygon, Polygon, Ring, Vec2 } from "./types";
import { pointInRing, signedArea } from "./geom";

/** Segmentos por curva al aplanar Béziers. Suficiente para impresión 3D. */
const CURVE_SEGMENTS = 10;
/** Unidades internas de opentype para extraer el path con buena resolución. */
const RENDER_SIZE = 1000;

/** Parsea un buffer de fuente (ttf/otf/woff) a un Font de opentype. */
export function parseFont(data: ArrayBuffer): Font {
  return opentype.parse(data);
}

/** Convierte los comandos de un Path de opentype en anillos (Y sin invertir). */
function commandsToRings(commands: PathCommand[]): Ring[] {
  const rings: Ring[] = [];
  let current: Ring = [];
  let cx = 0;
  let cy = 0;

  const flushRing = () => {
    if (current.length) rings.push(current);
    current = [];
  };

  for (const cmd of commands) {
    switch (cmd.type) {
      case "M":
        flushRing();
        cx = cmd.x!;
        cy = cmd.y!;
        current.push([cx, cy]);
        break;
      case "L":
        cx = cmd.x!;
        cy = cmd.y!;
        current.push([cx, cy]);
        break;
      case "Q": {
        const x1 = cmd.x1!;
        const y1 = cmd.y1!;
        const ex = cmd.x!;
        const ey = cmd.y!;
        for (let s = 1; s <= CURVE_SEGMENTS; s++) {
          const t = s / CURVE_SEGMENTS;
          const mt = 1 - t;
          current.push([
            mt * mt * cx + 2 * mt * t * x1 + t * t * ex,
            mt * mt * cy + 2 * mt * t * y1 + t * t * ey,
          ]);
        }
        cx = ex;
        cy = ey;
        break;
      }
      case "C": {
        const x1 = cmd.x1!;
        const y1 = cmd.y1!;
        const x2 = cmd.x2!;
        const y2 = cmd.y2!;
        const ex = cmd.x!;
        const ey = cmd.y!;
        for (let s = 1; s <= CURVE_SEGMENTS; s++) {
          const t = s / CURVE_SEGMENTS;
          const mt = 1 - t;
          current.push([
            mt * mt * mt * cx + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * ex,
            mt * mt * mt * cy + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * ey,
          ]);
        }
        cx = ex;
        cy = ey;
        break;
      }
      case "Z":
        flushRing();
        break;
    }
  }
  flushRing();
  return rings.filter((r) => r.length >= 3);
}

/** Clasifica anillos en polígonos (outer + holes) por anidamiento even-odd. */
function ringsToMultiPolygon(rings: Ring[]): MultiPolygon {
  const depth = rings.map((ring, i) => {
    const pt = ring[0];
    let d = 0;
    for (let j = 0; j < rings.length; j++) {
      if (j !== i && pointInRing(pt, rings[j])) d++;
    }
    return d;
  });

  const outerIdx = rings.map((_, i) => i).filter((i) => depth[i] % 2 === 0);
  const holeIdx = rings.map((_, i) => i).filter((i) => depth[i] % 2 === 1);

  const polys: Polygon[] = outerIdx.map((i) => ({ outer: rings[i], holes: [] }));
  const posOf = new Map<number, number>();
  outerIdx.forEach((i, pos) => posOf.set(i, pos));

  for (const h of holeIdx) {
    const pt = rings[h][0];
    let best = -1;
    let bestArea = Infinity;
    for (const oi of outerIdx) {
      if (pointInRing(pt, rings[oi])) {
        const area = Math.abs(signedArea(rings[oi]));
        if (area < bestArea) {
          bestArea = area;
          best = oi;
        }
      }
    }
    if (best >= 0) polys[posOf.get(best)!].holes.push(rings[h]);
  }

  return polys;
}

/** Aplica una transformación afín (escala + traslación) a un anillo. */
function transformRing(ring: Ring, scale: number, dx: number, dy: number): Ring {
  return ring.map(([x, y]) => [x * scale + dx, y * scale + dy] as Vec2);
}

/**
 * Renderiza `text` con `font` y devuelve su contorno como MultiPolygon en mm,
 * con ancho total `widthMm` y centrado en el origen (eje Y hacia arriba).
 */
export function textToMultiPolygon(
  font: Font,
  text: string,
  widthMm: number,
): MultiPolygon {
  const path = font.getPath(text, 0, 0, RENDER_SIZE);
  const rawRings = commandsToRings(path.commands);
  if (rawRings.length === 0) return [];

  // Invertir Y (fuente Y-abajo → 3D Y-arriba).
  const flipped: Ring[] = rawRings.map((ring) => ring.map(([x, y]) => [x, -y] as Vec2));

  // Bounding box para escalar a widthMm y centrar.
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of flipped) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const w = maxX - minX || 1;
  const scale = widthMm / w;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const scaled = flipped.map((ring) =>
    transformRing(ring, scale, -cx * scale, -cy * scale),
  );

  return ringsToMultiPolygon(scaled);
}
