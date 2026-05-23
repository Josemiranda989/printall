import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseFont, textToMultiPolygon } from "./glyphs";
import type { Font } from "opentype.js";
import type { MultiPolygon, Ring } from "./types";

const require = createRequire(import.meta.url);

function bbox(mp: MultiPolygon) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const eat = (ring: Ring) => {
    for (const [x, y] of ring) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  };
  for (const p of mp) eat(p.outer);
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

let font: Font;

beforeAll(() => {
  const woff = require.resolve(
    "@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff",
  );
  const buf = readFileSync(woff);
  font = parseFont(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
});

describe("textToMultiPolygon — 'MONO'", () => {
  let mp: MultiPolygon;
  beforeAll(() => {
    mp = textToMultiPolygon(font, "MONO", 130);
  });

  it("genera 4 contornos exteriores (M, O, N, O)", () => {
    expect(mp).toHaveLength(4);
  });

  it("las dos O tienen hueco → 2 huecos en total", () => {
    const totalHoles = mp.reduce((acc, p) => acc + p.holes.length, 0);
    expect(totalHoles).toBe(2);
  });

  it("el ancho total es exactamente widthMm (130)", () => {
    expect(bbox(mp).w).toBeCloseTo(130, 1);
  });

  it("está centrado en el origen", () => {
    const b = bbox(mp);
    expect((b.minX + b.maxX) / 2).toBeCloseTo(0, 5);
    expect((b.minY + b.maxY) / 2).toBeCloseTo(0, 5);
  });

  it("es más ancho que alto (texto horizontal)", () => {
    const b = bbox(mp);
    expect(b.w).toBeGreaterThan(b.h);
  });

  it("cada contorno exterior tiene al menos 3 puntos", () => {
    for (const p of mp) expect(p.outer.length).toBeGreaterThanOrEqual(3);
  });
});

describe("textToMultiPolygon — 'I' (sin huecos)", () => {
  it("no tiene huecos", () => {
    const mp = textToMultiPolygon(font, "I", 50);
    const totalHoles = mp.reduce((acc, p) => acc + p.holes.length, 0);
    expect(totalHoles).toBe(0);
  });
});

describe("textToMultiPolygon — string vacío", () => {
  it("devuelve []", () => {
    expect(textToMultiPolygon(font, "", 130)).toEqual([]);
  });
});
