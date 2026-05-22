/**
 * Validación de los parámetros del badge que llegan por HTTP.
 *
 * Convierte un body JSON arbitrario en un BadgeParams válido o un error claro.
 * Valida rangos y la invariante z1 < z2 < z3 (que el pipeline necesita para no
 * generar capas de altura cero o negativa).
 */

import { DEFAULT_PARAMS, type BadgeParams } from "./types";

export type BadgeFormat = "stl" | "3mf" | "all";

export type ParseResult =
  | { ok: true; params: BadgeParams; fmt: BadgeFormat }
  | { ok: false; error: string };

type NumericKey =
  | "widthMm"
  | "letterMm"
  | "gapMm"
  | "outerMm"
  | "z1Mm"
  | "z2Mm"
  | "z3Mm";

const OFFSET_RANGE = { min: 0.1, max: 10 };
const WIDTH_RANGE = { min: 20, max: 400 };
const Z_RANGE = { min: 0.1, max: 5 };
const MAX_TEXT = 30;

const RANGES: Record<NumericKey, { min: number; max: number }> = {
  widthMm: WIDTH_RANGE,
  letterMm: OFFSET_RANGE,
  gapMm: OFFSET_RANGE,
  outerMm: OFFSET_RANGE,
  z1Mm: Z_RANGE,
  z2Mm: Z_RANGE,
  z3Mm: Z_RANGE,
};

export function parseBadgeParams(input: unknown): ParseResult {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "Body inválido." };
  }
  const b = input as Record<string, unknown>;

  const text = String(b.text ?? "").trim();
  if (text.length < 1) return { ok: false, error: "El texto no puede estar vacío." };
  if (text.length > MAX_TEXT) {
    return { ok: false, error: `El texto no puede superar ${MAX_TEXT} caracteres.` };
  }

  const errors: string[] = [];
  const pick = (key: NumericKey): number => {
    const raw = b[key];
    const val =
      raw === undefined || raw === null || raw === ""
        ? DEFAULT_PARAMS[key]
        : Number(raw);
    const { min, max } = RANGES[key];
    if (!Number.isFinite(val)) {
      errors.push(`${key} inválido.`);
      return NaN;
    }
    if (val < min || val > max) {
      errors.push(`${key} fuera de rango (${min}–${max}).`);
    }
    return val;
  };

  const params: BadgeParams = {
    text,
    widthMm: pick("widthMm"),
    letterMm: pick("letterMm"),
    gapMm: pick("gapMm"),
    outerMm: pick("outerMm"),
    z1Mm: pick("z1Mm"),
    z2Mm: pick("z2Mm"),
    z3Mm: pick("z3Mm"),
  };

  if (errors.length) return { ok: false, error: errors[0] };

  if (!(params.z1Mm < params.z2Mm && params.z2Mm < params.z3Mm)) {
    return { ok: false, error: "Las alturas deben cumplir z1 < z2 < z3." };
  }

  let fmt: BadgeFormat = "3mf";
  if (b.fmt !== undefined) {
    if (b.fmt === "stl" || b.fmt === "3mf" || b.fmt === "all") {
      fmt = b.fmt;
    } else {
      return { ok: false, error: "Formato inválido (stl, 3mf o all)." };
    }
  }

  return { ok: true, params, fmt };
}
