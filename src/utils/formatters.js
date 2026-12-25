import { TBC } from './analyzer.js';

/**
 * Formats the editable brief & deliverables checklist as clean Markdown.
 */
export function formatBriefMarkdown(analysis) {
  if (!analysis) return '';
  const { draft_brief: brief, deliverables = [] } = analysis;

  const lines = [
    '# Project Brief — ClarityFlow',
    '',
    `## 1. Project Title`,
    brief.project_title || TBC,
    '',
    `## 2. Project Objective`,
    brief.project_objective || TBC,
    '',
    `## 3. Confirmed Scope`,
    brief.confirmed_scope || TBC,
    '',
    `## 4. Constraints & Dates`,
    brief.constraints_and_dates || TBC,
    '',
    `## 5. Responsibilities`,
    brief.responsibilities || TBC,
    '',
    `## 6. Acceptance / Definition of Done`,
    brief.acceptance_criteria || TBC,
    '',
    `## 7. Open Decisions`,
    brief.open_decisions || TBC,
  ];

  if (deliverables.length > 0) {
    lines.push('', '## Deliverables Checklist');
    for (const d of deliverables) {
      const box = d.checked ? '[x]' : '[ ]';
      const sourceNote =
        d.status === 'confirmed' && d.evidence
          ? ` *(evidence: "${d.evidence}")*`
          : d.status === 'user'
            ? ' *(added by team)*'
            : ` *(${TBC})*`;
      lines.push(`- ${box} ${d.title}${sourceNote}`);
    }
  }

  lines.push(
    '',
    '---',
    '*Generated with ClarityFlow (Zero-Assumptions Mode: unresolved details remain marked "To be confirmed").*'
  );

  return lines.join('\n');
}

/**
 * Formats included client questions into a polite, WhatsApp/email-ready numbered list.
 */
export function formatQuestionsText(questions = []) {
  const active = questions.filter((q) => q.included !== false);
  if (!active.length) return 'No client questions selected.';

  const lines = [
    'Hi! Thanks for sharing your project request. To make sure we align before starting, could you quickly confirm the following details?',
    '',
  ];

  active.forEach((q, idx) => {
    lines.push(`${idx + 1}. [${q.priority}] ${q.question}`);
  });

  lines.push('', 'Once confirmed, we can lock the final brief, timeline, and next steps. Thank you!');
  return lines.join('\n');
}

/**
 * Formats the deliverables checklist as plain copyable text.
 */
export function formatChecklistText(deliverables = []) {
  if (!deliverables.length) return 'No deliverables added yet.';
  return deliverables
    .map((d) => {
      const box = d.checked ? '[x]' : '[ ]';
      const tag = d.evidence ? `(quote: "${d.evidence}")` : d.status === 'user' ? '(manual)' : `(${TBC})`;
      return `${box} ${d.title} ${tag}`;
    })
    .join('\n');
}

/**
 * Splits `originalText` into renderable segments with non-overlapping
 * highlight metadata so Confirmed (green) and Unclear (amber) spans can be
 * smoothly highlighted inside the sticky verbatim source panel.
 */
export function segmentTextWithHighlights(originalText, spans = []) {
  if (!originalText) return [];
  const lower = originalText.toLowerCase();

  // Locate each span inside originalText
  const located = [];
  for (const span of spans) {
    if (!span.quote) continue;
    const idx = lower.indexOf(span.quote.toLowerCase());
    if (idx === -1) continue;
    located.push({
      ...span,
      start: idx,
      end: idx + span.quote.length,
    });
  }

  // Prioritize active spans first, then conflicts, then shorter precise matches
  located.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (a.start !== b.start) return a.start - b.start;
    return (b.end - b.start) - (a.end - a.start);
  });

  // Keep non-overlapping spans (active always wins)
  const accepted = [];
  for (const cand of located) {
    const overlaps = accepted.some((acc) => cand.start < acc.end && cand.end > acc.start);
    if (!overlaps) accepted.push(cand);
  }

  accepted.sort((a, b) => a.start - b.start);

  const segments = [];
  let cursor = 0;

  for (const item of accepted) {
    if (item.start > cursor) {
      segments.push({
        type: 'plain',
        text: originalText.slice(cursor, item.start),
        key: `plain-${cursor}`,
      });
    }
    segments.push({
      type: 'mark',
      text: originalText.slice(item.start, item.end),
      tone: item.tone,
      isActive: item.isActive,
      itemId: item.itemId,
      label: item.label,
      key: `mark-${item.itemId}-${item.start}`,
    });
    cursor = item.end;
  }

  if (cursor < originalText.length) {
    segments.push({
      type: 'plain',
      text: originalText.slice(cursor),
      key: `plain-${cursor}`,
    });
  }

  return segments;
}
