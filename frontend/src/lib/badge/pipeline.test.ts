import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Font } from "opentype.js";
import { parseFont } from "../3d/glyphs";
import { buildBadgePolygons, buildBadgeLayers } from "./pipeline";
import { badgeToSvg } from "./svg";
import { signedArea } from "../3d/geom";
import { DEFAULT_PARAMS, type MultiPolygon } from "./types";

const require = createRequire(import.meta.url);

function area(mp: MultiPolygon): number {
  return mp.reduce((acc, p) => {
    const outer = Math.abs(signedArea(p.outer));
    const holes = p.holes.reduce((h, r) => h + Math.abs(signedArea(r)), 0);
    return acc + outer - holes;
  }, 0);
}

let font: Font;
beforeAll(() => {
  const woff = require.resolve(
    "@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff",
  );
  const buf = readFileSync(woff);
  font = parseFont(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
});

describe("buildBadgePolygons", () => {
  const poly = () => buildBadgePolygons(font, { ...DEFAULT_PARAMS, text: "MONO" });

  it("las 3 capas tienen geometría", () => {
    const p = poly();
    expect(p.outer.length).toBeGreaterThan(0);
    expect(p.white.length).toBeGreaterThan(0);
    expect(p.letter.length).toBeGreaterThan(0);
  });

  it("están anidadas por área: outer > white > letter", () => {
    const p = poly();
    expect(area(p.outer)).toBeGreaterThan(area(p.white));
    expect(area(p.white)).toBeGreaterThan(area(p.letter));
  });

  it("la capa base (outer) NO tiene huecos: es una placa sólida", () => {
    const p = poly();
    const holes = p.outer.reduce((acc, poly) => acc + poly.holes.length, 0);
    expect(holes).toBe(0);
  });

  it("las capas blanco y letra SÍ conservan el hueco de la O", () => {
    const p = poly();
    const whiteHoles = p.white.reduce((acc, poly) => acc + poly.holes.length, 0);
    const letterHoles = p.letter.reduce((acc, poly) => acc + poly.holes.length, 0);
    expect(whiteHoles).toBeGreaterThan(0);
    expect(letterHoles).toBeGreaterThan(0);
  });
});

describe("buildBadgeLayers", () => {
  const layers = () => buildBadgeLayers(font, { ...DEFAULT_PARAMS, text: "AB" });

  it("genera las 3 mallas con vértices", () => {
    const l = layers();
    expect(l.outer.vertices.length).toBeGreaterThan(0);
    expect(l.white.vertices.length).toBeGreaterThan(0);
    expect(l.letter.vertices.length).toBeGreaterThan(0);
  });

  it("cada capa respeta su rango Z", () => {
    const l = layers();
    const zRange = (m: typeof l.outer) => {
      const zs = m.vertices.map((v) => v[2]);
      return [Math.min(...zs), Math.max(...zs)];
    };
    expect(zRange(l.outer)).toEqual([0, DEFAULT_PARAMS.z1Mm]);
    expect(zRange(l.white)).toEqual([DEFAULT_PARAMS.z1Mm, DEFAULT_PARAMS.z2Mm]);
    expect(zRange(l.letter)).toEqual([DEFAULT_PARAMS.z2Mm, DEFAULT_PARAMS.z3Mm]);
  });
});

describe("badgeToSvg", () => {
  it("produce un SVG con las 3 capas y un viewBox", () => {
    const p = buildBadgePolygons(font, { ...DEFAULT_PARAMS, text: "OK" });
    const svg = badgeToSvg(p);
    expect(svg).toMatch(/^<svg/);
    expect(svg).toContain("viewBox=");
    expect((svg.match(/<path /g) ?? []).length).toBe(3);
  });

  it("no rompe con polígonos vacíos", () => {
    const svg = badgeToSvg({ outer: [], white: [], letter: [] });
    expect(svg).toMatch(/^<svg/);
  });
});
