/**
 * Orquestación del pipeline del badge:
 *
 *   texto + fuente ──glyphs──▶ MultiPolygon del glifo
 *                       │
 *           offset ×3 (letter / letter+gap / letter+gap+outer)
 *                       │
 *                  extrusión ×3 a sus rangos Z
 *                       ▼
 *              3 capas (outer / white / letter)
 *
 * `buildBadgePolygons` devuelve los polígonos 2D (para el preview SVG) y
 * `buildBadgeLayers` los extruye a mallas 3D (para STL/3MF).
 */

import type { Font } from "opentype.js";
import type { BadgeLayers, BadgeParams, MultiPolygon } from "./types";
import { textToMultiPolygon } from "../3d/glyphs";
import { offsetMulti } from "../3d/offset";
import { extrudeMulti } from "../3d/extrude";

/** Los 3 contornos 2D del badge (anidados: outer ⊃ white ⊃ letter). */
export interface BadgePolygons {
  outer: MultiPolygon;
  white: MultiPolygon;
  letter: MultiPolygon;
}

/**
 * Rellena los huecos de un MultiPolygon (descarta los holes, conserva el
 * contorno exterior). Se usa en la capa base para que sea una placa sólida sin
 * agujeros pasantes (ej: el contador de la "O" no debe atravesar el fondo).
 */
function fillHoles(mp: MultiPolygon): MultiPolygon {
  return mp.map((p) => ({ outer: p.outer, holes: [] }));
}

/** Calcula los polígonos de las 3 capas a partir del glifo dilatado. */
export function buildBadgePolygons(font: Font, params: BadgeParams): BadgePolygons {
  const glyph = textToMultiPolygon(font, params.text.toUpperCase(), params.widthMm);
  return {
    letter: offsetMulti(glyph, params.letterMm),
    white: offsetMulti(glyph, params.letterMm + params.gapMm),
    // La base se rellena: es el fondo sólido del badge, sin huecos pasantes.
    outer: fillHoles(offsetMulti(glyph, params.letterMm + params.gapMm + params.outerMm)),
  };
}

/** Extruye las 3 capas a sus rangos Z apilados. */
export function buildBadgeLayers(font: Font, params: BadgeParams): BadgeLayers {
  const poly = buildBadgePolygons(font, params);
  return {
    outer: extrudeMulti(poly.outer, 0, params.z1Mm),
    white: extrudeMulti(poly.white, params.z1Mm, params.z2Mm),
    letter: extrudeMulti(poly.letter, params.z2Mm, params.z3Mm),
  };
}
