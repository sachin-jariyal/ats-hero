import type { AtsCheck, LayoutSignals } from "../types";
import { wordCount } from "../parse/text";

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/;
const DATE = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\b|\b\d{1,2}\/\d{4}\b|\b(?:19|20)\d{2}\s*[–-]\s*(?:present|current|(?:19|20)\d{2})\b/i;

const SECTION_GROUPS = [
  { id: "experience", labels: ["experience", "work experience", "employment", "professional experience", "work history"] },
  { id: "education", labels: ["education", "academic"] },
  { id: "skills", labels: ["skills", "technical skills", "core skills", "technologies"] },
];

export function runChecks(resumeText: string, layout: LayoutSignals): AtsCheck[] {
  const checks: AtsCheck[] = [];
  const words = wordCount(resumeText);
  const lower = resumeText.toLowerCase();

  checks.push(fileTypeCheck(layout));
  checks.push(lengthCheck(words));
  checks.push(contactCheck(resumeText, layout));
  checks.push(sectionCheck(lower));
  checks.push(dateCheck(resumeText));
  checks.push(layoutCheck("tables", "Tables", layout.hasTables, layout.fileKind === "paste", {
    pass: "No table structure was detected.",
    fail: "Table-like structure was detected. Many parsers read table cells out of order.",
    fix: "Replace tables with simple headings and bullet lists in a single column.",
    unknown: "Pasted text cannot confirm whether the original file used tables.",
  }));
  checks.push(layoutCheck("columns", "Columns", layout.hasColumns, layout.fileKind === "paste", {
    pass: "The resume looks single-column.",
    fail: "A multi-column layout was detected. Parsers may read across columns instead of down the page.",
    fix: "Move sidebar content into the main column and keep one top-to-bottom reading order.",
    unknown: "Pasted text cannot confirm the original column layout.",
  }));
  checks.push(layoutCheck("images", "Images", layout.hasImages, layout.fileKind === "paste" || layout.fileKind === "txt", {
    pass: "No images were detected in the file.",
    fail: "Images or graphics were found. Text inside an image is invisible to most parsers.",
    fix: "Remove photos, icons, and skill bars. Write skills as plain text.",
    unknown: "This input cannot confirm whether the original file contained images.",
  }));
  checks.push(headerFooterCheck(layout, resumeText));
  checks.push(scanCheck(layout));

  return checks;
}

function fileTypeCheck(layout: LayoutSignals): AtsCheck {
  if (layout.fileKind === "pdf" || layout.fileKind === "docx") {
    return {
      id: "file-type",
      title: "File type",
      status: "pass",
      finding: `${layout.fileName || layout.fileKind.toUpperCase()} is a widely accepted resume format.`,
      fix: "Keep using a text-based PDF or DOCX unless the employer asks for a specific type.",
    };
  }
  if (layout.fileKind === "txt") {
    return {
      id: "file-type",
      title: "File type",
      status: "warn",
      finding: "Plain text parses cleanly, but most employers ask for PDF or DOCX.",
      fix: "After editing, export the resume as a text-based PDF or DOCX for the application.",
    };
  }
  return {
    id: "file-type",
    title: "File type",
    status: "warn",
    finding: "Resume text was pasted, so the original file type could not be checked.",
    fix: "Upload the PDF or DOCX you plan to submit if you want file-structure checks.",
  };
}

function lengthCheck(words: number): AtsCheck {
  if (words >= 200 && words <= 900) {
    return {
      id: "length",
      title: "Length",
      status: "pass",
      finding: `The resume is ${words} words, inside a typical one-to-two page range.`,
      fix: "Keep the resume tight. Cut repeated duties before cutting measurable results.",
    };
  }
  if (words < 200) {
    return {
      id: "length",
      title: "Length",
      status: words < 120 ? "fail" : "warn",
      finding: `The resume is ${words} words, which is short for most experienced roles.`,
      fix: "Add a summary, dated roles, and 3–5 bullets per recent job, using keywords from the posting.",
    };
  }
  return {
    id: "length",
    title: "Length",
    status: "warn",
    finding: `The resume is ${words} words. Long resumes can bury the match.`,
    fix: "Trim older or unrelated roles so the most relevant experience stays on the first page.",
  };
}

