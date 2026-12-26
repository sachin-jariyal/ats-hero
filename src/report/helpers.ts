import type { ScanReport, SectionScore, SkillHit } from "../types";

export type SkillFilter = "missing" | "found" | "all";
export type SkillGroup = "hard" | "soft" | "keywords";

export function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
}

export function filterSkills(skills: SkillHit[], filter: SkillFilter): SkillHit[] {
  if (filter === "found") return skills.filter((skill) => skill.found);
  if (filter === "missing") return skills.filter((skill) => !skill.found);
  return skills;
}

export function countByStatus(skills: SkillHit[]): { found: number; missing: number; total: number } {
  const found = skills.filter((skill) => skill.found).length;
  return { found, missing: skills.length - found, total: skills.length };
}

export function defaultSkillFilter(skills: SkillHit[]): SkillFilter {
  return skills.some((skill) => !skill.found) ? "missing" : "all";
}

export function skillFixText(group: SkillGroup, skill: SkillHit): string {
  if (group === "hard") {
    return `Add “${skill.name}” in Skills and in one experience bullet. The job description uses it ${skill.jdCount} time${skill.jdCount === 1 ? "" : "s"}.`;
  }
  if (group === "soft") {
    return `Show “${skill.name}” with a concrete example, not just the label. The posting mentions it ${skill.jdCount} time${skill.jdCount === 1 ? "" : "s"}.`;
  }
  return `Work the keyword “${skill.name}” into the summary or a recent bullet if it matches your experience.`;
}

export function skillDomId(group: SkillGroup, name: string): string {
  return `skill-${group}-${slugify(name)}`;
}

export function skillFixId(group: SkillGroup, name: string): string {
  return `fix-${group}-${slugify(name)}`;
}

export type ListedFix = {
  id: string;
  text: string;
};

export type ParseabilitySpotlight = {
  label: string;
  score: number;
  target: number;
  passed: number;
  toReview: number;
  total: number;
};

export function partitionSectionScores(report: ScanReport): {
  parseability: ParseabilitySpotlight;
  weighted: SectionScore[];
} {
  const parseSection = report.sections.find((section) => section.id === "parse");
  const weighted = report.sections.filter((section) => section.id !== "parse");
  const passed = report.checks.filter((check) => check.status === "pass").length;
  const toReview = report.checks.length - passed;
  return {
    parseability: {
      label: parseSection?.label ?? "ATS parseability",
      score: parseSection?.score ?? report.parseScore,
      target: report.target,
      passed,
      toReview,
      total: report.checks.length,
    },
    weighted,
  };
}

export function listedFixes(report: ScanReport): ListedFix[] {
  const used = new Set<string>();
  return report.fixes.map((text) => ({
    id: uniqueId(inferFixId(text, report), used),
    text,
  }));
}

export function findListedFixId(fixes: ListedFix[], group: SkillGroup, name: string): string | null {
  const wanted = skillFixId(group, name);
  return fixes.some((fix) => fix.id === wanted) ? wanted : null;
}

function inferFixId(text: string, report: ScanReport): string {
  for (const skill of report.hardSkills) {
    if (!skill.found && text === skillFixText("hard", skill)) return skillFixId("hard", skill.name);
  }
  for (const skill of report.softSkills) {
    if (!skill.found && text === skillFixText("soft", skill)) return skillFixId("soft", skill.name);
  }
  for (const skill of report.keywords) {
    if (!skill.found && text === skillFixText("keywords", skill)) return skillFixId("keywords", skill.name);
  }
  if (report.title.fix && text === report.title.fix) return "fix-title";
  if (report.education.fix && text === report.education.fix) return "fix-education";
  if (report.experience.fix && text === report.experience.fix) return "fix-experience";
  for (const check of report.checks) {
    if (text === `${check.title}: ${check.fix}`) return `fix-check-${slugify(check.id)}`;
  }
  return `fix-${slugify(text).slice(0, 48)}`;
}

function uniqueId(id: string, used: Set<string>): string {
  let next = id;
  let n = 2;
  while (used.has(next)) {
    next = `${id}-${n}`;
    n += 1;
  }
  used.add(next);
  return next;
}
