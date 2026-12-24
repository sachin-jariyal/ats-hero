import type { FileKind, LayoutSignals } from "../types";

export function emptyLayout(kind: FileKind, fileName: string | null): LayoutSignals {
  return {
    fileKind: kind,
    fileName,
    pageCount: null,
    hasTables: false,
    hasColumns: false,
    hasImages: false,
    hasHeaders: false,
    hasFooters: false,
    headerFooterText: "",
    extractedCharCount: 0,
    likelyScanned: false,
    parseNotes: [],
  };
}

export function detectPlainTextLayout(text: string): Pick<
  LayoutSignals,
  "hasTables" | "hasColumns"
> {
  const lines = text.split("\n");
  const pipeRows = lines.filter((line) => (line.match(/\|/g) || []).length >= 2).length;
  const tabRows = lines.filter((line) => (line.match(/\t/g) || []).length >= 2).length;
  const spacedColumns = lines.filter((line) => /\S {4,}\S/.test(line)).length;
  return {
    hasTables: pipeRows >= 3 || tabRows >= 3,
    hasColumns: spacedColumns >= 6,
  };
}
