import "./style.css";
import { SAMPLE_JOB, SAMPLE_RESUME } from "./data/samples";
import { parsePastedResume, parseResumeFile } from "./parse/resume";
import { scoreResume } from "./analyze/score";
import type { ParsedResume, ScanReport, SkillHit } from "./types";

const app = document.querySelector<HTMLDivElement>("#app")!;

let resume: ParsedResume | null = null;
let resumeSample = false;
let jobSample = false;
let excluded: string[] = [];
let lastReport: ScanReport | null = null;
let selectedTerm: string | null = null;

app.innerHTML = `
  <div class="shell">
    <header class="top">
      <div class="brand">
        <div class="mark">A</div>
        <div>
          <h1>ATS Hero</h1>
          <p>Free resume ATS score checker</p>
        </div>
      </div>
      <p class="privacy">Resume and job text stay in this browser. Nothing is uploaded to a scoring API.</p>
    </header>

    <section class="hero">
      <h2>See how this resume matches this job.</h2>
      <p class="lede">Upload a PDF, DOCX, or text resume, or paste the text. Paste the job description. ATS Hero compares skills, keywords, title, education, experience, and ATS parseability, then lists every fix in full.</p>
    </section>

    <div class="grid">
      <section class="panel">
        <header>
          <h3>Resume</h3>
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
          <h3>Job description</h3>
          <span class="sample-flag" id="job-sample">ATS Hero sample data</span>
        </header>
        <div class="row">
          <button class="btn secondary" type="button" id="sample-job">Use sample job description</button>
        </div>
        <label class="hint" for="job-text">Paste the job posting</label>
        <textarea id="job-text" placeholder="Paste the full job description, including the title"></textarea>
      </section>
    </div>

    <p class="status" id="status" role="alert"></p>
    <div class="actions">
      <button class="btn copper" type="button" id="scan">Score this match</button>
      <button class="btn secondary" type="button" id="sample-both">Try both samples</button>
      <button class="btn secondary" type="button" id="clear">Clear</button>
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

document.querySelector("#pick-file")!.addEventListener("click", () => fileInput.click());
document.querySelector("#sample-resume")!.addEventListener("click", () => {
  resumeText.value = SAMPLE_RESUME;
  resume = parsePastedResume(SAMPLE_RESUME);
  resumeSample = true;
  setSampleFlags();
  setStatus("");
});
document.querySelector("#sample-job")!.addEventListener("click", () => {
  jobText.value = SAMPLE_JOB;
  jobSample = true;
  setSampleFlags();
  setStatus("");
});
document.querySelector("#sample-both")!.addEventListener("click", () => {
  resumeText.value = SAMPLE_RESUME;
  jobText.value = SAMPLE_JOB;
  resume = parsePastedResume(SAMPLE_RESUME);
  resumeSample = true;
  jobSample = true;
  excluded = [];
  setSampleFlags();
  runScan();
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
});
document.querySelector("#scan")!.addEventListener("click", () => runScan());

resumeText.addEventListener("input", () => {
  resumeSample = false;
  resume = resumeText.value.trim() ? parsePastedResume(resumeText.value) : null;
  setSampleFlags();
});
jobText.addEventListener("input", () => {
  jobSample = false;
  setSampleFlags();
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

async function handleFile(file: File) {
  setStatus("Reading file…");
  try {
    resume = await parseResumeFile(file);
    resumeText.value = resume.text;
    resumeSample = false;
    setSampleFlags();
    setStatus(`Loaded ${file.name}`);
  } catch (error) {
    resume = null;
    setStatus(error instanceof Error ? error.message : "That file could not be read.");
  }
}

function runScan() {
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
  selectedTerm = null;
  renderReport(lastReport);
  setStatus("");
}

function renderReport(report: ScanReport) {
  const missingHard = report.hardSkills.filter((skill) => !skill.found);
  reportEl.classList.add("on");
  reportEl.innerHTML = `
    <div class="scoreboard">
      <div class="score-card">
        <div class="score-ring" style="--p:${report.overall}"><span>${report.overall}</span></div>
        <p>${report.overall >= report.target ? "At or above the 75 target." : "Below the 75 target for this posting."}</p>
      </div>
      <div class="section-card">
        <h3>Section scores</h3>
        <div class="sections">
          ${report.sections
            .map((section) => {
              const value = section.score == null ? "—" : String(section.score);
              const width = section.score == null ? 0 : section.score;
              return `<div>
                <strong>${escapeHtml(section.label)}</strong>
                <span> ${value}${section.included ? "" : " · shown, not weighted"}</span>
                <div class="meter"><i style="width:${width}%"></i></div>
                <p class="hint">${escapeHtml(section.summary)}</p>
              </div>`;
            })
            .join("")}
        </div>
      </div>
    </div>

    <div class="block">
      <h3>How this score works</h3>
      <p class="how">The overall match score is a weighted blend of hard skills (about half), job title, soft skills, and other keywords. Education and experience are included only when the job description states them. Parseability is scored on its own. A skill found at least once earns most of its credit; matching the job’s frequency earns the rest. This is a local comparison, not an employer ATS score.</p>
    </div>

    <div class="block">
      <h3>Hard skills</h3>
      <p class="sub">${missingHard.length} missing. Frequency is job description vs resume.</p>
      ${skillTable(report.hardSkills)}
    </div>
    <div class="block">
      <h3>Soft skills</h3>
      ${skillTable(report.softSkills)}
    </div>
    <div class="block">
      <h3>Keywords</h3>
      ${skillTable(report.keywords)}
    </div>

    <div class="block">
      <h3>Job title, education, and experience</h3>
      <p><strong>Title:</strong> ${escapeHtml(report.title.detail)}</p>
      <p class="check"><span class="fix">${escapeHtml(report.title.fix)}</span></p>
      <p><strong>Education:</strong> ${escapeHtml(report.education.detail)}</p>
      ${report.education.fix ? `<p class="fix">${escapeHtml(report.education.fix)}</p>` : ""}
      <p><strong>Experience:</strong> ${escapeHtml(report.experience.detail)}</p>
      ${report.experience.fix ? `<p class="fix">${escapeHtml(report.experience.fix)}</p>` : ""}
    </div>

    <div class="block">
      <h3>ATS parseability · ${report.parseScore}</h3>
      <p class="sub">${report.wordCount} words · ${report.measurableResults} measurable result${report.measurableResults === 1 ? "" : "s"} · source: ${escapeHtml(sourceLabel(report))}</p>
      <div class="checks">
        ${report.checks
          .map(
            (check) => `<article class="check">
              <strong>${escapeHtml(check.title)} <span class="pill ${check.status === "pass" ? "found" : "missing"}">${check.status}</span></strong>
              <p>${escapeHtml(check.finding)}</p>
              <p class="fix">${escapeHtml(check.fix)}</p>
            </article>`,
          )
          .join("")}
      </div>
    </div>

    <div class="block">
      <h3>Fixes for every gap</h3>
      <p class="sub">These suggestions are free and fully visible. No account is required.</p>
      <ol class="fixes">${report.fixes.map((fix) => `<li>${escapeHtml(fix)}</li>`).join("")}</ol>
    </div>

    <div class="block">
      <h3>Keyword context</h3>
      <p class="sub">${selectedTerm ? `Showing “${escapeHtml(selectedTerm)}”` : "Choose a skill or keyword to highlight it in both texts."}</p>
      <div class="context">
        <pre>${highlight(report.resumeText, selectedTerm)}</pre>
        <pre>${highlight(report.jobText, selectedTerm)}</pre>
      </div>
    </div>
  `;

  reportEl.querySelectorAll<HTMLButtonElement>("[data-exclude]").forEach((button) => {
    button.addEventListener("click", () => {
      const name = button.dataset.exclude!;
      if (!excluded.includes(name)) excluded.push(name);
      runScan();
    });
  });
  reportEl.querySelectorAll<HTMLButtonElement>("[data-term]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedTerm = button.dataset.term || null;
      if (lastReport) renderReport(lastReport);
    });
  });
}

function skillTable(skills: SkillHit[]): string {
  if (!skills.length) return `<p class="hint">None extracted for this posting.</p>`;
  return `<ul class="skill-list">
    ${skills
      .map(
        (skill) => `<li>
          <button class="linkish" type="button" data-term="${escapeHtml(skill.name)}">${escapeHtml(skill.name)}</button>
          <span class="pill ${skill.found ? "found" : "missing"}">${skill.found ? "found" : "missing"}</span>
          <span class="freq">Job ${skill.jdCount} · Resume ${skill.resumeCount}</span>
          <button class="linkish" type="button" data-exclude="${escapeHtml(skill.name)}">Exclude</button>
        </li>`,
      )
      .join("")}
  </ul>`;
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
