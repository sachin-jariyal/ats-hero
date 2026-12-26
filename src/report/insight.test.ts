import { describe, expect, it } from "vitest";
import { SAMPLE_JOB, SAMPLE_RESUME } from "../data/samples";
import { emptyLayout } from "../parse/layout";
import { scoreResume } from "../analyze/score";
import { heroInsights, heroMeterState, weakestSection } from "./insight";

describe("hero score insights", () => {
  const report = scoreResume(SAMPLE_RESUME, SAMPLE_JOB, emptyLayout("paste", null));

  it("shows an empty or ready state before a scan", () => {
    expect(heroMeterState(null, false, false).kind).toBe("empty");
    expect(heroMeterState(null, true, false).kind).toBe("ready");
    const ready = heroMeterState(null, true, true);
    expect(ready.value).toBe("Ready");
    expect(ready.note).toBe("Press Scan");
  });

  it("puts the generated Scan in the scored state", () => {
    const state = heroMeterState(report, true, true);
    expect(state.kind).toBe("scored");
    if (state.kind !== "scored") return;
    expect(state.kicker).toBe("Scan");
    expect(state.value).toBe(String(report.overall));
    expect(state.score).toBe(report.overall);
  });

  it("builds insights that jump to hard skills, parseability, and the weakest section", () => {
    const insights = heroInsights(report);
    expect(insights.map((item) => item.jump)).toEqual(["hard-skills", "parseability", "soft-skills"]);
    expect(weakestSection(report)?.id).toBe("soft");
    expect(insights[0]?.detail).toMatch(/found/);
    expect(insights[0]?.detail).toMatch(/missing/);
    expect(insights[2]?.detail).toContain("Soft skills");
  });
});
