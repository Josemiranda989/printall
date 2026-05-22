/**
 * Render del preview 2D del badge como SVG (las 3 capas con color).
 *
 * Es instantáneo y no necesita rasterizado: el browser dibuja el SVG directo.
 * Las capas se pintan apiladas (outer → white → letter) para el look concéntrico.
 * Se invierte Y porque el SVG usa Y hacia abajo y el pipeline trabaja en Y arriba.
 */

import type { BadgePolygons } from "./pipeline";
import type { MultiPolygon, Ring } from "./types";

export interface SvgColors {
  outer: string;
  white: string;
  letter: string;
  background: string;
}

const DEFAULT_COLORS: SvgColors = {
  outer: "#28282d",
  white: "#d8d8d8",
  letter: "#161616",
  background: "#b4b4b4",
};

function ringToPath(ring: Ring): string {
  let d = "";
  ring.forEach(([x, y], i) => {
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)},${(-y).toFixed(2)} `;
  });
  return d + "Z";
}

/** Path SVG de un MultiPolygon (huecos incluidos, fill-rule evenodd). */
function multiToPath(mp: MultiPolygon): string {
  return mp
    .map((p) => [p.outer, ...p.holes].map(ringToPath).join(" "))
    .join(" ");
}

function bboxOf(mp: MultiPolygon) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of mp) {
    for (const [x, y] of p.outer) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, minY, maxX, maxY };
}

/** Genera el SVG del preview. El padding está en mm. */
export function badgeToSvg(
  poly: BadgePolygons,
  colors: Partial<SvgColors> = {},
  paddingMm = 4,
): string {
  const c = { ...DEFAULT_COLORS, ...colors };

  // El contorno exterior define el tamaño visible.
  const b = bboxOf(poly.outer.length ? poly.outer : poly.letter);
  if (!Number.isFinite(b.minX)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>`;
  }

  const x = b.minX - paddingMm;
  // viewBox usa Y hacia abajo: el top es -(maxY) tras invertir.
  const y = -b.maxY - paddingMm;
  const w = b.maxX - b.minX + paddingMm * 2;
  const h = b.maxY - b.minY + paddingMm * 2;

  const layer = (mp: MultiPolygon, fill: string) =>
    mp.length
      ? `<path d="${multiToPath(mp)}" fill="${fill}" fill-rule="evenodd"/>`
      : "";

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)}">` +
    `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${c.background}"/>` +
    layer(poly.outer, c.outer) +
    layer(poly.white, c.white) +
    layer(poly.letter, c.letter) +
    `</svg>`
  );
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}
