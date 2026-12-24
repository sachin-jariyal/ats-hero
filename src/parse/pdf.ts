import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { LayoutSignals } from "../types";
import { emptyLayout } from "./layout";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

type TextItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

function isTextItem(item: unknown): item is { str: string; transform: number[]; width: number; height: number } {
  return Boolean(item && typeof item === "object" && "str" in item && "transform" in item);
}

export async function parsePdf(file: File): Promise<{ text: string; layout: LayoutSignals }> {
  const layout = emptyLayout("pdf", file.name);
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  layout.pageCount = pdf.numPages;

  const pagesText: string[] = [];
  const headerBits: string[] = [];
  const footerBits: string[] = [];
  let imageCount = 0;
  let columnPages = 0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: TextItem[] = [];

    for (const raw of content.items) {
      if (!isTextItem(raw) || !raw.str.trim()) continue;
      items.push({
        str: raw.str,
        x: raw.transform[4],
        y: raw.transform[5],
        width: raw.width,
        height: raw.height || 10,
      });
    }

    const pageHeight = viewport.height;
    const topBand = pageHeight - 36;
    const bottomBand = 36;

    for (const item of items) {
      if (item.y >= topBand) headerBits.push(item.str);
      if (item.y <= bottomBand) footerBits.push(item.str);
    }

    if (pageLooksColumnar(items, viewport.width)) columnPages += 1;
    pagesText.push(reconstructPage(items));

    const ops = await page.getOperatorList();
    for (const fn of ops.fnArray) {
      if (
        fn === pdfjs.OPS.paintImageXObject ||
        fn === pdfjs.OPS.paintInlineImageXObject ||
        fn === pdfjs.OPS.paintImageMaskXObject
      ) {
        imageCount += 1;
      }
    }
  }

  const text = pagesText.join("\n\n").trim();
  layout.extractedCharCount = text.length;
  layout.hasImages = imageCount > 0;
  layout.hasColumns = columnPages > 0;
  layout.hasTables = detectPdfTables(pagesText.join("\n"));
  layout.hasHeaders = headerBits.join(" ").trim().length > 12;
  layout.hasFooters = footerBits.join(" ").trim().length > 8;
  layout.headerFooterText = [...headerBits, ...footerBits].join(" ").trim();
  layout.likelyScanned = text.replace(/\s/g, "").length < 40 && (layout.hasImages || pdf.numPages > 0);
  if (layout.likelyScanned) {
    layout.parseNotes.push("Little or no selectable text was found. This file may be a scan or image-only PDF.");
  }
  return { text, layout };
}

function reconstructPage(items: TextItem[]): string {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const item of sorted) {
    const line = lines.find((group) => Math.abs(group[0].y - item.y) < 3.5);
    if (line) line.push(item);
    else lines.push([item]);
  }
  return lines
    .map((line) =>
      line
        .sort((a, b) => a.x - b.x)
        .map((item) => item.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .join("\n");
}

function pageLooksColumnar(items: TextItem[], pageWidth: number): boolean {
  if (items.length < 20) return false;
  const mid = pageWidth / 2;
  const left = items.filter((item) => item.x + item.width < mid - 12).length;
  const right = items.filter((item) => item.x > mid + 12).length;
  const centerish = items.length - left - right;
  return left > 8 && right > 8 && centerish < items.length * 0.45;
}

function detectPdfTables(text: string): boolean {
  const lines = text.split("\n");
  const aligned = lines.filter((line) => (line.match(/\s{3,}/g) || []).length >= 2).length;
  return aligned >= 5;
}
