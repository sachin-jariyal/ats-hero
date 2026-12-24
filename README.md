# ATS Hero

Free resume ATS score checker. Upload a PDF, DOCX, or text resume, or paste the text, then paste a job description. Scoring runs entirely in the browser.

## Scripts

```bash
npm install
npm run dev
npm test
npm run build
```

The dev server listens on http://127.0.0.1:5173.

## GitHub Pages

The published site is the project Pages URL https://sachin-jariyal.github.io/ats-hero/. A production build for that URL uses the `/ats-hero/` asset base. The Pages workflow sets `GITHUB_PAGES=true` so scripts, styles, the favicon, and the PDF worker load under that path. Local `npm run dev` and `npm run build` keep the `/` base.

## Scoring

The overall match score weights hard skills most heavily, then job title, soft skills, and other keywords. Matching treats aliases, punctuation variants, and simple plurals as the same skill. Education and experience are included only when the job description states them. ATS parseability is reported as its own score. Results are shown as charts, and every gap includes a visible fix. There is no signup or paywall.
