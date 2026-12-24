import type { LayoutSignals, ScanReport, SectionScore, SkillHit } from "../types";
import {
  detectEducation,
  detectExperience,
  extractHardSkills,
  extractJobTitle,
  extractKeywords,
  extractSoftSkills,
  matchTitle,
} from "./extract";
import { countMeasurableResults, parseScore, runChecks } from "./checks";
import { wordCount } from "../parse/text";

const TARGET = 75;

export function scoreResume(
  resumeText: string,
  jobText: string,
  layout: LayoutSignals,
  excluded: string[] = [],
): ScanReport {
  const excludedSet = new Set(excluded.map((item) => item.toLowerCase()));
  const hardSkills = extractHardSkills(jobText, resumeText, excludedSet);
  const softSkills = extractSoftSkills(jobText, resumeText, excludedSet);
  const keywords = extractKeywords(jobText, resumeText, hardSkills, softSkills, excludedSet);
  const title = matchTitle(extractJobTitle(jobText), resumeText);
  const education = detectEducation(jobText, resumeText);
  const experience = detectExperience(jobText, resumeText);
  const checks = runChecks(resumeText, layout);
  const parse = parseScore(checks);
  const words = wordCount(resumeText);
  const measurable = countMeasurableResults(resumeText);

  const hardScore = coverageScore(hardSkills);
  const softScore = coverageScore(softSkills);
  const keywordScore = coverageScore(keywords);

  const sections: SectionScore[] = [
    section("hard", "Hard skills", hardScore, 0.5, true, skillSummary(hardSkills, "hard skills")),
    section("title", "Job title", title.score, 0.15, true, title.detail),
    section("soft", "Soft skills", softScore, 0.15, true, skillSummary(softSkills, "soft skills")),
    section("keywords", "Keywords", keywordScore, 0.1, true, skillSummary(keywords, "keywords")),
    section(
      "education",
      "Education",
      education.stated ? education.score : null,
      0.05,
      education.stated,
      education.detail,
    ),
    section(
      "experience",
      "Experience",
      experience.stated ? experience.score : null,
      0.05,
      experience.stated,
      experience.detail,
    ),
    section("parse", "ATS parseability", parse, 0, false, `${checks.filter((c) => c.status !== "pass").length} parse checks need attention.`),
  ];

  const overall = weightedOverall(sections);
  const fixes = collectFixes({
    hardSkills,
    softSkills,
    keywords,
    titleFix: title.matched ? "" : title.fix,
    educationFix: education.stated && !education.matched ? education.fix : "",
    experienceFix: experience.stated && !experience.matched ? experience.fix : "",
    checks,
    measurable,
    words,
  });

  return {
    overall,
    target: TARGET,
    sections,
    hardSkills,
    softSkills,
    keywords,
    title,
    education,
    experience,
    checks,
    parseScore: parse,
    wordCount: words,
    measurableResults: measurable,
    fixes,
    resumeText,
    jobText,
    layout,
    excluded,
  };
}

function section(
  id: string,
  label: string,
  score: number | null,
  weight: number,
  included: boolean,
  summary: string,
): SectionScore {
  return { id, label, score, weight, included, summary };
}

function coverageScore(skills: SkillHit[]): number {
  if (!skills.length) return 100;
  let earned = 0;
  let total = 0;
  for (const skill of skills) {
    const weight = Math.max(1, skill.jdCount);
    total += weight;
    if (!skill.found) continue;
    const freqRatio = Math.min(1, skill.resumeCount / Math.max(1, skill.jdCount));
    earned += weight * (0.8 + 0.2 * freqRatio);
  }
  return Math.round((earned / total) * 100);
}

function skillSummary(skills: SkillHit[], label: string): string {
  if (!skills.length) return `No ${label} were extracted from this job description.`;
  const found = skills.filter((skill) => skill.found).length;
  return `${found} of ${skills.length} ${label} from the job description appear on the resume.`;
}

function weightedOverall(sections: SectionScore[]): number {
  const active = sections.filter((item) => item.included && item.score != null);
  const weightSum = active.reduce((sum, item) => sum + item.weight, 0) || 1;
  const score = active.reduce((sum, item) => sum + (item.score || 0) * (item.weight / weightSum), 0);
  return Math.max(0, Math.min(100, Math.round(score)));
}

function collectFixes(input: {
  hardSkills: SkillHit[];
  softSkills: SkillHit[];
  keywords: SkillHit[];
  titleFix: string;
  educationFix: string;
  experienceFix: string;
  checks: ScanReport["checks"];
  measurable: number;
  words: number;
}): string[] {
  const fixes: string[] = [];
  const missingHard = input.hardSkills.filter((skill) => !skill.found).slice(0, 8);
  for (const skill of missingHard) {
    fixes.push(
      `Add “${skill.name}” in Skills and in one experience bullet. The job description uses it ${skill.jdCount} time${skill.jdCount === 1 ? "" : "s"}.`,
    );
  }
  const missingSoft = input.softSkills.filter((skill) => !skill.found).slice(0, 4);
  for (const skill of missingSoft) {
    fixes.push(`Show “${skill.name}” with a concrete example, not just the label. The posting mentions it ${skill.jdCount} time${skill.jdCount === 1 ? "" : "s"}.`);
  }
  const missingKeywords = input.keywords.filter((skill) => !skill.found).slice(0, 5);
  for (const skill of missingKeywords) {
    fixes.push(`Work the keyword “${skill.name}” into the summary or a recent bullet if it matches your experience.`);
  }
  if (input.titleFix) fixes.push(input.titleFix);
  if (input.educationFix) fixes.push(input.educationFix);
  if (input.experienceFix) fixes.push(input.experienceFix);
  for (const check of input.checks.filter((item) => item.status !== "pass")) {
    fixes.push(`${check.title}: ${check.fix}`);
  }
  if (input.measurable < 3) {
    fixes.push("Add measurable results, such as a percent change, dollar amount, or time saved, to recent roles.");
  }
  if (input.words > 0 && input.words < 200) {
    fixes.push("The resume is very short. Add dated roles and results so parsers and recruiters have enough text to match.");
  }
  return unique(fixes);
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}
