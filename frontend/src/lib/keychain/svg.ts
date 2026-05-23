/**
 * Preview SVG del llavero: placa (con el agujero de argolla) + texto en relieve.
 * Igual que el badge, se dibuja directo sin rasterizar (Y invertido para SVG).
 */

import type { MultiPolygon, Ring } from "../3d/types";
import { pointInRing } from "../3d/geom";
import type { KeychainGeometry } from "./pipeline";

export interface KeychainColors {
  plate: string;
  text: string;
  background: string;
}

const DEFAULT_COLORS: KeychainColors = {
  plate: "#2f2f37",
  text: "#ea580c",
  background: "#b4b4b4",
};

function ringToPath(ring: Ring): string {
  let d = "";
  ring.forEach(([x, y], i) => {
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)},${(-y).toFixed(2)} `;
  });
  return d + "Z";
}

function multiToPath(mp: MultiPolygon): string {
  return mp.map((p) => [p.outer, ...p.holes].map(ringToPath).join(" ")).join(" ");
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function keychainToSvg(
  geo: KeychainGeometry,
  colors: Partial<KeychainColors> = {},
  paddingMm = 4,
): string {
  const c = { ...DEFAULT_COLORS, ...colors };

  // Placa con el agujero de argolla incrustado en el polígono que lo contiene.
  const plate: MultiPolygon = geo.plate.map((poly) => ({
    outer: poly.outer,
    holes: pointInRing(geo.holeCenter, poly.outer) ? [...poly.holes, geo.hole] : poly.holes,
  }));

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of plate) {
    for (const [x, y] of p.outer) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minX)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>`;
  }

  const x = minX - paddingMm;
  const y = -maxY - paddingMm; // Y invertido
  const w = maxX - minX + paddingMm * 2;
  const h = maxY - minY + paddingMm * 2;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)}">` +
    `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" fill="${c.background}"/>` +
    `<path d="${multiToPath(plate)}" fill="${c.plate}" fill-rule="evenodd"/>` +
    `<path d="${multiToPath(geo.text)}" fill="${c.text}" fill-rule="evenodd"/>` +
    `</svg>`
  );
}
