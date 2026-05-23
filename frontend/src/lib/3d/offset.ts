/**
 * Offset (dilatación) de polígonos con esquinas redondeadas, vía clipper-lib.
 *
 * Reemplaza la dilatación morfológica raster (cv2.dilate) del pipeline Python
 * por un offset vectorial exacto. Al ofrecer con delta > 0, Clipper agranda los
 * contornos exteriores y achica los huecos según su orientación, así que el
 * "buffer hacia afuera" del glifo funciona igual para la "O" o la "A".
 *
 * Clipper trabaja con enteros: escalamos mm × SCALE (precisión 0.001 mm).
 */

import ClipperLib from "clipper-lib";
import type { MultiPolygon, Polygon, Ring, Vec2 } from "./types";
import { ensureWinding, pointInRing, signedArea } from "./geom";

const SCALE = 1000; // mm → unidades enteras de Clipper
const ARC_TOLERANCE = 0.05 * SCALE; // suavidad de los arcos redondeados (0.05 mm)

type IntPoint = { X: number; Y: number };
type IntPath = IntPoint[];

function toClipper(ring: Ring): IntPath {
  return ring.map(([x, y]) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) }));
}

function fromClipper(path: IntPath): Ring {
  return path.map((p) => [p.X / SCALE, p.Y / SCALE] as Vec2);
}

/** Aplana un MultiPolygon a paths de Clipper (outer CCW, holes CW). */
function multiToPaths(mp: MultiPolygon): IntPath[] {
  const paths: IntPath[] = [];
  for (const poly of mp) {
    paths.push(toClipper(ensureWinding(poly.outer, true)));
    for (const h of poly.holes) paths.push(toClipper(ensureWinding(h, false)));
  }
  return paths;
}

/** Reconstruye la jerarquía outer/holes a partir de paths planos de Clipper. */
function pathsToMulti(paths: IntPath[]): MultiPolygon {
  const outers: Ring[] = [];
  const holes: Ring[] = [];
  for (const p of paths) {
    if (p.length < 3) continue;
    const ring = fromClipper(p);
    if (ClipperLib.Clipper.Orientation(p)) outers.push(ring);
    else holes.push(ring);
  }

  const polys: Polygon[] = outers.map((outer) => ({ outer, holes: [] }));

  // Cada hueco se asigna al outer más chico que lo contenga.
  for (const hole of holes) {
    const pt = hole[0];
    let bestIdx = -1;
    let bestArea = Infinity;
    for (let i = 0; i < outers.length; i++) {
      if (pointInRing(pt, outers[i])) {
        const area = Math.abs(signedArea(outers[i]));
        if (area < bestArea) {
          bestArea = area;
          bestIdx = i;
        }
      }
    }
    if (bestIdx >= 0) polys[bestIdx].holes.push(hole);
  }

  return polys;
}

/**
 * Dilata un MultiPolygon hacia afuera por deltaMm milímetros, con esquinas
 * redondeadas. Los polígonos que se solapan tras el offset se unen.
 */
export function offsetMulti(mp: MultiPolygon, deltaMm: number): MultiPolygon {
  if (mp.length === 0) return [];
  const co = new ClipperLib.ClipperOffset(2.0, ARC_TOLERANCE);
  co.AddPaths(
    multiToPaths(mp),
    ClipperLib.JoinType.jtRound,
    ClipperLib.EndType.etClosedPolygon,
  );
  const solution: IntPath[] = [];
  co.Execute(solution, deltaMm * SCALE);
  return pathsToMulti(solution);
}

/** Une (booleano OR) varios MultiPolygon en uno solo, resolviendo solapamientos. */
export function unionMulti(parts: MultiPolygon[]): MultiPolygon {
  const clipper = new ClipperLib.Clipper();
  let added = false;
  for (const mp of parts) {
    const paths = multiToPaths(mp);
    if (paths.length) {
      clipper.AddPaths(paths, ClipperLib.PolyType.ptSubject, true);
      added = true;
    }
  }
  if (!added) return [];
  const solution: IntPath[] = [];
  clipper.Execute(
    ClipperLib.ClipType.ctUnion,
    solution,
    ClipperLib.PolyFillType.pftNonZero,
    ClipperLib.PolyFillType.pftNonZero,
  );
  return pathsToMulti(solution);
}
