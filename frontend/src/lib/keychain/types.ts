/**
 * Tipos del Generador de Llaveros. Reusa el motor lib/3d; sólo define lo propio
 * del producto (forma de placa, argolla, capas base + texto).
 */

import type { Mesh } from "../3d/types";

/**
 * Forma de la placa:
 *  - "rounded"  rectángulo de esquinas redondeadas
 *  - "capsule"  rectángulo con lados cortos semicirculares (stadium)
 *  - "circle"   disco
 *  - "outline"  sigue el contorno del texto (placa "orgánica") con oreja para la argolla
 */
export type KeychainShape = "rounded" | "capsule" | "circle" | "outline";

/** Posición horizontal del agujero de argolla (en placas rectangulares). */
export type HolePosition = "left" | "center" | "right";

export interface KeychainParams {
  /** Texto del llavero. Se pasa a mayúsculas. */
  text: string;
  /** Forma de la placa. */
  shape: KeychainShape;
  /** Ancho del texto en mm (la placa se dimensiona alrededor). */
  widthMm: number;
  /** Margen entre el texto y el borde de la placa (mm). */
  paddingMm: number;
  /** Altura de la placa base (mm). */
  baseZMm: number;
  /** Relieve del texto sobre la base (mm). */
  textZMm: number;
  /** Diámetro del agujero de argolla (mm). */
  holeDiameterMm: number;
  /** Posición horizontal de la argolla (placas rectangulares). */
  holePosition: HolePosition;
}

/** Las 2 capas del llavero ya extruidas. */
export interface KeychainLayers {
  /** Placa base con el agujero de argolla (z 0 → baseZ). */
  base: Mesh;
  /** Texto en relieve (z baseZ → baseZ + textZ). */
  text: Mesh;
}

export const DEFAULT_KEYCHAIN: KeychainParams = {
  text: "MONO",
  shape: "rounded",
  widthMm: 50,
  paddingMm: 5,
  baseZMm: 2,
  textZMm: 0.8,
  holeDiameterMm: 5,
  holePosition: "left",
};
