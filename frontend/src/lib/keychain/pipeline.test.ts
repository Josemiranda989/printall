import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Font } from "opentype.js";
import { parseFont } from "../3d/glyphs";
import { pointInRing, signedArea } from "../3d/geom";
import { buildKeychainGeometry, buildKeychainLayers } from "./pipeline";
import { DEFAULT_KEYCHAIN, type KeychainShape } from "./types";
import type { Mesh } from "../3d/types";

const require = createRequire(import.meta.url);

let font: Font;
beforeAll(() => {
  const woff = require.resolve(
    "@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff",
  );
  const buf = readFileSync(woff);
  font = parseFont(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
});

function edgeUseCount(mesh: Mesh): Map<string, number> {
  const counts = new Map<string, number>();
  for (const [a, b, c] of mesh.faces) {
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

function zRange(mesh: Mesh): [number, number] {
  const zs = mesh.vertices.map((v) => v[2]);
  return [Math.min(...zs), Math.max(...zs)];
}

const SHAPES: KeychainShape[] = ["rounded", "capsule", "circle", "outline"];

describe.each(SHAPES)("buildKeychainLayers — shape '%s'", (shape) => {
  const params = { ...DEFAULT_KEYCHAIN, text: "MONO", shape };

  it("genera base y texto con geometría", () => {
    const l = buildKeychainLayers(font, params);
    expect(l.base.vertices.length).toBeGreaterThan(0);
    expect(l.text.vertices.length).toBeGreaterThan(0);
  });

  it("la base es watertight (cada arista en 2 caras)", () => {
    const l = buildKeychainLayers(font, params);
    for (const count of edgeUseCount(l.base).values()) {
      expect(count).toBe(2);
    }
  });

  it("respeta los rangos Z (base 0→baseZ, texto baseZ→baseZ+textZ)", () => {
    const l = buildKeychainLayers(font, params);
    const [bLo, bHi] = zRange(l.base);
    expect(bLo).toBeCloseTo(0);
    expect(bHi).toBeCloseTo(params.baseZMm);
    const [tLo, tHi] = zRange(l.text);
    expect(tLo).toBeCloseTo(params.baseZMm);
    expect(tHi).toBeCloseTo(params.baseZMm + params.textZMm);
  });
});

describe("buildKeychainGeometry", () => {
  it("el agujero de argolla cae dentro de la placa, en las 4 formas", () => {
    for (const shape of SHAPES) {
      const g = buildKeychainGeometry(font, { ...DEFAULT_KEYCHAIN, text: "AB", shape });
      const inside = g.plate.some((poly) => pointInRing(g.holeCenter, poly.outer));
      expect(inside, `shape ${shape}`).toBe(true);
    }
  });

  it("la placa rodea al texto (área de la placa > área del texto)", () => {
    const g = buildKeychainGeometry(font, { ...DEFAULT_KEYCHAIN, text: "AB", shape: "rounded" });
    const plateArea = g.plate.reduce((a, p) => a + Math.abs(signedArea(p.outer)), 0);
    const textArea = g.text.reduce((a, p) => a + Math.abs(signedArea(p.outer)), 0);
    expect(plateArea).toBeGreaterThan(textArea);
  });

  it("posiciona la argolla a izquierda/derecha según holePosition", () => {
    const left = buildKeychainGeometry(font, { ...DEFAULT_KEYCHAIN, text: "AB", holePosition: "left" });
    const right = buildKeychainGeometry(font, { ...DEFAULT_KEYCHAIN, text: "AB", holePosition: "right" });
    expect(left.holeCenter[0]).toBeLessThan(0);
    expect(right.holeCenter[0]).toBeGreaterThan(0);
  });
});
