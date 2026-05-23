/**
 * Validación de los parámetros del llavero que llegan por HTTP.
 */

import { DEFAULT_KEYCHAIN, type KeychainParams, type KeychainShape, type HolePosition } from "./types";

export type BadgeFormat = "stl" | "3mf" | "all";

export type ParseResult =
  | { ok: true; params: KeychainParams; fmt: BadgeFormat }
  | { ok: false; error: string };

type NumericKey = "widthMm" | "paddingMm" | "baseZMm" | "textZMm" | "holeDiameterMm";

const RANGES: Record<NumericKey, { min: number; max: number }> = {
  widthMm: { min: 20, max: 300 },
  paddingMm: { min: 1, max: 30 },
  baseZMm: { min: 0.5, max: 10 },
  textZMm: { min: 0.2, max: 5 },
  holeDiameterMm: { min: 2, max: 20 },
};

const SHAPES: KeychainShape[] = ["rounded", "capsule", "circle", "outline"];
const POSITIONS: HolePosition[] = ["left", "center", "right"];
const MAX_TEXT = 30;

export function parseKeychainParams(input: unknown): ParseResult {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "Body inválido." };
  }
  const b = input as Record<string, unknown>;

  const text = String(b.text ?? "").trim();
  if (text.length < 1) return { ok: false, error: "El texto no puede estar vacío." };
  if (text.length > MAX_TEXT) {
    return { ok: false, error: `El texto no puede superar ${MAX_TEXT} caracteres.` };
  }

  const shape = (b.shape as KeychainShape) ?? DEFAULT_KEYCHAIN.shape;
  if (!SHAPES.includes(shape)) {
    return { ok: false, error: "Forma inválida (rounded, capsule, circle, outline)." };
  }

  const holePosition = (b.holePosition as HolePosition) ?? DEFAULT_KEYCHAIN.holePosition;
  if (!POSITIONS.includes(holePosition)) {
    return { ok: false, error: "Posición de argolla inválida (left, center, right)." };
  }

  const errors: string[] = [];
  const pick = (key: NumericKey): number => {
    const raw = b[key];
    const val =
      raw === undefined || raw === null || raw === ""
        ? DEFAULT_KEYCHAIN[key]
        : Number(raw);
    const { min, max } = RANGES[key];
    if (!Number.isFinite(val)) {
      errors.push(`${key} inválido.`);
      return NaN;
    }
    if (val < min || val > max) errors.push(`${key} fuera de rango (${min}–${max}).`);
    return val;
  };

  const params: KeychainParams = {
    text,
    shape,
    holePosition,
    widthMm: pick("widthMm"),
    paddingMm: pick("paddingMm"),
    baseZMm: pick("baseZMm"),
    textZMm: pick("textZMm"),
    holeDiameterMm: pick("holeDiameterMm"),
  };

  if (errors.length) return { ok: false, error: errors[0] };

  let fmt: BadgeFormat = "3mf";
  if (b.fmt !== undefined) {
    if (b.fmt === "stl" || b.fmt === "3mf" || b.fmt === "all") fmt = b.fmt;
    else return { ok: false, error: "Formato inválido (stl, 3mf o all)." };
  }

  return { ok: true, params, fmt };
}
