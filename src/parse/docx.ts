import JSZip from "jszip";
import mammoth from "mammoth";
import type { LayoutSignals } from "../types";
import { emptyLayout } from "./layout";

export async function parseDocx(file: File): Promise<{ text: string; layout: LayoutSignals }> {
  const layout = emptyLayout("docx", file.name);
  const buffer = await file.arrayBuffer();

  const zip = await JSZip.loadAsync(buffer);
  const documentXml = await zip.file("word/document.xml")?.async("string");
  if (!documentXml) {
    throw new Error("This Word file is missing document content.");
  }

  layout.hasTables = /<w:tbl[\s>]/.test(documentXml);
  layout.hasImages = /<w:drawing[\s>]/.test(documentXml) || /<w:pict[\s>]/.test(documentXml) || Boolean(zip.file(/word\/media\//)[0]);
  layout.hasColumns = /<w:cols[^>]*w:num="([2-9]|[1-9]\d+)"/.test(documentXml);

  const headerFiles = Object.keys(zip.files).filter((name) => /^word\/header\d*\.xml$/i.test(name));
  const footerFiles = Object.keys(zip.files).filter((name) => /^word\/footer\d*\.xml$/i.test(name));
  const headerText = await collectXmlText(zip, headerFiles);
  const footerText = await collectXmlText(zip, footerFiles);
  layout.hasHeaders = headerText.replace(/\s/g, "").length > 0;
  layout.hasFooters = footerText.replace(/\s/g, "").length > 0;
  layout.headerFooterText = `${headerText} ${footerText}`.trim();

  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  const text = result.value.trim();
  layout.extractedCharCount = text.length;
  layout.likelyScanned = text.replace(/\s/g, "").length < 40;
  if (result.messages.length) {
    layout.parseNotes.push(...result.messages.slice(0, 3).map((msg) => msg.message));
  }
  return { text, layout };
}

async function collectXmlText(zip: JSZip, names: string[]): Promise<string> {
  const parts: string[] = [];
  for (const name of names) {
    const xml = await zip.file(name)?.async("string");
    if (!xml) continue;
    const texts = [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((match) => match[1]);
    parts.push(texts.join(" "));
  }
  return parts.join(" ").trim();
}
