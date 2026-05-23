/**
 * Pipeline del llavero: texto → placa con su forma + agujero de argolla pasante
 * + texto en relieve.
 *
 * El texto se renderiza centrado en el origen. La placa se dimensiona alrededor
 * y reserva una "zona de argolla" arriba para el agujero (que es PASANTE: a
 * diferencia del hueco de la "O" en el badge, este atraviesa toda la base).
 */

import type { Font } from "opentype.js";
import type { MultiPolygon, Ring, Vec2 } from "../3d/types";
import { textToMultiPolygon } from "../3d/glyphs";
import { offsetMulti, unionMulti } from "../3d/offset";
import { extrudeMulti } from "../3d/extrude";
import { pointInRing } from "../3d/geom";
import { capsuleRing, circleRing, roundedRectRing } from "./shapes";
import type { KeychainLayers, KeychainParams } from "./types";

interface Bbox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
}

function bboxOfMulti(mp: MultiPolygon): Bbox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of mp) {
    for (const [x, y] of p.outer) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Descarta huecos (placa sólida). */
function fillHoles(mp: MultiPolygon): MultiPolygon {
  return mp.map((p) => ({ outer: p.outer, holes: [] }));
}

export interface KeychainGeometry {
  /** Placa (uno o más polígonos). */
  plate: MultiPolygon;
  /** Texto. */
  text: MultiPolygon;
  /** Anillo del agujero de argolla. */
  hole: Ring;
  /** Centro del agujero (para asignarlo a la placa correcta). */
  holeCenter: Vec2;
}

/** Construye placa + agujero según la forma elegida. */
function buildPlate(
  text: MultiPolygon,
  p: KeychainParams,
): { plate: MultiPolygon; hole: Ring; holeCenter: Vec2 } {
  const tb = bboxOfMulti(text);
  const pad = p.paddingMm;
  const holeR = p.holeDiameterMm / 2;
  const holeMargin = Math.max(pad * 0.6, holeR * 0.6);
  const holeZone = p.holeDiameterMm + 2 * holeMargin;

  if (p.shape === "circle") {
    const rNeed = Math.hypot(tb.w / 2, tb.h / 2) + pad;
    const plateR = Math.max(rNeed, tb.h / 2 + holeZone + pad);
    const holeCy = plateR - holeMargin - holeR;
    return {
      plate: [{ outer: circleRing(0, 0, plateR), holes: [] }],
      hole: circleRing(0, holeCy, holeR),
      holeCenter: [0, holeCy],
    };
  }

  if (p.shape === "outline") {
    const body = fillHoles(offsetMulti(text, pad));
    const earR = holeR + holeMargin;
    // La oreja se corre hacia una esquina del texto (sin despegarse del cuerpo,
    // para que la unión la mantenga pegada). "center" la deja arriba al medio.
    const sign = p.holePosition === "right" ? 1 : p.holePosition === "left" ? -1 : 0;
    const earCx = sign * tb.w * 0.35;
    const earCy = tb.maxY + earR * 0.45;
    const ear: MultiPolygon = [{ outer: circleRing(earCx, earCy, earR), holes: [] }];
    return {
      plate: unionMulti([body, ear]),
      hole: circleRing(earCx, earCy, holeR),
      holeCenter: [earCx, earCy],
    };
  }

  // rounded / capsule
  const plateW = tb.w + 2 * pad;
  const plateH = tb.h + 2 * pad + holeZone;
  const plateCy = holeZone / 2; // sube la placa para dejar la zona de argolla arriba
  const cornerR =
    p.shape === "capsule"
      ? Math.min(plateW, plateH) / 2
      : Math.min(pad + 1, plateW / 2, plateH / 2);
  const ring =
    p.shape === "capsule"
      ? capsuleRing(0, plateCy, plateW, plateH)
      : roundedRectRing(0, plateCy, plateW, plateH, cornerR);

  const top = plateCy + plateH / 2;
  let holeCx: number;
  let holeCy: number;
  if (p.holePosition === "center") {
    holeCx = 0;
    holeCy = top - holeMargin - holeR;
  } else {
    // Tucking en la esquina superior: ubicamos la argolla dentro del arco de
    // esquina, sobre su diagonal, así queda metida en la esquina (no al lado).
    const sign = p.holePosition === "right" ? 1 : -1;
    const arcCx = sign * (plateW / 2 - cornerR);
    const arcCy = top - cornerR;
    const d = Math.max(0, cornerR - holeR - holeMargin); // dentro del arco
    const k = d / Math.SQRT2;
    holeCx = arcCx + sign * k;
    holeCy = arcCy + k;
  }

  return {
    plate: [{ outer: ring, holes: [] }],
    hole: circleRing(holeCx, holeCy, holeR),
    holeCenter: [holeCx, holeCy],
  };
}

/** Geometría 2D del llavero (para preview y para extruir). */
export function buildKeychainGeometry(font: Font, p: KeychainParams): KeychainGeometry {
  const text = textToMultiPolygon(font, p.text.toUpperCase(), p.widthMm);
  const { plate, hole, holeCenter } = buildPlate(text, p);
  return { plate, text, hole, holeCenter };
}

/** Extruye las 2 capas (base con agujero pasante + texto en relieve). */
export function buildKeychainLayers(font: Font, p: KeychainParams): KeychainLayers {
  const { plate, text, hole, holeCenter } = buildKeychainGeometry(font, p);

  // El agujero de argolla va como hueco de la placa que lo contiene.
  const baseWithHole: MultiPolygon = plate.map((poly) => ({
    outer: poly.outer,
    holes: pointInRing(holeCenter, poly.outer) ? [...poly.holes, hole] : poly.holes,
  }));

  return {
    base: extrudeMulti(baseWithHole, 0, p.baseZMm),
    text: extrudeMulti(text, p.baseZMm, p.baseZMm + p.textZMm),
  };
}
