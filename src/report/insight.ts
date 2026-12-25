import type { ScanReport, SectionScore } from "../types";
import { countByStatus } from "./helpers";

export type HeroInsight = {
  id: string;
  label: string;
  detail: string;
  jump: string;
};

export type HeroMeterState =
  | { kind: "empty"; kicker: string; value: string; note: string; hint: string }
  | { kind: "ready"; kicker: string; value: string; note: string; hint: string }
  | {
      kind: "scored";
      kicker: string;
      value: string;
      note: string;
      score: number;
      insights: HeroInsight[];
    };

const SECTION_JUMP: Record<string, string> = {
  hard: "hard-skills",
  title: "role-fit",
  soft: "soft-skills",
  keywords: "keywords",
  education: "role-fit",
  experience: "role-fit",
  parse: "parseability",
};

export function sectionJumpId(sectionId: string): string {
  return SECTION_JUMP[sectionId] ?? "overview";
}

export function weakestSection(report: ScanReport): SectionScore | null {
  const scored = report.sections.filter((section) => section.score != null);
  if (!scored.length) return null;
  return scored.reduce((lowest, section) =>
    (section.score ?? 100) < (lowest.score ?? 100) ? section : lowest,
  );
}

export function heroInsights(report: ScanReport): HeroInsight[] {
  const hard = countByStatus(report.hardSkills);
  const attention = report.checks.filter((check) => check.status !== "pass").length;
  const weakest = weakestSection(report);
  const insights: HeroInsight[] = [
    {
      id: "hard-skills",
      label: "Hard skills",
      detail: `${hard.found} found · ${hard.missing} missing`,
      jump: "hard-skills",
    },
    {
      id: "parseability",
      label: "Parseability",
      detail: `${report.parseScore} · ${attention} to review`,
      jump: "parseability",
    },
  ];
  if (weakest) {
    insights.push({
      id: "weakest",
      label: "Weakest section",
      detail: `${weakest.label} · ${weakest.score}`,
      jump: sectionJumpId(weakest.id),
    });
  }
  return insights;
}

export function heroMeterState(
  report: ScanReport | null,
  resumeReady: boolean,
  jobReady: boolean,
): HeroMeterState {
  if (report) {
    return {
      kind: "scored",
      kicker: "Match score",
      value: String(report.overall),
      note: report.overall >= report.target ? `At target ${report.target}` : `Target ${report.target}`,
      score: report.overall,
      insights: heroInsights(report),
    };
  }
  if (resumeReady || jobReady) {
    return {
      kind: "ready",
      kicker: "Ready to score",
      value: "Ready",
      note: resumeReady && jobReady ? "Press Score this match" : "Add the missing text",
      hint: "This ring fills with the match score after you score a resume against a job.",
    };
  }
  return {
    kind: "empty",
    kicker: "No score yet",
    value: "—",
    note: "Waiting for a scan",
    hint: "Add a resume and a job. The match score and a short insight will appear here.",
  };
}
