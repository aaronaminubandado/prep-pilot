/**
 * Builds a minimal PDF from fixtures/lesson/sorting-algorithms.txt.
 * Run: node scripts/generate-lesson-pdf.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const text = readFileSync(
  join(root, "fixtures/lesson/sorting-algorithms.txt"),
  "utf8",
);

function escapePdfString(value) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

const lines = text.split(/\r?\n/);
const fontSize = 11;
const leading = 14;
const marginLeft = 50;
const pageHeight = 792;
const marginTop = 750;
const marginBottom = 50;

const pages = [];
let current = [];
let y = marginTop;

for (const line of lines) {
  if (y < marginBottom) {
    pages.push(current);
    current = [];
    y = marginTop;
  }
  current.push({
    x: marginLeft,
    y,
    text: line.length === 0 ? " " : line,
  });
  y -= leading;
}
if (current.length > 0) pages.push(current);

const pageStreams = pages.map((pageLines) => {
  const ops = pageLines
    .map(
      ({ x, y, text }) =>
        `BT /F1 ${fontSize} Tf ${x} ${y} Td (${escapePdfString(text)}) Tj ET`,
    )
    .join("\n");
  return ops;
});

const objects = [];
const addObject = (body) => {
  objects.push(body);
  return objects.length;
};

const fontObj = addObject(
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
);

const contentObjIds = [];

for (const stream of pageStreams) {
  const content = `<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream`;
  contentObjIds.push(addObject(content));
}

const pagesKids = [];
for (let i = 0; i < pageStreams.length; i++) {
  const pageId = addObject(
    `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 612 ${pageHeight}] /Contents ${contentObjIds[i]} 0 R /Resources << /Font << /F1 ${fontObj} 0 R >> >> >>`,
  );
  pagesKids.push(pageId);
}

const pagesId = addObject(
  `<< /Type /Pages /Kids [${pagesKids.map((id) => `${id} 0 R`).join(" ")}] /Count ${pagesKids.length} >>`,
);

for (const pageId of pagesKids) {
  objects[pageId - 1] = objects[pageId - 1].replace(
    "/Parent 0 0 R",
    `/Parent ${pagesId} 0 R`,
  );
}

const catalogId = addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

let pdf = "%PDF-1.4\n";
const offsets = [0];

for (let i = 0; i < objects.length; i++) {
  offsets.push(Buffer.byteLength(pdf, "utf8"));
  pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
}

const xrefStart = Buffer.byteLength(pdf, "utf8");
pdf += `xref\n0 ${objects.length + 1}\n`;
pdf += "0000000000 65535 f \n";
for (let i = 1; i < offsets.length; i++) {
  pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n`;
pdf += `startxref\n${xrefStart}\n%%EOF\n`;

writeFileSync(join(root, "fixtures/lesson/sorting-algorithms.pdf"), pdf);

console.log(
  `Wrote fixtures/lesson/sorting-algorithms.pdf (${pages.length} page(s))`,
);
