/**
 * Carga la fuente por defecto de los generadores (Archivo Black), con cache.
 *
 * Usa la misma estrategia que los endpoints OG del proyecto (createRequire +
 * readFile sobre el .woff de @fontsource): funciona igual en Windows y Linux,
 * sin depender de fuentes del sistema operativo.
 */

import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import type { Font } from "opentype.js";
import { parseFont } from "./glyphs";

const require = createRequire(import.meta.url);

let cache: Font | null = null;

export async function loadDefaultFont(): Promise<Font> {
  if (cache) return cache;
  const fontPath = require.resolve(
    "@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff",
  );
  const buf = await readFile(fontPath);
  cache = parseFont(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  );
  return cache;
}
