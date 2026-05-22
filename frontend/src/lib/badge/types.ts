/**
 * Modelo de dominio del Badge Generator.
 *
 * Todo el pipeline trabaja en milímetros y con el eje Y hacia arriba (espacio
 * 3D de impresión). Los glifos vienen de opentype.js con Y hacia abajo, así que
 * la inversión se hace una sola vez en glyphs.ts.
 */

/** Punto 2D en mm (plano XY del badge). */
export type Vec2 = [number, number];

/** Punto 3D en mm. */
export type Vec3 = [number, number, number];

/** Anillo de un polígono: lista de puntos. El cierre es implícito. */
export type Ring = Vec2[];

/** Polígono con contorno exterior y cero o más huecos (ej: la "O", la "A"). */
export interface Polygon {
  outer: Ring;
  holes: Ring[];
}

/** Conjunto de polígonos (ej: las letras "MONO" → varios polígonos). */
export type MultiPolygon = Polygon[];

/** Malla triangular indexada. faces referencia índices dentro de vertices. */
export interface Mesh {
  vertices: Vec3[];
  faces: [number, number, number][];
}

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
  outer: Mesh;
  /** Borde blanco (z z1 → z2). */
  white: Mesh;
  /** Letras (z z2 → z3). */
  letter: Mesh;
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
