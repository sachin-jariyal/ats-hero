import { describe, expect, it } from "vitest";
import { SAMPLE_JOB, SAMPLE_RESUME } from "../data/samples";
import { emptyLayout } from "../parse/layout";
import { scoreResume } from "../analyze/score";
import {
  countByStatus,
  defaultSkillFilter,
  filterSkills,
  findListedFixId,
  listedFixes,
  partitionSectionScores,
  skillFixText,
} from "./helpers";

describe("report helpers", () => {
  const report = scoreResume(SAMPLE_RESUME, SAMPLE_JOB, emptyLayout("paste", null));

  it("filters skills by found and missing status", () => {
    const counts = countByStatus(report.hardSkills);
    expect(counts.missing).toBeGreaterThan(0);
    expect(filterSkills(report.hardSkills, "missing").every((skill) => !skill.found)).toBe(true);
    expect(filterSkills(report.hardSkills, "found").every((skill) => skill.found)).toBe(true);
    expect(filterSkills(report.hardSkills, "all")).toHaveLength(counts.total);
    expect(defaultSkillFilter(report.hardSkills)).toBe("missing");
  });

  it("links listed hard-skill fixes back to the missing skill", () => {
    const accessibility = report.hardSkills.find((skill) => skill.name === "accessibility" && !skill.found);
    expect(accessibility).toBeTruthy();
    const fixes = listedFixes(report);
    const listedId = findListedFixId(fixes, "hard", "accessibility");
    expect(listedId).toBe("fix-hard-accessibility");
    expect(fixes.some((fix) => fix.id === listedId && fix.text === skillFixText("hard", accessibility!))).toBe(true);
  });

  it("separates ATS parseability from the 6 weighted section scores", () => {
    const { parseability, weighted } = partitionSectionScores(report);
    expect(parseability.label).toBe("ATS parseability");
    expect(parseability.score).toBe(report.parseScore);
    expect(parseability.target).toBe(report.target);
    expect(parseability.passed + parseability.toReview).toBe(report.checks.length);
    expect(weighted).toHaveLength(6);
    expect(weighted.some((section) => section.id === "parse")).toBe(false);
  });
});
