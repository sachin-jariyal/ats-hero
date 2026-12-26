import "./style.css";
import { SAMPLE_JOB, SAMPLE_RESUME } from "./data/samples";
import { parsePastedResume, parseResumeFile } from "./parse/resume";
import { scoreResume } from "./analyze/score";
import type { AtsCheck, ParsedResume, ScanReport, SkillHit } from "./types";
import {
  countByStatus,
  defaultSkillFilter,
  filterSkills,
  findListedFixId,
  listedFixes,
  partitionSectionScores,
  skillDomId,
  skillFixText,
  slugify,
  type SkillFilter,
  type SkillGroup,
} from "./report/helpers";
import { heroMeterState } from "./report/insight";

const app = document.querySelector<HTMLDivElement>("#app")!;

let resume: ParsedResume | null = null;
let resumeSample = false;
let jobSample = false;
let excluded: string[] = [];
let lastReport: ScanReport | null = null;
let selectedTerm: string | null = null;
let skillFilters: Record<SkillGroup, SkillFilter> = {
  hard: "missing",
  soft: "missing",
  keywords: "missing",
};

app.innerHTML = `
  <div class="shell">
    <header class="top">
      <div class="brand">
        <div class="mark-wrap" aria-hidden="true">
          <svg class="hero-cape" viewBox="0 0 168 72" focusable="false">
            <path class="cape-body" d="M20 26c4-14 22-20 40-16 10-8 24-8 34-2 24-8 50-2 68 10-8 4-8 8 0 12-10 4-10 8 0 12-8 6-22 12-40 10-18 8-36 10-52 2-16 4-32-2-40-14-6-8-8-8-10-14z"/>
            <path class="cape-gold" d="M20 26c4-14 22-20 40-16 10-8 24-8 34-2 24-8 50-2 68 10-8 4-8 8 0 12-10 4-10 8 0 12-8 6-22 12-40 10-18 8-36 10-52 2-16 4-32-2-40-14-6-8-8-8-10-14z"/>
            <path class="cape-fold" d="M40 22c32-6 70-2 110 10"/>
            <path class="cape-fold" d="M34 36c38 2 80 6 118 0"/>
            <path class="cape-fold" d="M38 50c34 8 74 8 110-2"/>
          </svg>
          <div class="mark">
            <svg class="hero-bolt" viewBox="0 0 32 32" focusable="false">
              <path class="bolt-body" d="M9.4 2.8h11.6L16.2 13.2h8.8L11.4 29.6l3.6-12.4H7.6z"/>
              <path class="bolt-shine" d="M11.4 4.6h6.4L14.6 12.4h3.4L12.2 23.2l1.8-8.2h-3.8z"/>
            </svg>
          </div>
        </div>
        <div>
          <p class="eyebrow">Browser-only match desk</p>
          <h1>ATS Hero</h1>
          <p>Free resume ATS score checker</p>
        </div>
      </div>
      <p class="privacy">Resume and job text stay in this browser. Nothing is uploaded to a scoring API.</p>
    </header>

    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">Scan flow</p>
        <h2>See the match before an employer’s screener does.</h2>
        <p class="lede">Upload a PDF, DOCX, or text resume, or paste the text. Paste the job description. ATS Hero compares skills, keywords, title, education, experience, and ATS parseability, then lists every fix in full.</p>
        <ol class="steps">
          <li><strong>1</strong><span><b>Add the resume</b><small>File or pasted text</small></span></li>
          <li><strong>2</strong><span><b>Paste the job</b><small>Include the title</small></span></li>
          <li><strong>3</strong><span><b>Read the report</b><small>Charts and every fix</small></span></li>
        </ol>
      </div>
      <aside class="hero-meter" id="hero-meter" aria-live="polite"></aside>
    </section>

    <div class="grid">
      <section class="panel">
        <header>
          <h3><span class="step-num">1</span> Resume</h3>
          <span class="sample-flag" id="resume-sample">ATS Hero sample data</span>
        </header>
        <div class="drop" id="drop">
          <p>Drop a PDF, DOCX, or TXT file here</p>
          <div class="row" style="justify-content:center">
            <button class="btn" type="button" id="pick-file">Upload resume</button>
            <button class="btn secondary" type="button" id="sample-resume">Use sample resume</button>
          </div>
          <input class="file-input" id="file" type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" />
        </div>
        <label class="hint" for="resume-text">Or paste resume text</label>
        <textarea id="resume-text" placeholder="Paste resume text"></textarea>
      </section>

      <section class="panel">
        <header>
          <h3><span class="step-num">2</span> Job description</h3>
          <span class="sample-flag" id="job-sample">ATS Hero sample data</span>
        </header>
        <div class="row row-end">
          <button class="btn secondary" type="button" id="sample-job">Use sample job description</button>
        </div>
        <label class="hint" for="job-text">Paste the job posting</label>
        <textarea id="job-text" placeholder="Paste the full job description, including the title"></textarea>
      </section>
    </div>

    <p class="status" id="status" role="alert"></p>
    <div class="actions">
      <button class="btn copper scan-btn" type="button" id="scan">Scan</button>
      <button class="btn ghost" type="button" id="clear">Clear</button>
    </div>

    <section class="report" id="report"></section>
  </div>
`;

