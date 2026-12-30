/**
 * Turns Marathi text into outlines. Picture libraries misplace vowel signs such as
 * का and कि, so HarfBuzz (the engine browsers use) decides where each letter goes.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import * as hb from "harfbuzzjs";

type Weight = "400Regular" | "700Bold";
const loaded = new Map<Weight, { font: hb.Font; unitsPerEm: number }>();

function load(weight: Weight) {
  let entry = loaded.get(weight);
  if (!entry) {
    const file = path.join(process.cwd(), "node_modules/@expo-google-fonts/mukta", weight, `Mukta_${weight}.ttf`);
    const bytes = readFileSync(file);
    const face = new hb.Face(new hb.Blob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer));
    entry = { font: new hb.Font(face), unitsPerEm: face.upem };
    loaded.set(weight, entry);
  }
  return entry;
}

interface Options {
  bold?: boolean;
  anchor?: "start" | "middle" | "end";
  fill?: string;
  /** Extra SVG attributes, such as a filter. */
  attributes?: string;
}

export function drawText(text: string, x: number, y: number, size: number, options: Options = {}): string {
  const { font, unitsPerEm } = load(options.bold ? "700Bold" : "400Regular");
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);

  const positions = buffer.getGlyphPositions();
  let pen = 0;
  const glyphs = buffer.getGlyphInfos().map((glyph, i) => {
    const p = positions[i]!;
    const drawn = `<path transform="translate(${pen + p.xOffset} ${p.yOffset})" d="${font.glyphToPath(glyph.codepoint)}"/>`;
    pen += p.xAdvance;
    return drawn;
  });

  const scale = size / unitsPerEm;
  const shift = { start: 0, middle: 0.5, end: 1 }[options.anchor ?? "start"] * pen * scale;
  // Font outlines grow upwards and SVG grows downwards, hence the minus sign.
  return `<g transform="translate(${x - shift} ${y}) scale(${scale} ${-scale})" fill="${options.fill ?? "#26231c"}" ${options.attributes ?? ""}>${glyphs.join("")}</g>`;
}
