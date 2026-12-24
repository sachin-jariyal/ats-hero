export type FileKind = "pdf" | "docx" | "txt" | "paste" | "unknown";

export type LayoutSignals = {
  fileKind: FileKind;
  fileName: string | null;
  pageCount: number | null;
  hasTables: boolean;
  hasColumns: boolean;
  hasImages: boolean;
  hasHeaders: boolean;
  hasFooters: boolean;
  headerFooterText: string;
  extractedCharCount: number;
  likelyScanned: boolean;
  parseNotes: string[];
};

export type ParsedResume = {
  text: string;
  layout: LayoutSignals;
};

export type SkillHit = {
  name: string;
  aliases: string[];
  jdCount: number;
  resumeCount: number;
  found: boolean;
};

export type CheckStatus = "pass" | "warn" | "fail";

export type AtsCheck = {
  id: string;
  title: string;
  status: CheckStatus;
  finding: string;
  fix: string;
};

export type SectionScore = {
  id: string;
  label: string;
  score: number | null;
  weight: number;
  included: boolean;
  summary: string;
};

export type TitleMatch = {
  jobTitle: string | null;
  resumeHeadline: string | null;
  matched: boolean;
  score: number;
  detail: string;
  fix: string;
};

export type EducationSignal = {
  stated: boolean;
  requiredLevel: string | null;
  resumeLevel: string | null;
  matched: boolean;
  score: number;
  detail: string;
  fix: string;
};

export type ExperienceSignal = {
  stated: boolean;
  requiredYears: number | null;
  resumeYears: number | null;
  seniority: string | null;
  matched: boolean;
  score: number;
  detail: string;
  fix: string;
};

export type ScanReport = {
  overall: number;
  target: number;
  sections: SectionScore[];
  hardSkills: SkillHit[];
  softSkills: SkillHit[];
  keywords: SkillHit[];
  title: TitleMatch;
  education: EducationSignal;
  experience: ExperienceSignal;
  checks: AtsCheck[];
  parseScore: number;
  wordCount: number;
  measurableResults: number;
  fixes: string[];
  resumeText: string;
  jobText: string;
  layout: LayoutSignals;
  excluded: string[];
};