const resumeText = document.querySelector<HTMLTextAreaElement>("#resume-text")!;
const jobText = document.querySelector<HTMLTextAreaElement>("#job-text")!;
const statusEl = document.querySelector<HTMLParagraphElement>("#status")!;
const reportEl = document.querySelector<HTMLElement>("#report")!;
const fileInput = document.querySelector<HTMLInputElement>("#file")!;
const drop = document.querySelector<HTMLDivElement>("#drop")!;
const heroMeter = document.querySelector<HTMLElement>("#hero-meter")!;

renderHeroMeter();

document.querySelector("#pick-file")!.addEventListener("click", () => fileInput.click());
document.querySelector("#sample-resume")!.addEventListener("click", () => {
  resumeText.value = SAMPLE_RESUME;
  resume = parsePastedResume(SAMPLE_RESUME);
  resumeSample = true;
  setSampleFlags();
  setStatus("");
  renderHeroMeter();
});
document.querySelector("#sample-job")!.addEventListener("click", () => {
  jobText.value = SAMPLE_JOB;
  jobSample = true;
  setSampleFlags();
  setStatus("");
  renderHeroMeter();
});
document.querySelector("#clear")!.addEventListener("click", () => {
  resume = null;
  resumeText.value = "";
  jobText.value = "";
  resumeSample = false;
  jobSample = false;
  excluded = [];
  lastReport = null;
  selectedTerm = null;
  reportEl.classList.remove("on");
  reportEl.innerHTML = "";
  fileInput.value = "";
  setSampleFlags();
  setStatus("");
  renderHeroMeter();
});
document.querySelector("#scan")!.addEventListener("click", () => runScan());

resumeText.addEventListener("input", () => {
  resumeSample = false;
  resume = resumeText.value.trim() ? parsePastedResume(resumeText.value) : null;
  setSampleFlags();
  renderHeroMeter();
});
jobText.addEventListener("input", () => {
  jobSample = false;
  setSampleFlags();
  renderHeroMeter();
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) void handleFile(file);
});

["dragenter", "dragover"].forEach((eventName) => {
  drop.addEventListener(eventName, (event) => {
    event.preventDefault();
    drop.classList.add("drag");
  });
});
["dragleave", "drop"].forEach((eventName) => {
  drop.addEventListener(eventName, (event) => {
    event.preventDefault();
    drop.classList.remove("drag");
  });
});
drop.addEventListener("drop", (event) => {
  const file = event.dataTransfer?.files[0];
  if (file) void handleFile(file);
});

