import { describe, it, expect } from "vitest";
import { circleRing, roundedRectRing, capsuleRing } from "./shapes";
import { signedArea } from "../3d/geom";
import type { Ring } from "../3d/types";

function bbox(ring: Ring) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

describe("circleRing", () => {
  const ring = circleRing(0, 0, 5, 64);

  it("todos los puntos están a distancia r del centro", () => {
    for (const [x, y] of ring) {
      expect(Math.hypot(x, y)).toBeCloseTo(5, 5);
    }
  });

  it("es CCW (área positiva) y el área ≈ πr²", () => {
    expect(signedArea(ring)).toBeGreaterThan(0);
    expect(Math.abs(signedArea(ring))).toBeCloseTo(Math.PI * 25, 0);
  });
});

describe("roundedRectRing", () => {
  const ring = roundedRectRing(0, 0, 20, 10, 2);

  it("respeta el bounding box w×h", () => {
    const b = bbox(ring);
    expect(b.minX).toBeCloseTo(-10);
    expect(b.maxX).toBeCloseTo(10);
    expect(b.minY).toBeCloseTo(-5);
    expect(b.maxY).toBeCloseTo(5);
  });

  it("es CCW y el área ≈ w*h - (4-π)r² (esquinas recortadas)", () => {
    expect(signedArea(ring)).toBeGreaterThan(0);
    const expected = 20 * 10 - (4 - Math.PI) * 2 * 2;
    expect(Math.abs(signedArea(ring))).toBeCloseTo(expected, 0);
  });

  it("con radius 0 devuelve un rectángulo de 4 esquinas", () => {
    const rect = roundedRectRing(0, 0, 8, 6, 0);
    expect(rect).toHaveLength(4);
    expect(Math.abs(signedArea(rect))).toBeCloseTo(48);
  });

  it("clampea el radius a la mitad del lado menor", () => {
    // radius gigante en un cuadrado → círculo de r=lado/2
    const ring2 = roundedRectRing(0, 0, 10, 10, 999);
    expect(Math.abs(signedArea(ring2))).toBeCloseTo(Math.PI * 25, 0);
  });
});

describe("capsuleRing", () => {
  const ring = capsuleRing(0, 0, 20, 10);

  it("respeta el bounding box w×h", () => {
    const b = bbox(ring);
    expect(b.maxX).toBeCloseTo(10);
    expect(b.maxY).toBeCloseTo(5);
  });

  it("área ≈ (w-2r)*h + πr² con r = h/2", () => {
    const r = 5;
    const expected = (20 - 2 * r) * 10 + Math.PI * r * r;
    expect(Math.abs(signedArea(ring))).toBeCloseTo(expected, 0);
  });
});
