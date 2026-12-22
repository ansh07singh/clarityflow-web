# ClarityFlow

**Clarity before code. Alignment before delivery.**

A frontend-only, evidence-first React + Vite + Tailwind CSS application that converts vague, unstructured client project requests into verified, editable project briefs — without ever inventing missing details.

## Core Principles

- **Zero Assumptions:** Never invents page counts, features, budgets, deadlines, or owners.
- **Evidence-First:** Every **Confirmed** or **Unclear** finding carries an exact verbatim quote matched against the original pasted text and checked by the Quote Verification Guardrail.
- **Explicit Gaps:** Missing mandatory brief decisions stay visibly marked **`To be confirmed`**.
- **Session-Only Privacy:** Runs 100% locally in React state with no backend, database, or external API calls.

## Tech Stack

- **React 18** + **Vite 6**
- **Tailwind CSS 3.4**
- **Lucide React** icons
- **Deterministic rule-based analyzer** (`src/utils/analyzer.js`) with an isolated `analyzeWithOptionalGemini` adapter hook for future optional server-side LLM integration.

## Project Structure

```text
clarityflow-web/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── data/
    │   └── samples.js
    ├── utils/
    │   ├── analyzer.js      # Deterministic NLP/regex engine + quote guardrail
    │   └── formatters.js    # Markdown brief, WhatsApp questions, highlight segmentation
    └── components/
        ├── BriefView.jsx
        ├── Header.jsx
        ├── HowItWorksModal.jsx
        ├── PasteView.jsx
        ├── QuestionsView.jsx
        ├── ReviewView.jsx
        ├── StepIndicator.jsx
        └── Toast.jsx
```

## Getting Started

> Requires **Node.js 18+** (with `npm`).

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## 5 Built-In Sample Requests

1. **Vague Website:** `"Build a modern website quickly."`
2. **E-commerce Conflicting:** `"Need a simple luxury online store with payments ASAP, very low budget, launch Friday or maybe next month."`
3. **Detailed Request:** `"Create a 5-page portfolio website with a contact form and blog. I will provide all text and images. Deadline: 30 January 2027. Budget: ₹25,000."`
4. **App Redesign:** `"Redesign our mobile app to feel fresh and user-friendly."`
5. **Empty / Edge Case:** Tests inline validation without losing input text.

## Deployment

### Option 1: Vercel (Fastest — Recommended)
Includes [vercel.json](./vercel.json) with SPA rewrites and security headers.

1. Push this folder to a GitHub repository.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Click **Deploy** (Vite settings, `npm run build`, and `dist` are auto-detected).

Or deploy directly via CLI:
```bash
npm i -g vercel
vercel --prod
```

### Option 2: Netlify
Includes [netlify.toml](./netlify.toml) with build command, `dist` publish directory, SPA redirects, and headers.

- Import the GitHub repo at [app.netlify.com/start](https://app.netlify.com/start), or drag-and-drop the generated `dist/` folder into [app.netlify.com/drop](https://app.netlify.com/drop) for an instant public link.

### Option 3: GitHub Pages
Includes [.github/workflows/deploy-pages.yml](./.github/workflows/deploy-pages.yml).

1. Push this folder to a GitHub repository on branch `main`.
2. In your repo go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Every push to `main` builds with `VITE_BASE_PATH=/<repo-name>/` and publishes automatically.