reportEl.addEventListener("click", (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>("button, a");
  if (!target || !reportEl.contains(target)) return;

  if (target.dataset.filterGroup && target.dataset.filter) {
    const group = target.dataset.filterGroup as SkillGroup;
    skillFilters[group] = target.dataset.filter as SkillFilter;
    rerenderReport();
    return;
  }

  if (target.dataset.exclude) {
    const name = target.dataset.exclude;
    if (!excluded.includes(name)) excluded.push(name);
    if (selectedTerm === name) selectedTerm = null;
    runScan({ keepView: true });
    return;
  }

  if (target.dataset.restore) {
    excluded = excluded.filter((item) => item !== target.dataset.restore);
    runScan({ keepView: true });
    return;
  }

  if (target.dataset.restoreAll !== undefined) {
    excluded = [];
    runScan({ keepView: true });
    return;
  }

  if (target.dataset.term) {
    selectedTerm = target.dataset.term;
    rerenderReport();
    document.querySelector("#keyword-context")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (target.dataset.jump) {
    event.preventDefault();
    jumpTo(target.dataset.jump);
  }
});

async function handleFile(file: File) {
  setStatus("Reading file…");
  try {
    resume = await parseResumeFile(file);
    resumeText.value = resume.text;
    resumeSample = false;
    setSampleFlags();
    setStatus(`Loaded ${file.name}`);
    renderHeroMeter();
  } catch (error) {
    resume = null;
    setStatus(error instanceof Error ? error.message : "That file could not be read.");
    renderHeroMeter();
  }
}

function runScan(options?: { keepView?: boolean }) {
  const job = jobText.value.trim();
  const pasted = resumeText.value.trim();
  if (!pasted && !resume) {
    setStatus("Add a resume by uploading a file or pasting text.");
    reportEl.classList.remove("on");
    return;
  }
  if (!job) {
    setStatus("Paste a job description to score the match.");
    reportEl.classList.remove("on");
    return;
  }
  if (pasted.length < 40) {
    setStatus("The resume text is too short to score. Paste more of the resume.");
    return;
  }
  if (job.length < 40) {
    setStatus("The job description is too short to score. Paste more of the posting.");
    return;
  }

  const parsed = resume && resume.text === pasted ? resume : parsePastedResume(pasted);
  lastReport = scoreResume(parsed.text, job, parsed.layout, excluded);
  if (!options?.keepView) {
    selectedTerm = null;
    skillFilters = {
      hard: defaultSkillFilter(lastReport.hardSkills),
      soft: defaultSkillFilter(lastReport.softSkills),
      keywords: defaultSkillFilter(lastReport.keywords),
    };
  }
  renderReport(lastReport);
  renderHeroMeter();
  setStatus("");
  if (!options?.keepView) reportEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

function rerenderReport() {
  if (!lastReport) return;
  const y = window.scrollY;
  renderReport(lastReport);
  window.scrollTo(0, y);
}

function renderReport(report: ScanReport) {
  const parsePass = report.checks.filter((check) => check.status === "pass").length;
  const parseWarn = report.checks.filter((check) => check.status === "warn").length;
  const parseFail = report.checks.filter((check) => check.status === "fail").length;
  const hardCounts = countByStatus(report.hardSkills);
  const softCounts = countByStatus(report.softSkills);
  const keywordCounts = countByStatus(report.keywords);
  const fixes = listedFixes(report);
  const attention = parseWarn + parseFail;

  reportEl.classList.add("on");
  reportEl.innerHTML = `
    <div class="report-head" id="overview">
      <p class="eyebrow">Scan report</p>
      <h2>How this resume reads against this job</h2>
      <p>Jump to a section, filter skills, and open the fix for any gap. Every suggestion stays free and fully visible.</p>
    </div>

    <nav class="report-nav" aria-label="Report sections">
      ${navLink("overview", "Overview")}
      ${navLink("hard-skills", `Hard skills · ${hardCounts.missing} missing`)}
      ${navLink("soft-skills", `Soft skills · ${softCounts.missing} missing`)}
      ${navLink("keywords", `Keywords · ${keywordCounts.missing} missing`)}
      ${navLink("role-fit", "Role fit")}
      ${navLink("parseability", `Parseability · ${attention} to review`)}
      ${navLink("fixes", `Fixes · ${fixes.length}`)}
      ${navLink("keyword-context", "Keyword context")}
    </nav>

    <div class="scoreboard">
      <div class="score-card ${report.overall >= report.target ? "is-ready" : "is-short"}">
        <h3>Scan</h3>
        ${gaugeChart(report.overall, report.target)}
        <p>${report.overall >= report.target ? "At or above the 75 target." : "Below the 75 target for this posting."}</p>
      </div>
      <div class="section-card">
        <h3>Section scores</h3>
        ${barChart(report)}
      </div>
    </div>

    ${excludedPanel(report)}

    <details class="block how-block">
      <summary>How this score works</summary>
      <p class="how">The Scan is a weighted blend of hard skills (about half), job title, soft skills, and other keywords. Matching treats aliases, punctuation variants, and simple plurals as the same skill. Education and experience are included only when the job description states them. Parseability is scored on its own. A skill found at least once earns most of its credit; matching the job’s frequency earns the rest. This is a local comparison, not an employer ATS score.</p>
    </details>

    ${skillSection("hard", "hard-skills", "Hard skills", report.hardSkills, fixes, "Bars compare how often each skill appears in the job and on the resume.")}
    ${skillSection("soft", "soft-skills", "Soft skills", report.softSkills, fixes, "Filter the list to missing skills first, then open the matching fix.")}
    ${skillSection("keywords", "keywords", "Keywords", report.keywords, fixes, "These are extra posting terms that are not already counted as skills.")}

    <div class="block" id="role-fit">
      <h3>Job title, education, and experience</h3>
      ${roleItem("Title", report.title.detail, report.title.matched ? "" : report.title.fix, "fix-title")}
      ${roleItem("Education", report.education.detail, report.education.stated && !report.education.matched ? report.education.fix : "", "fix-education")}
      ${roleItem("Experience", report.experience.detail, report.experience.stated && !report.experience.matched ? report.experience.fix : "", "fix-experience")}
    </div>

    <div class="block" id="parseability">
      <h3>ATS parseability · ${report.parseScore}</h3>
      <p class="sub">${report.wordCount} words · ${report.measurableResults} measurable result${report.measurableResults === 1 ? "" : "s"} · source: ${escapeHtml(sourceLabel(report))}</p>
      ${parseChart(report.parseScore, parsePass, parseWarn, parseFail)}
      <div class="checks">
        ${report.checks.map((check) => parseCheck(check)).join("")}
      </div>
    </div>

    <div class="block" id="fixes">
      <h3>Fixes for every gap</h3>
      <p class="sub">These suggestions are free and fully visible. No account is required. Use a gap’s See fix button to land on the matching item.</p>
      <ol class="fixes">${fixes
        .map(
          (fix) => `<li id="${escapeHtml(fix.id)}">
            <span>${escapeHtml(fix.text)}</span>
          </li>`,
        )
        .join("")}</ol>
    </div>

    <div class="block" id="keyword-context">
      <h3>Keyword context</h3>
      <p class="sub">${selectedTerm ? `Highlighting “${escapeHtml(selectedTerm)}” in both texts.` : "Choose Show in texts on a skill or keyword to highlight it here."}</p>
      <div class="context">
        <figure>
          <figcaption>Resume</figcaption>
          <pre>${highlight(report.resumeText, selectedTerm)}</pre>
        </figure>
        <figure>
          <figcaption>Job description</figcaption>
          <pre>${highlight(report.jobText, selectedTerm)}</pre>
        </figure>
      </div>
    </div>
  `;
}

function navLink(id: string, label: string): string {
  return `<a href="#${id}">${escapeHtml(label)}</a>`;
}

function barChart(report: ScanReport): string {
  const { parseability, weighted } = partitionSectionScores(report);
  const targets: Record<string, string> = {
    hard: "hard-skills",
    title: "role-fit",
    soft: "soft-skills",
    keywords: "keywords",
    education: "role-fit",
    experience: "role-fit",
    parse: "parseability",
  };
  const parseClamped = Math.max(0, Math.min(100, parseability.score));
  const targetClamped = Math.max(0, Math.min(100, parseability.target));
  const reviewSummary =
    parseability.toReview > 0
      ? `<span class="pill missing">${parseability.toReview} to review</span>`
      : `<span class="pill found">All checks passed</span>`;
  const spotlightAria = `${parseability.label} ${parseability.score} out of 100. Shown, not weighted. ${parseability.passed} passed, ${parseability.toReview} to review. Jump to Parseability checks.`;

  return `<a class="parse-spotlight" href="#parseability" data-jump="parseability" aria-label="${escapeHtml(spotlightAria)}">
    <div class="parse-spotlight-top">
      <div class="parse-spotlight-title">
        <span class="parse-spotlight-name">${escapeHtml(parseability.label)}</span>
        <span class="parse-spotlight-tag">Shown, not weighted</span>
      </div>
      <div class="parse-spotlight-score">
        <strong>${parseability.score}</strong><span>/ 100</span>
      </div>
    </div>
    <div class="parse-spotlight-track" style="--score:${parseClamped}%; --target:${targetClamped}%;">
      <i class="parse-spotlight-fill"></i>
      <span class="parse-spotlight-target" aria-hidden="true"></span>
    </div>
    <div class="parse-spotlight-meta">
      <div class="parse-spotlight-pills">
        <span class="pill found">${parseability.passed} passed</span>
        ${reviewSummary}
        <span class="parse-spotlight-bench">Target ${parseability.target}</span>
      </div>
      <span class="parse-spotlight-cta">Jump to checks &rarr;</span>
    </div>
  </a>
  <div class="bar-chart" role="img" aria-label="Weighted section scores">
    ${weighted
      .map((section) => {
        const value = section.score == null ? 0 : section.score;
        const shown = section.score == null ? "—" : String(section.score);
        const note = section.included ? "" : "shown, not weighted";
        const href = targets[section.id] ?? "overview";
        return `<a class="bar-row" href="#${href}">
          <span>${escapeHtml(section.label)}${note ? ` · ${escapeHtml(note)}` : ""}</span>
          <strong>${shown}</strong>
          <div class="bar-track"><i style="width:${value}%"></i></div>
        </a>`;
      })
      .join("")}
  </div>`;
}

function excludedPanel(report: ScanReport): string {
  if (!report.excluded.length) return "";
  return `<div class="block excluded-panel" id="excluded">
    <h3>Excluded from this score</h3>
    <p class="sub">These terms are ignored until you restore them. The score above already reflects that choice.</p>
    <div class="excluded-list">
      ${report.excluded
        .map(
          (name) => `<span class="excluded-chip">
            ${escapeHtml(name)}
            <button class="chip-btn" type="button" data-restore="${escapeHtml(name)}">Restore</button>
          </span>`,
        )
        .join("")}
      <button class="chip-btn" type="button" data-restore-all>Restore all</button>
    </div>
  </div>`;
}

function skillSection(
  group: SkillGroup,
  sectionId: string,
  title: string,
  skills: SkillHit[],
  fixes: { id: string; text: string }[],
  intro: string,
): string {
  const counts = countByStatus(skills);
  const filter = skillFilters[group];
  const visible = filterSkills(skills, filter);
  return `<div class="block" id="${sectionId}">
    <div class="block-head">
      <h3>${escapeHtml(title)}</h3>
      <p class="count-line"><span class="pill missing">${counts.missing} missing</span> <span class="pill found">${counts.found} found</span></p>
    </div>
    <p class="sub">${counts.missing} missing of ${counts.total || 0}. ${escapeHtml(intro)}</p>
    ${filterBar(group, counts, filter)}
    ${visible.length ? compareChart(visible, group) : emptyFilter(filter, title)}
    ${visible.length ? skillList(visible, group, fixes) : ""}
  </div>`;
}

function filterBar(
  group: SkillGroup,
  counts: { found: number; missing: number; total: number },
  filter: SkillFilter,
): string {
  const options: { id: SkillFilter; label: string }[] = [
    { id: "missing", label: `Missing ${counts.missing}` },
    { id: "found", label: `Found ${counts.found}` },
    { id: "all", label: `All ${counts.total}` },
  ];
  return `<div class="filter-bar" role="group" aria-label="${escapeHtml(group)} filters">
    ${options
      .map(
        (option) => `<button class="filter-btn${filter === option.id ? " on" : ""}" type="button" data-filter-group="${group}" data-filter="${option.id}" aria-pressed="${filter === option.id}">${option.label}</button>`,
      )
      .join("")}
  </div>`;
}

function emptyFilter(filter: SkillFilter, title: string): string {
  if (filter === "missing") return `<p class="hint">No missing ${title.toLowerCase()} in this scan.</p>`;
  if (filter === "found") return `<p class="hint">No found ${title.toLowerCase()} in this scan.</p>`;
  return `<p class="hint">None extracted for this posting.</p>`;
}

function compareChart(skills: SkillHit[], group: SkillGroup): string {
  const max = Math.max(1, ...skills.map((skill) => Math.max(skill.jdCount, skill.resumeCount)));
  return `<details class="chart-fold" open>
    <summary>Frequency chart · ${skills.length} shown</summary>
    <div class="compare-chart" role="img" aria-label="Job and resume frequency">
      <div class="compare-legend"><span class="job"></span> Job mentions <span class="resume"></span> Resume mentions</div>
      ${skills
        .map((skill) => {
          const jobWidth = Math.round((skill.jdCount / max) * 100);
          const resumeWidth = Math.round((skill.resumeCount / max) * 100);
          return `<a class="compare-row${skill.found ? "" : " is-missing"}" href="#${skillDomId(group, skill.name)}">
            <div class="compare-head">
              <span>${escapeHtml(skill.name)}</span>
              <span class="pill ${skill.found ? "found" : "missing"}">${skill.found ? "found" : "missing"}</span>
            </div>
            <div class="compare-bars">
              <div class="compare-line"><em>Job ${skill.jdCount}</em><i class="job" style="width:${jobWidth}%"></i></div>
              <div class="compare-line"><em>Resume ${skill.resumeCount}</em><i class="resume ${skill.found ? "" : "missing"}" style="width:${Math.max(resumeWidth, skill.found ? 0 : 4)}%"></i></div>
            </div>
          </a>`;
        })
        .join("")}
    </div>
  </details>`;
}

function skillList(skills: SkillHit[], group: SkillGroup, fixes: { id: string; text: string }[]): string {
  return `<ul class="skill-list">
    ${skills
      .map((skill) => {
        const listedId = skill.found ? null : findListedFixId(fixes, group, skill.name);
        const selected = selectedTerm === skill.name;
        return `<li class="skill-item${selected ? " is-selected" : ""}" id="${skillDomId(group, skill.name)}">
          <div class="skill-top">
            <strong>${escapeHtml(skill.name)}</strong>
            <span class="pill ${skill.found ? "found" : "missing"}">${skill.found ? "Found on resume" : "Missing from resume"}</span>
          </div>
          <p class="freq">Job mentions ${skill.jdCount} · Resume mentions ${skill.resumeCount}</p>
          ${skill.found ? "" : `<p class="fix skill-fix">${escapeHtml(skillFixText(group, skill))}</p>`}
          <div class="skill-actions">
            <button class="chip-btn" type="button" data-term="${escapeHtml(skill.name)}">Show in texts</button>
            ${
              skill.found
                ? ""
                : `<button class="chip-btn copper" type="button" data-jump="${listedId ?? skillDomId(group, skill.name)}">See fix</button>`
            }
            <button class="chip-btn exclude" type="button" data-exclude="${escapeHtml(skill.name)}">Exclude from score</button>
          </div>
        </li>`;
      })
      .join("")}
  </ul>`;
}

function roleItem(label: string, detail: string, fix: string, fixId: string): string {
  return `<article class="check">
    <strong>${escapeHtml(label)}</strong>
    <p>${escapeHtml(detail)}</p>
    ${
      fix
        ? `<p class="fix">${escapeHtml(fix)}</p>
           <div class="skill-actions"><button class="chip-btn copper" type="button" data-jump="${fixId}">See fix</button></div>`
        : ""
    }
  </article>`;
}

function parseCheck(check: AtsCheck): string {
  const needsFix = check.status !== "pass";
  return `<article class="check">
    <strong>${escapeHtml(check.title)} <span class="pill ${check.status === "pass" ? "found" : "missing"}">${check.status}</span></strong>
    <p>${escapeHtml(check.finding)}</p>
    <p class="fix">${escapeHtml(check.fix)}</p>
    ${needsFix ? `<div class="skill-actions"><button class="chip-btn copper" type="button" data-jump="fix-check-${slugify(check.id)}">See fix</button></div>` : ""}
  </article>`;
}

function renderHeroMeter() {
  const state = heroMeterState(lastReport, Boolean(resumeText.value.trim()), Boolean(jobText.value.trim()));
  const filled = state.kind === "scored" ? Math.max(0, Math.min(100, state.score)) / 100 : 0;
  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  heroMeter.dataset.state = state.kind;
  heroMeter.innerHTML = `
    <div class="hero-ring" role="img" aria-label="${
      state.kind === "scored" ? `Scan ${state.value} out of 100` : state.kicker
    }">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <circle class="hero-ring-track" cx="110" cy="110" r="${radius}"></circle>
        <circle class="hero-ring-fill" cx="110" cy="110" r="${radius}"
          stroke-dasharray="${circumference.toFixed(2)}"
          stroke-dashoffset="${(circumference * (1 - filled)).toFixed(2)}"></circle>
      </svg>
      <div class="hero-ring-copy">
        <p class="hero-ring-kicker">${escapeHtml(state.kicker)}</p>
        <strong>${escapeHtml(state.value)}</strong>
        <small>${escapeHtml(state.note)}</small>
      </div>
    </div>
    ${
      state.kind === "scored"
        ? `<div class="hero-insights" aria-label="Resume insights">
            ${state.insights
              .map(
                (insight) => `<button class="hero-insight" type="button" data-jump="${escapeHtml(insight.jump)}" aria-label="${escapeHtml(`${insight.label}: ${insight.detail}. Jump to that report section.`)}">
                  <span>${escapeHtml(insight.label)}</span>
                  <b>${escapeHtml(insight.detail)}</b>
                </button>`,
              )
              .join("")}
          </div>`
        : `<p class="hero-meter-hint">${escapeHtml(state.hint)}</p>`
    }
  `;
}

heroMeter.addEventListener("click", (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>("[data-jump]");
  if (!target || !heroMeter.contains(target) || !target.dataset.jump) return;
  jumpToReport(target.dataset.jump);
});
heroMeter.addEventListener("mouseover", (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>("[data-jump]");
  if (!target || !heroMeter.contains(target) || !target.dataset.jump) return;
  if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
  jumpToReport(target.dataset.jump);
});

function jumpToReport(id: string) {
  if (!reportEl.classList.contains("on")) return;
  jumpTo(id);
}

function jumpTo(id: string) {
  const node = document.getElementById(id);
  if (!node) {
    document.getElementById("fixes")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  reportEl.querySelectorAll(".is-target").forEach((item) => item.classList.remove("is-target"));
  node.classList.add("is-target");
  const alignStart = node.classList.contains("block") || node.id === "overview";
  node.scrollIntoView({ behavior: "smooth", block: alignStart ? "start" : "center" });
}

function gaugeChart(score: number, target: number): string {
  const radius = 54;
  const circumference = Math.PI * radius;
  const filled = Math.max(0, Math.min(100, score)) / 100;
  const angle = Math.PI * (1 - target / 100);
  const tickX = 70 + Math.cos(angle) * 54;
  const tickY = 78 - Math.sin(angle) * 54;
  return `<svg class="gauge" viewBox="0 0 140 96" role="img" aria-label="Scan ${score} out of 100">
    <path d="M16 78 A54 54 0 0 1 124 78" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="14" stroke-linecap="round"></path>
    <path d="M16 78 A54 54 0 0 1 124 78" fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round"
      stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - filled)}"></path>
    <line class="gauge-tick" x1="${tickX.toFixed(1)}" y1="${tickY.toFixed(1)}" x2="${(70 + Math.cos(angle) * 68).toFixed(1)}" y2="${(78 - Math.sin(angle) * 68).toFixed(1)}"></line>
    <text x="70" y="66" text-anchor="middle" class="gauge-score">${score}</text>
    <text x="70" y="88" text-anchor="middle" class="gauge-label">target ${target}</text>
  </svg>`;
}

function parseChart(score: number, pass: number, warn: number, fail: number): string {
  const total = Math.max(1, pass + warn + fail);
  return `<div class="parse-chart" role="img" aria-label="ATS parseability ${score}">
    <div>
      <p class="parse-kicker">Parse score</p>
      <div class="parse-score">${score}</div>
    </div>
    <div class="parse-meta">
      <div class="parse-stack">
        <i class="pass" style="width:${(pass / total) * 100}%"></i>
        <i class="warn" style="width:${(warn / total) * 100}%"></i>
        <i class="fail" style="width:${(fail / total) * 100}%"></i>
      </div>
      <p class="parse-legend"><span class="pass">Pass ${pass}</span><span class="warn">Warn ${warn}</span><span class="fail">Fail ${fail}</span></p>
    </div>
  </div>`;
}

function highlight(text: string, term: string | null): string {
  const safe = escapeHtml(text);
  if (!term) return safe;
  const pattern = new RegExp(escapeRegExp(escapeHtml(term)), "ig");
  return safe.replace(pattern, (match) => `<mark>${match}</mark>`);
}

function sourceLabel(report: ScanReport): string {
  if (report.layout.fileName) return report.layout.fileName;
  if (report.layout.fileKind === "paste") return "pasted text";
  return report.layout.fileKind;
}

function setSampleFlags() {
  document.querySelector("#resume-sample")!.classList.toggle("on", resumeSample);
  document.querySelector("#job-sample")!.classList.toggle("on", jobSample);
}

function setStatus(message: string) {
  statusEl.textContent = message;
  if (message) statusEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
