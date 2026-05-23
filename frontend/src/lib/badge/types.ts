/**
 * Tipos específicos del Badge Generator. La geometría genérica (Vec2, Mesh,
 * MultiPolygon, etc.) vive en lib/3d y se re-exporta acá por conveniencia para
 * que los módulos del badge sigan importando todo desde "./types".
 */

export type { Vec2, Vec3, Ring, Polygon, MultiPolygon, Mesh } from "../3d/types";

/**
 * Parámetros de un badge. Los offsets se aplican desde el glifo hacia afuera:
 *   capa letra  = glifo + letterMm
 *   capa blanca = glifo + letterMm + gapMm
 *   capa exter. = glifo + letterMm + gapMm + outerMm
 * y las alturas Z apilan las 3 capas: 0→z1 (exterior), z1→z2 (blanco), z2→z3 (letra).
 */
export interface BadgeParams {
  /** Texto del badge. Se pasa a mayúsculas antes de renderizar. */
  text: string;
  /** Ancho total del badge en mm. */
  widthMm: number;
  /** Buffer del glifo hacia afuera → capa de la letra (mm). */
  letterMm: number;
  /** Grosor del borde blanco (mm). */
  gapMm: number;
  /** Grosor del negro exterior (mm). */
  outerMm: number;
  /** Tope Z de la capa 1 (negro exterior), mm. */
  z1Mm: number;
  /** Tope Z de la capa 2 (borde blanco), mm. */
  z2Mm: number;
  /** Tope Z de la capa 3 (letras), mm. */
  z3Mm: number;
}

/** Las 3 capas del badge ya extruidas, listas para exportar. */
export interface BadgeLayers {
  /** Negro exterior (z 0 → z1). */
  outer: import("../3d/types").Mesh;
  /** Borde blanco (z z1 → z2). */
  white: import("../3d/types").Mesh;
  /** Letras (z z2 → z3). */
  letter: import("../3d/types").Mesh;
}

/** Valores por defecto, alineados con el BadgeParams del briefing original. */
export const DEFAULT_PARAMS: BadgeParams = {
  text: "MONO",
  widthMm: 130,
  letterMm: 1.0,
  gapMm: 2.0,
  outerMm: 2.0,
  z1Mm: 0.6,
  z2Mm: 1.2,
  z3Mm: 1.8,
};
