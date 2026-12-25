# ClarityFlow

**Evidence-first scope audit app that turns vague client requests into editable project briefs without inventing missing details.**

- **Live Demo:** https://clarityflow-web.vercel.app
- **Repository:** https://github.com/ansh07singh/clarityflow-web
- **Team:** THE HORIZONS

## Key Features (Round 3)

### 1. Multi-Format Export (PDF & Markdown)
- **Download `.md`:** Generates a structured Markdown scope brief (`src/utils/exporters.js`) containing all brief sections, verbatim request text, quote-verified evidence, deliverables checklist, and prioritized clarification questions.
- **Export PDF:** Print-optimized `@media print` stylesheet hides navigation/controls, preserves status badge colors, and outputs a clean, client-ready sign-off sheet directly from the browser.

### 2. Local Session History & Multi-Turn Revision Diff
- **Auto-Save Persistence (`src/utils/storage.js`):** Saves analyzed briefs, edits, and timestamps safely in `localStorage` and restores the active session automatically on page reload.
- **Saved Briefs Switcher:** Jump between previous client briefs or delete entries without starting over.
- **Follow-Up Reply Reconciliation (`src/components/FollowUpPanel.jsx`, `src/utils/reconcile.js`):** Paste a client's reply to earlier clarification questions to merge new evidence, promote resolved `To be confirmed` fields to `Confirmed`, supersede resolved conflicts, and display a clear Revision Diff summary.

### 3. Hybrid NLP + Optional AI Assist with Quote-Verification Guardrail
- **Upgraded Natural-Language Extraction (`src/utils/analyzer.js`):** Captures unstructured phrasing for flexible budgets, timelines, page ranges, responsibilities, approvers, and QA constraints.
- **Optional AI Assist (`src/components/AiSettingsModal.jsx`):** Users can optionally provide their own API key (stored locally in `localStorage` only, never hardcoded) with graceful fallback warnings.
- **Deterministic Quote Guardrail:** Every AI-extracted claim is checked verbatim against the original client text. Verified items receive a `Verified` pill; unverified or hallucinated claims are automatically demoted to a distinct `Demoted AI Claim` card (`evidence: null`, `demotedFromAi: true`).

## Tech Stack
- **Frontend:** React, Vite, Tailwind CSS
- **Hosting:** Vercel (`clarityflow-web.vercel.app`)
- **Storage:** Client-side `localStorage` (no backend required)

## Local Development
```bash
npm install
npm run dev
npm run build
