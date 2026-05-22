import { describe, it, expect } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { meshesTo3mf, buildModelXml, type NamedMesh } from "./threemf";
import { extrudePolygon } from "./extrude";
import type { Polygon } from "./types";

const square: Polygon = {
  outer: [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
  holes: [],
};

const layers: NamedMesh[] = [
  { mesh: extrudePolygon(square, 0, 0.6), name: "negro_exterior" },
  { mesh: extrudePolygon(square, 0.6, 1.2), name: "borde_blanco" },
  { mesh: extrudePolygon(square, 1.2, 1.8), name: "letras" },
];

describe("buildModelXml", () => {
  it("crea un <object> por cada malla no vacía", () => {
    const xml = buildModelXml(layers);
    expect((xml.match(/<object /g) ?? []).length).toBe(3);
    expect((xml.match(/<item /g) ?? []).length).toBe(3);
  });

  it("los objectid de build coinciden con los object id", () => {
    const xml = buildModelXml(layers);
    expect(xml).toContain('<object id="1"');
    expect(xml).toContain('<object id="3"');
    expect(xml).toContain('<item objectid="1"/>');
    expect(xml).toContain('<item objectid="3"/>');
  });

  it("declara unidad en milímetros", () => {
    expect(buildModelXml(layers)).toContain('unit="millimeter"');
  });

  it("omite mallas vacías", () => {
    const withEmpty: NamedMesh[] = [
      ...layers,
      { mesh: { vertices: [], faces: [] }, name: "vacia" },
    ];
    const xml = buildModelXml(withEmpty);
    expect((xml.match(/<object /g) ?? []).length).toBe(3);
  });

  it("la cantidad de <vertex> del primer objeto coincide con la malla", () => {
    const xml = buildModelXml([layers[0]]);
    expect((xml.match(/<vertex /g) ?? []).length).toBe(layers[0].mesh.vertices.length);
  });
});

describe("meshesTo3mf — paquete OPC", () => {
  const bytes = meshesTo3mf(layers);

  it("empieza con la firma de un ZIP (PK)", () => {
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'
  });

  it("contiene los 3 archivos obligatorios del paquete", () => {
    const files = unzipSync(bytes);
    expect(Object.keys(files).sort()).toEqual(
      ["3D/3dmodel.model", "[Content_Types].xml", "_rels/.rels"].sort(),
    );
  });

  it("el modelo descomprimido es XML válido con 3 objetos", () => {
    const files = unzipSync(bytes);
    const model = strFromU8(files["3D/3dmodel.model"]);
    expect(model).toContain("<model");
    expect((model.match(/<object /g) ?? []).length).toBe(3);
  });

  it(".rels apunta al modelo", () => {
    const files = unzipSync(bytes);
    const rels = strFromU8(files["_rels/.rels"]);
    expect(rels).toContain("/3D/3dmodel.model");
  });
});
