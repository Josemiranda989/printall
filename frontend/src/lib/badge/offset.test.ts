import { describe, it, expect } from "vitest";
import { offsetMulti } from "./offset";
import { signedArea } from "./extrude";
import type { MultiPolygon, Ring } from "./types";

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

const square: MultiPolygon = [
  {
    outer: [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
    holes: [],
  },
];

// Cuadrado 20×20 con hueco central 8×8 (un "marco").
const frame: MultiPolygon = [
  {
    outer: [
      [0, 0],
      [20, 0],
      [20, 20],
      [0, 20],
    ],
    holes: [
      [
        [6, 6],
        [6, 14],
        [14, 14],
        [14, 6],
      ],
    ],
  },
];

describe("offsetMulti — cuadrado", () => {
  const result = offsetMulti(square, 2);

  it("devuelve un único polígono", () => {
    expect(result).toHaveLength(1);
  });

  it("el bounding box crece ~2 mm por cada lado", () => {
    const b = bbox(result[0].outer);
    // de [0,10] pasa a aprox [-2, 12]
    expect(b.minX).toBeCloseTo(-2, 1);
    expect(b.minY).toBeCloseTo(-2, 1);
    expect(b.maxX).toBeCloseTo(12, 1);
    expect(b.maxY).toBeCloseTo(12, 1);
  });

  it("el área crece respecto al original (100 mm²)", () => {
    const area = Math.abs(signedArea(result[0].outer));
    expect(area).toBeGreaterThan(100);
  });
});

describe("offsetMulti — preserva y achica el hueco", () => {
  const result = offsetMulti(frame, 1.5);

  it("mantiene el hueco (no lo cierra con offset chico)", () => {
    expect(result[0].holes.length).toBe(1);
  });

  it("el hueco se achica: su área baja respecto al original (64 mm²)", () => {
    const holeArea = Math.abs(signedArea(result[0].holes[0]));
    expect(holeArea).toBeLessThan(64);
  });

  it("el contorno exterior se agranda", () => {
    const b = bbox(result[0].outer);
    expect(b.maxX).toBeGreaterThan(20);
  });
});

describe("offsetMulti — vacío", () => {
  it("devuelve [] para entrada vacía", () => {
    expect(offsetMulti([], 2)).toEqual([]);
  });
});
