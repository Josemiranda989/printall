import { describe, it, expect } from "vitest";
import { extrudePolygon, extrudeMulti, signedArea } from "./extrude";
import { faceNormal } from "./stl";
import type { Mesh, Polygon } from "./types";

const square: Polygon = {
  outer: [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
  holes: [],
};

const squareWithHole: Polygon = {
  outer: [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
  holes: [
    [
      [3, 3],
      [7, 3],
      [7, 7],
      [3, 7],
    ],
  ],
};

/** Cuenta cuántas caras comparten cada arista (par no ordenado de vértices). */
function edgeUseCount(mesh: Mesh): Map<string, number> {
  const counts = new Map<string, number>();
  for (const [a, b, c] of mesh.faces) {
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

describe("signedArea", () => {
  it("es positiva para un anillo CCW", () => {
    expect(signedArea(square.outer)).toBeGreaterThan(0);
  });
  it("es negativa para un anillo CW", () => {
    expect(signedArea([...square.outer].reverse())).toBeLessThan(0);
  });
});

describe("extrudePolygon — cubo simple", () => {
  const mesh = extrudePolygon(square, 0, 2);

  it("genera 8 vértices y 12 caras", () => {
    expect(mesh.vertices).toHaveLength(8);
    expect(mesh.faces).toHaveLength(12);
  });

  it("todos los vértices están en z=0 o z=2", () => {
    for (const v of mesh.vertices) {
      expect([0, 2]).toContain(v[2]);
    }
  });

  it("es watertight: cada arista compartida por exactamente 2 caras", () => {
    for (const count of edgeUseCount(mesh).values()) {
      expect(count).toBe(2);
    }
  });

  it("cumple Euler (V - E + F = 2)", () => {
    const V = mesh.vertices.length;
    const E = edgeUseCount(mesh).size;
    const F = mesh.faces.length;
    expect(V - E + F).toBe(2);
  });

  it("la tapa superior mira hacia +Z y la inferior hacia -Z", () => {
    // primera cara = tapa superior, debe tener normal +Z
    const [a, b, c] = mesh.faces[0];
    const nTop = faceNormal(mesh.vertices[a], mesh.vertices[b], mesh.vertices[c]);
    expect(nTop[2]).toBeGreaterThan(0.9);
    // la cara de la tapa inferior (índice 2, tras las 2 de arriba)
    const [d, e, f] = mesh.faces[2];
    const nBot = faceNormal(mesh.vertices[d], mesh.vertices[e], mesh.vertices[f]);
    expect(nBot[2]).toBeLessThan(-0.9);
  });
});

describe("extrudePolygon — con hueco", () => {
  const mesh = extrudePolygon(squareWithHole, 0, 1);

  it("genera 16 vértices (8 perfil × 2 planos)", () => {
    expect(mesh.vertices).toHaveLength(16);
  });

  it("sigue siendo watertight con el hueco", () => {
    for (const count of edgeUseCount(mesh).values()) {
      expect(count).toBe(2);
    }
  });
});

describe("extrudePolygon — degenerado", () => {
  it("devuelve malla vacía si el contorno tiene menos de 3 puntos", () => {
    const mesh = extrudePolygon({ outer: [[0, 0], [1, 1]], holes: [] }, 0, 1);
    expect(mesh.vertices).toHaveLength(0);
    expect(mesh.faces).toHaveLength(0);
  });
});

describe("extrudeMulti", () => {
  it("concatena dos cuadrados reindexando las caras", () => {
    const mp = [square, square];
    const mesh = extrudeMulti(mp, 0, 2);
    expect(mesh.vertices).toHaveLength(16);
    expect(mesh.faces).toHaveLength(24);
    // ningún índice de cara fuera de rango
    for (const face of mesh.faces) {
      for (const idx of face) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(16);
      }
    }
  });
});
