import { HARD_SKILLS } from "../data/hard-skills";
import { SOFT_SKILLS } from "../data/soft-skills";
import { STOPWORDS } from "../data/stopwords";
import type { SkillHit } from "../types";
import { countSkill, foldText, linesOf, stemToken } from "../parse/text";

const HARD_INDEX = dedupeSkills(HARD_SKILLS);
const SOFT_INDEX = dedupeSkills(SOFT_SKILLS);

function dedupeSkills(list: { name: string; aliases: string[] }[]) {
  const map = new Map<string, { name: string; aliases: string[] }>();
  for (const skill of list) {
    if (!map.has(skill.name)) map.set(skill.name, skill);
  }
  return [...map.values()];
}

export function extractHardSkills(jobText: string, resumeText: string, excluded: Set<string>): SkillHit[] {
  return collectSkills(HARD_INDEX, jobText, resumeText, excluded);
}

export function extractSoftSkills(jobText: string, resumeText: string, excluded: Set<string>): SkillHit[] {
  return collectSkills(SOFT_INDEX, jobText, resumeText, excluded);
}

function collectSkills(
  dictionary: { name: string; aliases: string[] }[],
  jobText: string,
  resumeText: string,
  excluded: Set<string>,
): SkillHit[] {
  const hits: SkillHit[] = [];
  for (const skill of dictionary) {
    const jdCount = countSkill(jobText, skill.name, skill.aliases);
    if (jdCount === 0) continue;
    if (excluded.has(skill.name.toLowerCase())) continue;
    const resumeCount = countSkill(resumeText, skill.name, skill.aliases);
    hits.push({
      name: skill.name,
      aliases: skill.aliases,
      jdCount,
      resumeCount,
      found: resumeCount > 0,
    });
  }
  return hits.sort((a, b) => b.jdCount - a.jdCount || a.name.localeCompare(b.name));
}

export function extractKeywords(
  jobText: string,
  resumeText: string,
  hard: SkillHit[],
  soft: SkillHit[],
  excluded: Set<string>,
): SkillHit[] {
  const blocked = new Set(
    [...hard, ...soft].flatMap((skill) => [skill.name, ...skill.aliases]).map((term) => term.toLowerCase()),
  );
  const counts = new Map<string, number>();
  const blockedFolded = new Set([...blocked].map((term) => foldText(term)));
  const tokens = foldText(jobText).split(" ").filter(Boolean);

  for (const raw of tokens) {
    const token = stemToken(raw);
    if (STOPWORDS.has(raw) || STOPWORDS.has(token) || blocked.has(raw) || blockedFolded.has(token) || excluded.has(token)) continue;
    if (token.length < 4) continue;
    counts.set(token, (counts.get(token) || 0) + 1);
  }

  const phrases = extractTitleCasePhrases(jobText);
  for (const phrase of phrases) {
    const key = foldText(phrase);
    if (!key || STOPWORDS.has(key) || blocked.has(key) || blockedFolded.has(key) || excluded.has(key)) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  return [...counts.entries()]
    .filter(([, count]) => count >= 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18)
    .map(([name, jdCount]) => {
      const resumeCount = countSkill(resumeText, name, []);
      return { name, aliases: [], jdCount, resumeCount, found: resumeCount > 0 };
    });
}

function extractTitleCasePhrases(text: string): string[] {
  const phrases: string[] = [];
  for (const line of linesOf(text)) {
    const matches = line.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}\b/g);
    if (matches) phrases.push(...matches);
  }
  return phrases;
}

