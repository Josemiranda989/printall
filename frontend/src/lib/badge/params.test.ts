import { describe, it, expect } from "vitest";
import { parseBadgeParams } from "./params";
import { DEFAULT_PARAMS } from "./types";

describe("parseBadgeParams", () => {
  it("acepta un body válido completo", () => {
    const r = parseBadgeParams({
      text: "MONO",
      widthMm: 130,
      letterMm: 1,
      gapMm: 2,
      outerMm: 2,
      z1Mm: 0.6,
      z2Mm: 1.2,
      z3Mm: 1.8,
      fmt: "3mf",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.params.text).toBe("MONO");
      expect(r.fmt).toBe("3mf");
    }
  });

  it("aplica defaults a los numéricos faltantes", () => {
    const r = parseBadgeParams({ text: "HI" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.params.widthMm).toBe(DEFAULT_PARAMS.widthMm);
      expect(r.params.z3Mm).toBe(DEFAULT_PARAMS.z3Mm);
      expect(r.fmt).toBe("3mf");
    }
  });

  it("recorta el texto y rechaza vacío", () => {
    expect(parseBadgeParams({ text: "   " }).ok).toBe(false);
    expect(parseBadgeParams({ text: "" }).ok).toBe(false);
  });

  it("rechaza texto demasiado largo", () => {
    const r = parseBadgeParams({ text: "A".repeat(31) });
    expect(r.ok).toBe(false);
  });

  it("rechaza width fuera de rango", () => {
    expect(parseBadgeParams({ text: "X", widthMm: 5 }).ok).toBe(false);
    expect(parseBadgeParams({ text: "X", widthMm: 999 }).ok).toBe(false);
  });

  it("rechaza si no se cumple z1 < z2 < z3", () => {
    const r = parseBadgeParams({ text: "X", z1Mm: 1.5, z2Mm: 1.0, z3Mm: 2.0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/z1 < z2 < z3/);
  });

  it("rechaza z iguales (capa de altura cero)", () => {
    expect(parseBadgeParams({ text: "X", z1Mm: 1, z2Mm: 1, z3Mm: 2 }).ok).toBe(false);
  });

  it("acepta los 3 formatos válidos y rechaza otros", () => {
    expect(parseBadgeParams({ text: "X", fmt: "stl" }).ok).toBe(true);
    expect(parseBadgeParams({ text: "X", fmt: "all" }).ok).toBe(true);
    expect(parseBadgeParams({ text: "X", fmt: "obj" }).ok).toBe(false);
  });

  it("rechaza un body que no es objeto", () => {
    expect(parseBadgeParams("nope").ok).toBe(false);
    expect(parseBadgeParams(null).ok).toBe(false);
  });

  it("rechaza numéricos no finitos", () => {
    expect(parseBadgeParams({ text: "X", widthMm: "abc" }).ok).toBe(false);
  });
});
