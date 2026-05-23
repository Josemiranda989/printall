/**
 * Shims de tipos para las libs de geometría del badge que NO traen tipos
 * propios (opentype.js v2, earcut v3, clipper-lib v6). Declaramos sólo lo que
 * usamos — no es el tipado completo de cada librería.
 */

declare module "opentype.js" {
  export interface PathCommand {
    type: "M" | "L" | "C" | "Q" | "Z";
    x?: number;
    y?: number;
    x1?: number;
    y1?: number;
    x2?: number;
    y2?: number;
  }
  export interface BoundingBox {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }
  export interface Path {
    commands: PathCommand[];
    getBoundingBox(): BoundingBox;
  }
  export interface Font {
    unitsPerEm: number;
    getPath(text: string, x: number, y: number, fontSize: number): Path;
  }
  export function parse(buffer: ArrayBuffer): Font;
  const _default: { parse: typeof parse };
  export default _default;
}

declare module "earcut" {
  /**
   * data: coords planas [x0,y0,x1,y1,...]; holeIndices: índice (en vértices,
   * no en coords) donde arranca cada hueco; dim: 2. Devuelve índices de
   * triángulos (en vértices).
   */
  function earcut(data: number[], holeIndices?: number[], dim?: number): number[];
  export default earcut;
}

declare module "clipper-lib" {
  // clipper-lib es JS dinámico sin tipos. Lo usamos vía `any` controlado en
  // offset.ts; encapsulamos toda la interacción ahí.
  const ClipperLib: any;
  export default ClipperLib;
}