export function extractJobTitle(jobText: string): string | null {
  const lines = linesOf(jobText);
  const labeled = jobText.match(/(?:job title|position|role|title)\s*[:\-]\s*(.+)/i);
  if (labeled) return cleanTitle(labeled[1]);

  const hiring = jobText.match(
    /(?:hiring|seeking|looking for)\s+(?:an?\s+)?([A-Z][A-Za-z0-9+/#&.,' -]{3,60}?)(?:\s+to|\s+who|[.\n]|$)/,
  );
  if (hiring) return cleanTitle(hiring[1]);

  if (lines[0] && lines[0].length <= 70 && !/requirement|responsib|about |we are/i.test(lines[0])) {
    return cleanTitle(lines[0]);
  }
  return lines[0] ? cleanTitle(lines[0].slice(0, 70)) : null;
}

function cleanTitle(value: string): string {
  return value.replace(/\s+/g, " ").replace(/[.:]+$/, "").trim();
}

const DEGREE_LEVELS = [
  { id: "doctorate", label: "Doctorate", pattern: /\b(?:ph\.?\s*d\.?|doctorate|doctoral|dphil)\b/i },
  { id: "master", label: "Master's", pattern: /\b(?:master'?s(?: degree)?|mba|m\.s\.?|m\.a\.?|msc|meng|master of)\b/i },
  { id: "bachelor", label: "Bachelor's", pattern: /\b(?:bachelor'?s|b\.s\.?|b\.a\.?|bsc|undergraduate degree)\b/i },
  { id: "associate", label: "Associate", pattern: /\b(?:associate'?s degree|associate degree|a\.s\.?|a\.a\.?)\b/i },
];

export function detectEducation(jobText: string, resumeText: string) {
  const required = DEGREE_LEVELS.find((level) => level.pattern.test(jobText)) || null;
  const resumeLevel = DEGREE_LEVELS.find((level) => level.pattern.test(resumeText)) || null;
  if (!required) {
    return {
      stated: false,
      requiredLevel: null,
      resumeLevel: resumeLevel?.label || null,
      matched: true,
      score: 100,
      detail: "The job description does not state a degree requirement.",
      fix: "",
    };
  }
  const requiredRank = DEGREE_LEVELS.findIndex((level) => level.id === required.id);
  const resumeRank = resumeLevel ? DEGREE_LEVELS.findIndex((level) => level.id === resumeLevel.id) : 99;
  const matched = resumeRank <= requiredRank;
  return {
    stated: true,
    requiredLevel: required.label,
    resumeLevel: resumeLevel?.label || null,
    matched,
    score: matched ? 100 : resumeLevel ? 45 : 0,
    detail: matched
      ? `The job asks for a ${required.label} degree, and the resume shows ${resumeLevel?.label || "a matching credential"}.`
      : `The job asks for a ${required.label} degree. The resume ${resumeLevel ? `shows ${resumeLevel.label}` : "does not show a matching degree"}.`,
    fix: matched
      ? "Keep the degree, school, and year in a standard Education section."
      : `Add an Education section that lists your ${required.label} degree, or the closest credential you hold, using the same wording as the job post.`,
  };
}

export function detectExperience(jobText: string, resumeText: string) {
  const yearsMatch = jobText.match(/(\d+)\s*\+?\s*(?:-|–|to)?\s*(\d+)?\s*\+?\s*years?/i);
  const requiredYears = yearsMatch ? Number(yearsMatch[1]) : null;
  const seniorityMatch = jobText.match(/\b(intern|junior|mid-level|mid level|senior|staff|principal|lead|manager|director)\b/i);
  const seniority = seniorityMatch ? seniorityMatch[1] : null;
  const resumeYears = estimateYears(resumeText);
  const resumeHasSeniority = seniority ? new RegExp(`\\b${seniority}\\b`, "i").test(resumeText) : true;

  if (!requiredYears && !seniority) {
    return {
      stated: false,
      requiredYears: null,
      resumeYears,
      seniority: null,
      matched: true,
      score: 100,
      detail: "The job description does not state years of experience or a seniority level.",
      fix: "",
    };
  }

  let score = 100;
  const notes: string[] = [];
  if (requiredYears) {
    if (resumeYears == null) {
      score -= 45;
      notes.push(`The job asks for ${requiredYears}+ years. The resume does not show dated experience that can be totaled.`);
    } else if (resumeYears + 0.25 >= requiredYears) {
      notes.push(`The job asks for ${requiredYears}+ years. Dated roles on the resume add up to about ${resumeYears} years.`);
    } else {
      score -= Math.min(60, (requiredYears - resumeYears) * 15);
      notes.push(`The job asks for ${requiredYears}+ years. Dated roles on the resume add up to about ${resumeYears} years.`);
    }
  }
  if (seniority && !resumeHasSeniority) {
    score -= 20;
    notes.push(`The job uses the seniority term “${seniority}”, which does not appear on the resume.`);
  } else if (seniority) {
    notes.push(`The seniority term “${seniority}” appears on the resume.`);
  }

  score = Math.max(0, Math.round(score));
  const matched = score >= 75;
  return {
    stated: true,
    requiredYears,
    resumeYears,
    seniority,
    matched,
    score,
    detail: notes.join(" "),
    fix: matched
      ? "Keep month-year dates on each role so experience length is easy to parse."
      : "Add month and year dates to each role, and put the target seniority in your headline if it matches your background. Do not invent years you do not have; show adjacent experience clearly.",
  };
}

function estimateYears(resumeText: string): number | null {
  const range =
    /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\s*[–-]\s*(?:present|current|now|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})|\b(20\d{2}|19\d{2})\s*[–-]\s*(present|current|20\d{2}|19\d{2})\b/gi;
  const matches = [...resumeText.matchAll(range)];
  if (!matches.length) {
    const yearHits = resumeText.match(/\b(20\d{2}|19\d{2})\b/g);
    if (!yearHits || yearHits.length < 2) return null;
    const years = yearHits.map(Number);
    return Math.max(0, Math.max(...years) - Math.min(...years));
  }

  let months = 0;
  for (const match of matches) {
    const chunk = match[0];
    const years = chunk.match(/\b(20\d{2}|19\d{2})\b/g)?.map(Number) || [];
    if (!years.length) continue;
    const start = Math.min(...years);
    const end = /present|current|now/i.test(chunk) ? new Date().getFullYear() : Math.max(...years);
    months += Math.max(0, (end - start) * 12);
  }
  return Math.round((months / 12) * 10) / 10;
}

export function matchTitle(jobTitle: string | null, resumeText: string) {
  const headline = linesOf(resumeText).slice(0, 6).join(" ");
  if (!jobTitle) {
    return {
      jobTitle: null,
      resumeHeadline: headline.slice(0, 80),
      matched: false,
      score: 40,
      detail: "A job title could not be read from the posting. Paste the title on the first line of the job description.",
      fix: "Paste the job title as the first line of the job description, then scan again.",
    };
  }
  const titleNorm = foldText(jobTitle);
  const resumeNorm = foldText(resumeText);
  const exact = resumeNorm.includes(titleNorm);
  const words = titleNorm.split(" ").filter((word) => word.length > 2 && !STOPWORDS.has(word));
  const hitWords = words.filter((word) => resumeNorm.split(" ").map(stemToken).includes(stemToken(word)));
  const coverage = words.length ? hitWords.length / words.length : 0;
  const score = exact ? 100 : Math.round(coverage * 80);
  const matched = score >= 70;
  return {
    jobTitle,
    resumeHeadline: headline.slice(0, 90),
    matched,
    score,
    detail: exact
      ? `The resume includes the job title “${jobTitle}”.`
      : `The resume does not include the exact title “${jobTitle}”. ${hitWords.length} of ${words.length} title words appear.`,
    fix: exact
      ? "Keep the target title in the headline under your name."
      : `Add “${jobTitle}” to the headline under your name, and use that title in your summary if it honestly matches your experience.`,
  };
}
