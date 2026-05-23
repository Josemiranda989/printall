/**
 * Exportador 3MF multi-objeto.
 *
 * Un .3mf es un paquete OPC (un ZIP) con:
 *   [Content_Types].xml   — tipos MIME del paquete
 *   _rels/.rels           — relación que apunta al modelo
 *   3D/3dmodel.model      — el XML con la geometría
 *
 * Cada capa del badge se escribe como un <object> independiente dentro de
 * <resources>, y todos se colocan en <build>. Al abrir el archivo en
 * OrcaSlicer/Bambu Studio, cada objeto aparece como un cuerpo separado al que
 * se le puede asignar un filamento distinto → impresión multicolor.
 */

import { strToU8, zipSync } from "fflate";
import type { Mesh } from "./types";

/** Una malla con su nombre de objeto para el 3MF. */
export interface NamedMesh {
  mesh: Mesh;
  name: string;
}

/** Formatea un número en mm sin decimales sobrantes ni notación científica. */
function fmt(n: number): string {
  const r = Number(n.toFixed(4));
  return Object.is(r, -0) ? "0" : String(r);
}

function meshToObjectXml(mesh: Mesh, id: number, name: string): string {
  let vertices = "";
  for (const [x, y, z] of mesh.vertices) {
    vertices += `<vertex x="${fmt(x)}" y="${fmt(y)}" z="${fmt(z)}"/>`;
  }
  let triangles = "";
  for (const [a, b, c] of mesh.faces) {
    triangles += `<triangle v1="${a}" v2="${b}" v3="${c}"/>`;
  }
  return (
    `<object id="${id}" type="model" name="${name}">` +
    `<mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh>` +
    `</object>`
  );
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`;

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

/** Construye el XML del modelo 3D con un objeto por malla no vacía. */
export function buildModelXml(parts: NamedMesh[]): string {
  const valid = parts.filter((p) => p.mesh.faces.length > 0);
  const objects = valid.map((p, i) => meshToObjectXml(p.mesh, i + 1, p.name)).join("");
  const items = valid.map((_, i) => `<item objectid="${i + 1}"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<resources>${objects}</resources>
<build>${items}</build>
</model>`;
}

/** Empaqueta varias mallas en un único .3mf multi-objeto. */
export function meshesTo3mf(parts: NamedMesh[]): Uint8Array {
  const model = buildModelXml(parts);
  return zipSync(
    {
      "[Content_Types].xml": strToU8(CONTENT_TYPES),
      "_rels/.rels": strToU8(RELS),
      "3D/3dmodel.model": strToU8(model),
    },
    { level: 6 },
  );
}
