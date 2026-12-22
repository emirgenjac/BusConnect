import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

const dir = path.resolve(".");
const htmlPath = path.join(dir, "index.html");
const rawPdf = path.join(dir, "elaborat-raw.pdf");
const outPdf = path.resolve(dir, "..", "BusConnect-elaborat-i-plan.pdf");
const edge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const fontPath = "C:\\Windows\\Fonts\\arial.ttf";

const browser = await puppeteer.launch({
  executablePath: edge,
  headless: true,
  args: ["--disable-gpu", "--font-render-hinting=none"],
});

try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle0" });
  await page.emulateMediaType("print");
  await page.pdf({
    path: rawPdf,
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
} finally {
  await browser.close();
}

const pdfDoc = await PDFDocument.load(await readFile(rawPdf));
pdfDoc.registerFontkit(fontkit);
const font = await pdfDoc.embedFont(await readFile(fontPath), { subset: true });
const muted = rgb(0.36, 0.42, 0.45);
const line = rgb(0.75, 0.8, 0.83);
const pages = pdfDoc.getPages();

pages.forEach((page, index) => {
  const { width, height } = page.getSize();
  const left = 42;
  const right = width - 42;
  page.drawText("STEM LABS  ·  Stručna praksa", {
    x: left,
    y: height - 28,
    size: 8,
    font,
    color: muted,
  });
  const rightLabel = "BusConnect  ·  Elaborat i plan";
  const rightWidth = font.widthOfTextAtSize(rightLabel, 8);
  page.drawText(rightLabel, {
    x: right - rightWidth,
    y: height - 28,
    size: 8,
    font,
    color: muted,
  });
  page.drawLine({
    start: { x: left, y: height - 34 },
    end: { x: right, y: height - 34 },
    thickness: 0.4,
    color: line,
  });

  const footerLeft = "Demonstracijski prototip";
  page.drawText(footerLeft, {
    x: left,
    y: 22,
    size: 8,
    font,
    color: muted,
  });
  const pageLabel = `${index + 1}  /  ${pages.length}`;
  const pageWidth = font.widthOfTextAtSize(pageLabel, 8);
  page.drawText(pageLabel, {
    x: right - pageWidth,
    y: 22,
    size: 8,
    font,
    color: muted,
  });
  page.drawLine({
    start: { x: left, y: 34 },
    end: { x: right, y: 34 },
    thickness: 0.4,
    color: line,
  });
});

await writeFile(outPdf, await pdfDoc.save());
console.log(`pages ${pages.length}`);
console.log(outPdf);
