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

## Scoring

The overall match score weights hard skills most heavily, then job title, soft skills, and other keywords. Matching treats aliases, punctuation variants, and simple plurals as the same skill. Education and experience are included only when the job description states them. ATS parseability is reported as its own score. Results are shown as charts, and every gap includes a visible fix. There is no signup or paywall.