function contactCheck(resumeText: string, layout: LayoutSignals): AtsCheck {
  const email = EMAIL.test(resumeText);
  const phone = PHONE.test(resumeText);
  const headerHasContact = EMAIL.test(layout.headerFooterText) || PHONE.test(layout.headerFooterText);
  if (email && phone && !headerHasContact) {
    return {
      id: "contact",
      title: "Contact info",
      status: "pass",
      finding: "Email and phone number were found in the resume body.",
      fix: "Keep name, email, phone, and city in the body at the top of the first page.",
    };
  }
  if (headerHasContact) {
    return {
      id: "contact",
      title: "Contact info",
      status: "fail",
      finding: "Contact details appear in a header or footer, where some parsers drop them.",
      fix: "Move your name, email, and phone into the main body at the top of the resume.",
    };
  }
  const missing = [!email ? "email" : null, !phone ? "phone number" : null].filter(Boolean).join(" and ");
  return {
    id: "contact",
    title: "Contact info",
    status: "fail",
    finding: `Could not find a ${missing} in the extracted text.`,
    fix: "Place a professional email and phone number under your name in plain text, not as an icon or image.",
  };
}

function sectionCheck(lower: string): AtsCheck {
  const missing = SECTION_GROUPS.filter((group) => !group.labels.some((label) => lower.includes(label))).map(
    (group) => group.id,
  );
  if (!missing.length) {
    return {
      id: "sections",
      title: "Section headings",
      status: "pass",
      finding: "Standard Experience, Education, and Skills headings were found.",
      fix: "Keep those standard headings. Avoid creative labels a parser may not map.",
    };
  }
  return {
    id: "sections",
    title: "Section headings",
    status: missing.length > 1 ? "fail" : "warn",
    finding: `Missing standard heading${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`,
    fix: "Use headings such as Work Experience, Education, and Skills on their own lines.",
  };
}

function dateCheck(resumeText: string): AtsCheck {
  if (DATE.test(resumeText)) {
    return {
      id: "dates",
      title: "Date formatting",
      status: "pass",
      finding: "Month-year or year range dates were found.",
      fix: "Keep a consistent format such as Mar 2022 – Present on every role.",
    };
  }
  return {
    id: "dates",
    title: "Date formatting",
    status: "warn",
    finding: "No clear employment dates were found.",
    fix: "Add start and end dates to each role in a consistent month-year format.",
  };
}

function layoutCheck(
  id: string,
  title: string,
  flagged: boolean,
  unknown: boolean,
  copy: { pass: string; fail: string; fix: string; unknown: string },
): AtsCheck {
  if (unknown) {
    return { id, title, status: "warn", finding: copy.unknown, fix: "Upload the PDF or DOCX you will submit for a structure check." };
  }
  if (flagged) {
    return { id, title, status: "fail", finding: copy.fail, fix: copy.fix };
  }
  return { id, title, status: "pass", finding: copy.pass, fix: "Keep this layout simple when you edit the resume." };
}

function headerFooterCheck(layout: LayoutSignals, resumeText: string): AtsCheck {
  if (layout.fileKind === "paste" || layout.fileKind === "txt") {
    return {
      id: "headers",
      title: "Headers and footers",
      status: "warn",
      finding: "Headers and footers can only be checked on an uploaded PDF or DOCX.",
      fix: "Upload the file you plan to submit to confirm contact details are not trapped in a header.",
    };
  }
  if (layout.hasHeaders || layout.hasFooters) {
    const contactInHeader = EMAIL.test(layout.headerFooterText) || PHONE.test(layout.headerFooterText);
    return {
      id: "headers",
      title: "Headers and footers",
      status: contactInHeader ? "fail" : "warn",
      finding: contactInHeader
        ? "Header or footer text includes contact details."
        : "Header or footer text was found. Some systems ignore that region.",
      fix: "Move important text into the document body and leave headers and footers empty.",
    };
  }
  void resumeText;
  return {
    id: "headers",
    title: "Headers and footers",
    status: "pass",
    finding: "No header or footer text was detected.",
    fix: "Keep page headers and footers empty.",
  };
}

function scanCheck(layout: LayoutSignals): AtsCheck {
  if (layout.likelyScanned) {
    return {
      id: "text-layer",
      title: "Selectable text",
      status: "fail",
      finding: "The file looks scanned or image-only.",
      fix: "Export a text-based PDF from the original document, or paste the resume text.",
    };
  }
  return {
    id: "text-layer",
    title: "Selectable text",
    status: "pass",
    finding: "Readable text was extracted from the resume.",
    fix: "Keep exporting text-based files rather than photos of a printed resume.",
  };
}

export function parseScore(checks: AtsCheck[]): number {
  const weight = { pass: 1, warn: 0.55, fail: 0 };
  const total = checks.reduce((sum, check) => sum + weight[check.status], 0);
  return Math.round((total / checks.length) * 100);
}

export function countMeasurableResults(resumeText: string): number {
  const matches = resumeText.match(/\b\d+(?:\.\d+)?%|\b\$\d+|\b\d+\+?\s+(?:users|customers|hours|days|weeks|months|people|clients)\b/gi);
  return matches ? matches.length : 0;
}
