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

The published site is the project Pages URL https://sachin-jariyal.github.io/ats-hero/. GitHub Pages currently publishes the `main` branch root, so that root contains the production build: `index.html`, `assets/`, `favicon.svg`, and `samples/`. Those files use the `/ats-hero/` asset base. The Vite source entry is `app.html`. Local `npm run dev` still serves the source app at `/`.

After changing the app, rebuild the Pages files and commit them:

```bash
GITHUB_PAGES=true npm run build
cp dist/index.html index.html
rm -rf assets samples
cp -a dist/assets assets
cp -a dist/samples samples
cp dist/favicon.svg favicon.svg
```

## Scoring

The overall match score weights hard skills most heavily, then job title, soft skills, and other keywords. Matching treats aliases, punctuation variants, and simple plurals as the same skill. Education and experience are included only when the job description states them. ATS parseability is reported as its own score. Results are shown as charts, and every gap includes a visible fix. There is no signup or paywall.
