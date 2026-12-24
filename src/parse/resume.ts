import type { FileKind, ParsedResume } from "../types";
import { detectPlainTextLayout, emptyLayout } from "./layout";
import { parseDocx } from "./docx";
import { parsePdf } from "./pdf";
import { normalizeText } from "./text";

const MAX_BYTES = 8 * 1024 * 1024;

export function detectKind(file: File): FileKind {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  if (name.endsWith(".pdf") || type === "application/pdf") return "pdf";
  if (
    name.endsWith(".docx") ||
    type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (name.endsWith(".txt") || type === "text/plain") return "txt";
  return "unknown";
}

export async function parseResumeFile(file: File): Promise<ParsedResume> {
  if (file.size > MAX_BYTES) {
    throw new Error("That file is larger than 8 MB. Upload a smaller PDF, DOCX, or text file.");
  }
  const kind = detectKind(file);
  if (kind === "unknown") {
    throw new Error("Use a PDF, DOCX, or plain text file. Other formats cannot be scored reliably.");
  }
  if (file.size === 0) {
    throw new Error("That file is empty. Choose a resume file with readable text.");
  }

  if (kind === "pdf") {
    try {
      const parsed = await parsePdf(file);
      if (!parsed.text.trim()) {
        throw new Error("No selectable text was found in this PDF. Export a text-based PDF or paste the resume text.");
      }
      parsed.text = normalizeText(parsed.text);
      return parsed;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("No selectable")) throw error;
      throw new Error("This PDF could not be read. Try exporting it again, or paste the resume text.");
    }
  }

  if (kind === "docx") {
    try {
      const parsed = await parseDocx(file);
      if (!parsed.text.trim()) {
        throw new Error("No text was found in this Word file. Paste the resume text instead.");
      }
      parsed.text = normalizeText(parsed.text);
      return parsed;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("No text")) throw error;
      throw new Error("This Word file could not be read. Save it as .docx and try again, or paste the text.");
    }
  }

  const text = normalizeText(await file.text());
  if (!text) {
    throw new Error("That text file is empty.");
  }
  const layout = emptyLayout("txt", file.name);
  const plain = detectPlainTextLayout(text);
  layout.hasTables = plain.hasTables;
  layout.hasColumns = plain.hasColumns;
  layout.extractedCharCount = text.length;
  return { text, layout };
}

export function parsePastedResume(text: string): ParsedResume {
  const cleaned = normalizeText(text);
  const layout = emptyLayout("paste", null);
  const plain = detectPlainTextLayout(cleaned);
  layout.hasTables = plain.hasTables;
  layout.hasColumns = plain.hasColumns;
  layout.extractedCharCount = cleaned.length;
  layout.parseNotes.push("Pasted text cannot reveal tables, images, or headers from the original file.");
  return { text: cleaned, layout };
}
