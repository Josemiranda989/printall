/**
 * Tipos del motor 3D genérico (compartido por todos los generadores:
 * badge, llavero, litofanía, etc.). No tienen nada específico de ningún
 * producto — sólo geometría.
 */

/** Punto 2D en mm (plano XY). */
export type Vec2 = [number, number];

/** Punto 3D en mm. */
export type Vec3 = [number, number, number];

/** Anillo de un polígono: lista de puntos. El cierre es implícito. */
export type Ring = Vec2[];

/** Polígono con contorno exterior y cero o más huecos. */
export interface Polygon {
  outer: Ring;
  holes: Ring[];
}

/** Conjunto de polígonos. */
export type MultiPolygon = Polygon[];

/** Malla triangular indexada. faces referencia índices dentro de vertices. */
export interface Mesh {
  vertices: Vec3[];
  faces: [number, number, number][];
}
