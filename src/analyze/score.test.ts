import { describe, expect, it } from "vitest";
import { SAMPLE_JOB, SAMPLE_RESUME } from "../data/samples";
import { emptyLayout } from "../parse/layout";
import { countSkill } from "../parse/text";
import { scoreResume } from "./score";

describe("scoreResume", () => {
  it("scores the sample pair and surfaces missing hard skills", () => {
    const layout = emptyLayout("paste", null);
    const report = scoreResume(SAMPLE_RESUME, SAMPLE_JOB, layout);
    expect(report.overall).toBeGreaterThan(20);
    expect(report.overall).toBeLessThan(90);
    expect(report.hardSkills.some((skill) => skill.name === "typescript" && !skill.found)).toBe(true);
    expect(report.hardSkills.some((skill) => skill.name === "react" && skill.found)).toBe(true);
    expect(report.title.jobTitle?.toLowerCase()).toContain("senior frontend engineer");
    expect(report.education.stated).toBe(true);
    expect(report.education.matched).toBe(true);
    expect(report.experience.stated).toBe(true);
    expect(report.fixes.length).toBeGreaterThan(3);
    expect(report.checks.length).toBeGreaterThan(5);
  });

  it("matches skill aliases, punctuation variants, and plurals", () => {
    expect(countSkill("Built React.js screens and NodeJS services.", "react", ["react.js", "reactjs"])).toBeGreaterThan(0);
    expect(countSkill("Shipped CI CD pipelines.", "ci/cd", ["cicd", "ci cd"])).toBeGreaterThan(0);
    expect(countSkill("Owned two design-system libraries.", "design systems", ["design system"])).toBeGreaterThan(0);
    expect(countSkill("Wrote dashboards for finance.", "dashboard", [])).toBeGreaterThan(0);
    expect(countSkill("Used GraphQL APIs daily.", "graphql", [])).toBeGreaterThan(0);
  });

  it("raises the score when missing skills are excluded", () => {
    const layout = emptyLayout("paste", null);
    const base = scoreResume(SAMPLE_RESUME, SAMPLE_JOB, layout);
    const excluded = scoreResume(SAMPLE_RESUME, SAMPLE_JOB, layout, ["typescript", "graphql", "playwright"]);
    expect(excluded.overall).toBeGreaterThanOrEqual(base.overall);
  });
});
