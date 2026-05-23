import { describe, it, expect } from "vitest";
import { meshToStlBinary, faceNormal } from "./stl";
import type { Mesh } from "./types";

/** Triángulo unitario en el plano Z=0, winding CCW visto desde +Z. */
const triangle: Mesh = {
  vertices: [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
  ],
  faces: [[0, 1, 2]],
};

describe("faceNormal", () => {
  it("devuelve +Z para un triángulo CCW en el plano XY", () => {
    const n = faceNormal([0, 0, 0], [1, 0, 0], [0, 1, 0]);
    expect(n[0]).toBeCloseTo(0);
    expect(n[1]).toBeCloseTo(0);
    expect(n[2]).toBeCloseTo(1);
  });

  it("invierte el signo si el winding es CW", () => {
    const n = faceNormal([0, 0, 0], [0, 1, 0], [1, 0, 0]);
    expect(n[2]).toBeCloseTo(-1);
  });

  it("normaliza (longitud 1)", () => {
    const n = faceNormal([0, 0, 0], [3, 0, 0], [0, 4, 0]);
    expect(Math.hypot(n[0], n[1], n[2])).toBeCloseTo(1);
  });
});

describe("meshToStlBinary", () => {
  it("produce el tamaño exacto: 84 + 50 por triángulo", () => {
    const bytes = meshToStlBinary(triangle);
    expect(bytes.byteLength).toBe(84 + 50 * 1);
  });

  it("escribe el conteo de triángulos en el offset 80 (uint32 LE)", () => {
    const bytes = meshToStlBinary(triangle);
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(80, true)).toBe(1);
  });

  it("preserva las coordenadas de los vértices del primer triángulo", () => {
    const bytes = meshToStlBinary(triangle);
    const view = new DataView(bytes.buffer);
    // Saltea header(80) + count(4) + normal(12) = offset 96
    expect(view.getFloat32(96, true)).toBeCloseTo(0); // v0.x
    expect(view.getFloat32(100, true)).toBeCloseTo(0); // v0.y
    expect(view.getFloat32(108, true)).toBeCloseTo(1); // v1.x
    expect(view.getFloat32(96 + 24 + 4, true)).toBeCloseTo(1); // v2.y
  });

  it("escribe la normal correcta del triángulo", () => {
    const bytes = meshToStlBinary(triangle);
    const view = new DataView(bytes.buffer);
    // normal arranca en offset 84
    expect(view.getFloat32(84, true)).toBeCloseTo(0);
    expect(view.getFloat32(88, true)).toBeCloseTo(0);
    expect(view.getFloat32(92, true)).toBeCloseTo(1);
  });

  it("maneja una malla vacía (0 triángulos)", () => {
    const bytes = meshToStlBinary({ vertices: [], faces: [] });
    expect(bytes.byteLength).toBe(84);
    expect(new DataView(bytes.buffer).getUint32(80, true)).toBe(0);
  });
});
