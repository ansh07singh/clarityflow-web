import { TBC } from './analyzer.js';
import {
  formatBriefMarkdown,
  formatChecklistText,
  formatQuestionsText,
} from './formatters.js';

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function buildExportFilename(analysis, extension = 'md') {
  const title = analysis?.draft_brief?.project_title?.trim();
  const hasRealTitle = title && title.toLowerCase() !== TBC.toLowerCase();
  const dateStamp = new Date().toISOString().slice(0, 10);
  const base = hasRealTitle ? `clarityflow-${slugify(title)}` : `clarityflow-brief-${dateStamp}`;
  return `${base}.${extension}`;
}

/**
 * Builds a complete, clean Markdown document combining the editable brief,
 * verbatim evidence quotes, deliverables checklist, and clarification questions.
 * Reuses formatBriefMarkdown, formatChecklistText, and formatQuestionsText.
 */
export function buildExportMarkdown(analysis) {
  if (!analysis) return '';

  const briefOnly = formatBriefMarkdown({ ...analysis, deliverables: [] }).replace(
    /\n---\n\*Generated with ClarityFlow[\s\S]*$/,
    ''
  );

  const confirmed = analysis.confirmed || [];
  const unclear = analysis.unclear || [];
  const missing = analysis.missing || [];

  const evidenceLines = ['## Evidence Quotes (Source-Verified)'];

  evidenceLines.push('', '### Confirmed');
  if (confirmed.length === 0) {
    evidenceLines.push(`- ${TBC}`);
  } else {
    for (const item of confirmed) {
      const quotePart = item.evidence
        ? ` — quote: \`"${item.evidence}"\``
        : ' — *(user provided)*';
      evidenceLines.push(`- **${item.category}:** ${item.statement}${quotePart}`);
    }
  }

  evidenceLines.push('', '### Unclear & Conflicts');
  if (unclear.length === 0) {
    evidenceLines.push('- None flagged.');
  } else {
    for (const item of unclear) {
      const quotes = [item.evidence, item.secondary_evidence]
        .filter(Boolean)
        .map((q) => `\`"${q}"\``)
        .join(' vs ');
      const notePart = item.note?.trim() ? ` *(Note: ${item.note.trim()})*` : '';
      const tag = item.isConflict ? 'Conflict' : 'Unclear';
      evidenceLines.push(`- **${tag} (${item.category}):** ${quotes} — ${item.reason}${notePart}`);
    }
  }

  evidenceLines.push('', '### Missing Decisions');
  if (missing.length === 0) {
    evidenceLines.push('- None remaining.');
  } else {
    for (const item of missing) {
      const value = item.answer?.trim() ? item.answer.trim() : TBC;
      evidenceLines.push(`- **${item.field}** (${item.priority} priority): ${value}`);
    }
  }

  const checklistBlock = [
    '## Deliverables Checklist',
    formatChecklistText(analysis.deliverables || []),
  ].join('\n');

  const questionsBlock = [
    '## Clarification Questions for Client',
    formatQuestionsText(analysis.client_questions || []),
  ].join('\n');

  const originalQuote = analysis.original_request
    ? [
        '## Original Client Request (Verbatim)',
        ...analysis.original_request.split('\n').map((line) => `> ${line}`),
      ].join('\n')
    : '';

  const guardrail = analysis.meta?.guardrailStats;
  const footerNote = guardrail
    ? `*Generated with ClarityFlow (Zero-Assumptions Mode • Quote Guardrail verified ${guardrail.verified}/${guardrail.checked} spans verbatim).*`
    : '*Generated with ClarityFlow (Zero-Assumptions Mode: unresolved details remain marked "To be confirmed").*';

  return [
    briefOnly.trim(),
    originalQuote,
    evidenceLines.join('\n'),
    checklistBlock,
    questionsBlock,
    `---\n${footerNote}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Triggers a browser download of the full ClarityFlow brief as a clean `.md` file.
 */
export function downloadMarkdownBrief(analysis, filename) {
  if (!analysis) return null;
  const markdown = buildExportMarkdown(analysis);
  const resolvedName = filename || buildExportFilename(analysis, 'md');

  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = resolvedName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { filename: resolvedName, markdown };
}

/**
 * Opens the browser print / Save as PDF dialog styled via `@media print` in index.css.
 */
export function exportPdfBrief() {
  window.print();
}
