import {
  analyzeRequest,
  buildDraftBrief,
  enforceQuoteGuardrail,
  validateRequestInput,
  TBC,
} from './analyzer.js';

const REPLY_SEPARATOR = 'Client Follow-Up Reply';

function normalizeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isPhraseInText(text, phrase) {
  if (!text || !phrase) return false;
  return text.toLowerCase().includes(phrase.toLowerCase());
}

/**
 * Rebuilds prioritized client questions directly from updated unclear & missing arrays
 * after a follow-up reconciliation pass (keeping resolved items out).
 */
function rebuildQuestions(unclear, missing) {
  const priorityRank = { High: 0, Medium: 1, Low: 2 };
  const questions = [];
  const seen = new Set();

  for (const u of unclear.filter((i) => i.isConflict)) {
    const q = u.suggestedQuestion;
    if (!q || seen.has(q.toLowerCase())) continue;
    seen.add(q.toLowerCase());
    questions.push({
      id: `q-rec-${questions.length + 1}`,
      priority: 'High',
      question: q,
      linkedType: 'Conflict',
      linkedLabel: u.phrase,
      linkedEvidence: u.evidence,
      linkedId: u.id,
      included: true,
    });
  }

  for (const m of missing.filter((item) => !item.answer?.trim())) {
    const q = m.suggestedQuestion;
    if (!q || seen.has(q.toLowerCase())) continue;
    seen.add(q.toLowerCase());
    questions.push({
      id: `q-rec-${questions.length + 1}`,
      priority: m.priority,
      question: q,
      linkedType: 'Missing',
      linkedLabel: m.field,
      linkedEvidence: null,
      linkedId: m.id,
      included: true,
    });
  }

  for (const u of unclear.filter((i) => !i.isConflict)) {
    const isDupTimeline =
      u.category === 'Vague Timeline' &&
      questions.some((q) => q.linkedType === 'Conflict' && q.linkedLabel.includes(u.evidence));
    if (isDupTimeline) continue;
    const q = u.suggestedQuestion;
    if (!q || seen.has(q.toLowerCase())) continue;
    seen.add(q.toLowerCase());
    questions.push({
      id: `q-rec-${questions.length + 1}`,
      priority: u.severity === 'high' ? 'High' : u.severity === 'medium' ? 'Medium' : 'Low',
      question: q,
      linkedType: 'Unclear',
      linkedLabel: `"${u.evidence}" (${u.category})`,
      linkedEvidence: u.evidence,
      linkedId: u.id,
      included: true,
    });
  }

  questions.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
  return questions.map((q, idx) => ({ ...q, order: idx + 1 }));
}

/**
 * Reconciles a client's follow-up reply against the existing analyzed brief.
 *
 * 1. Appends the reply verbatim to `original_request` so every quote remains
 *    strictly verifiable by the Quote Verification Guardrail.
 * 2. Re-runs `analyzeRequest` on the combined thread.
 * 3. Detects conflicts & vague flags from earlier turns that are now explicitly
 *    resolved by concrete facts in the reply (e.g., exact numeric budget or exact date).
 * 4. Preserves existing team notes, manual answers, checked deliverables, and custom items.
 * 5. Returns `{ analysis, revisionDiff }` (or `{ error }`).
 */
export function reconcileFollowUpReply(previousAnalysis, replyRawText) {
  const validation = validateRequestInput(replyRawText);
  if (!validation.valid) {
    return {
      error: {
        code: validation.code,
        message:
          validation.code === 'EMPTY'
            ? 'Paste the client’s follow-up reply first before clicking Reconcile Reply.'
            : 'That follow-up reply is too short to reconcile. Please paste at least 2 words (8+ characters).',
      },
    };
  }

  const replyText = validation.text;
  const prevTurn = previousAnalysis?.meta?.turnCount || 1;
  const nextTurn = prevTurn + 1;
  const combinedText = `${previousAnalysis.original_request}\n\n---\n${REPLY_SEPARATOR} (Turn ${nextTurn}):\n${replyText}`;

  const fresh = analyzeRequest(combinedText);
  if (fresh.error) {
    return { error: fresh.error };
  }

  // Analyze reply standalone only to know which fields were explicitly clarified in THIS reply
  const replyOnly = analyzeRequest(replyText);
  const replyHasBudget = !replyOnly.error && replyOnly.confirmed.some((c) => c.field === 'budget');
  const replyHasDeadline =
    !replyOnly.error && replyOnly.confirmed.some((c) => c.field === 'deadline');
  const replyHasConflicts = !replyOnly.error && replyOnly.unclear.some((u) => u.isConflict);

  // Track previous confirmed & missing sets for accurate Revision Diff
  const prevConfirmedKeys = new Set(
    (previousAnalysis.confirmed || []).map((c) => `${c.field}::${normalizeKey(c.evidence)}`)
  );
  const prevMissingFieldSet = new Set(
    (previousAnalysis.missing || [])
      .filter((m) => !m.answer?.trim())
      .map((m) => m.field)
  );
  const prevUnclearNoteMap = new Map(
    (previousAnalysis.unclear || [])
      .filter((u) => u.note?.trim())
      .map((u) => [`${u.category}::${normalizeKey(u.evidence)}`, u.note])
  );
  const prevMissingAnswerMap = new Map(
    (previousAnalysis.missing || [])
      .filter((m) => m.answer?.trim())
      .map((m) => [m.field, m.answer])
  );

  // Mark newly confirmed items from the follow-up reply
  const nextConfirmed = fresh.confirmed.map((item) => {
    const key = `${item.field}::${normalizeKey(item.evidence)}`;
    const isNew = !prevConfirmedKeys.has(key);
    return isNew
      ? { ...item, isNewFromReply: true, addedInTurn: nextTurn }
      : { ...item, isNewFromReply: item.isNewFromReply || false };
  });

  // Resolve superseded vague flags & conflicts ONLY when the follow-up reply
  // supplied concrete values AND did not introduce new conflicting statements itself.
  const resolvedConflicts = [];
  const resolvedUnclear = [];
  const nextUnclear = [];

  for (const u of fresh.unclear) {
    const inReplyPrimary = isPhraseInText(replyText, u.evidence);
    const inReplySecondary = u.secondary_evidence && isPhraseInText(replyText, u.secondary_evidence);

    const budgetConflictResolved =
      u.isConflict &&
      replyHasBudget &&
      !replyHasConflicts &&
      !inReplyPrimary &&
      !inReplySecondary &&
      /budget|cheap|low/i.test(u.phrase);

    const timelineConflictResolved =
      u.isConflict &&
      replyHasDeadline &&
      !replyHasConflicts &&
      !inReplyPrimary &&
      !inReplySecondary &&
      /friday|monday|tuesday|wednesday|thursday|saturday|sunday|month|week|asap|quickly|soon/i.test(
        u.phrase
      );

    const vagueBudgetResolved =
      !u.isConflict && u.category === 'Vague Budget' && replyHasBudget && !inReplyPrimary;

    const vagueTimelineResolved =
      !u.isConflict && u.category === 'Vague Timeline' && replyHasDeadline && !inReplyPrimary;

    if (budgetConflictResolved || timelineConflictResolved) {
      resolvedConflicts.push({
        phrase: u.phrase,
        reason: budgetConflictResolved
          ? 'Superseded by explicit budget in follow-up reply'
          : 'Superseded by explicit deadline in follow-up reply',
      });
      continue;
    }

    if (vagueBudgetResolved || vagueTimelineResolved) {
      resolvedUnclear.push({
        phrase: u.evidence,
        category: u.category,
      });
      continue;
    }

    const noteKey = `${u.category}::${normalizeKey(u.evidence)}`;
    const preservedNote = prevUnclearNoteMap.get(noteKey) || '';
    nextUnclear.push(preservedNote ? { ...u, note: preservedNote } : u);
  }

  // Run guardrail again for absolute zero-fabrication guarantee
  const confGuard = enforceQuoteGuardrail(combinedText, nextConfirmed);
  const uncGuard = enforceQuoteGuardrail(combinedText, nextUnclear);
  const verifiedConfirmed = confGuard.verified;
  const verifiedUnclear = uncGuard.verified;

  // Preserve manual answers for fields that are still missing
  const nextMissing = fresh.missing.map((m) => {
    const manual = prevMissingAnswerMap.get(m.field);
    if (manual) {
      return { ...m, answer: manual, status: 'User confirmed' };
    }
    return m;
  });

  // Compute resolved missing fields (previously open, now covered by verified quote!)
  const newMissingOpenSet = new Set(
    nextMissing.filter((m) => !m.answer?.trim()).map((m) => m.field)
  );
  const fieldMap = {
    'Project Title': 'project_title',
    'Page Count / Scope Size': 'page_count',
    'Core Features': 'feature',
    'Exact Deadline / Milestones': 'deadline',
    Budget: 'budget',
    'Content Owner': 'content_owner',
    'Final Approver': 'final_approver',
    'Acceptance Criteria': 'acceptance_criteria',
  };

  const resolvedMissing = [...prevMissingFieldSet]
    .filter((field) => !newMissingOpenSet.has(field))
    .map((field) => {
      const matched = verifiedConfirmed.find(
        (c) => c.field === fieldMap[field] && c.isNewFromReply
      );
      return {
        field,
        evidence: matched?.evidence || null,
        statement: matched?.statement || null,
      };
    });

  const newlyConfirmed = verifiedConfirmed
    .filter((c) => c.isNewFromReply && c.addedInTurn === nextTurn)
    .map((c) => ({
      id: c.id,
      category: c.category,
      statement: c.statement,
      evidence: c.evidence,
      field: c.field,
    }));

  // Preserve checked state and custom user deliverables
  const prevDeliverables = previousAnalysis.deliverables || [];
  const prevCheckedByTitle = new Map(
    prevDeliverables.map((d) => [normalizeKey(d.title), d.checked])
  );
  const customDeliverables = prevDeliverables.filter((d) => d.status === 'user');
  const nextDeliverables = [
    ...fresh.deliverables.map((d) => ({
      ...d,
      checked: prevCheckedByTitle.get(normalizeKey(d.title)) || false,
    })),
    ...customDeliverables,
  ];

  // Re-generate Draft Brief & Client Questions
  const nextBrief = buildDraftBrief(verifiedConfirmed, verifiedUnclear, nextMissing);
  for (const m of nextMissing) {
    if (!m.answer?.trim()) continue;
    if (m.field === 'Project Title') nextBrief.project_title = m.answer;
    if (m.field === 'Budget') {
      nextBrief.constraints_and_dates =
        nextBrief.constraints_and_dates === TBC
          ? `• Budget: ${m.answer}`
          : `${nextBrief.constraints_and_dates}\n• Budget: ${m.answer}`;
    }
    if (m.field === 'Exact Deadline / Milestones') {
      nextBrief.constraints_and_dates =
        nextBrief.constraints_and_dates === TBC
          ? `• Deadline: ${m.answer}`
          : `${nextBrief.constraints_and_dates}\n• Deadline: ${m.answer}`;
    }
    if (m.field === 'Content Owner') {
      nextBrief.responsibilities = nextBrief.responsibilities.replace(
        `Content Owner: ${TBC}`,
        `Content Owner: ${m.answer}`
      );
    }
    if (m.field === 'Final Approver') {
      nextBrief.responsibilities = nextBrief.responsibilities.replace(
        `Final Approver: ${TBC}`,
        `Final Approver: ${m.answer}`
      );
    }
    if (m.field === 'Acceptance Criteria') {
      nextBrief.acceptance_criteria = `• ${m.answer}`;
    }
  }

  const nextQuestions = rebuildQuestions(verifiedUnclear, nextMissing);

  const guardrailStats = {
    checked: confGuard.stats.checked + uncGuard.stats.checked,
    verified: confGuard.stats.verified + uncGuard.stats.verified,
    rejected: confGuard.stats.rejected + uncGuard.stats.rejected,
  };

  const revisionDiff = {
    turnNumber: nextTurn,
    reconciledAt: new Date().toISOString(),
    replyPreview: replyText.length > 180 ? `${replyText.slice(0, 177)}…` : replyText,
    newlyConfirmed,
    resolvedMissing,
    resolvedConflicts,
    resolvedUnclear,
    remainingGaps: nextMissing.filter((m) => !m.answer?.trim()).map((m) => m.field),
    remainingConflictCount: verifiedUnclear.filter((u) => u.isConflict).length,
    guardrailStats,
  };

  const previousHistory = previousAnalysis.meta?.revisionHistory || [];

  const analysis = {
    original_request: combinedText,
    confirmed: verifiedConfirmed,
    unclear: verifiedUnclear,
    missing: nextMissing,
    deliverables: nextDeliverables,
    draft_brief: nextBrief,
    client_questions: nextQuestions,
    revision_diff: revisionDiff,
    meta: {
      engine: 'deterministic-rules-v1',
      analyzedAt: new Date().toISOString(),
      turnCount: nextTurn,
      guardrailStats,
      revisionHistory: [...previousHistory, revisionDiff],
    },
  };

  return { analysis, revisionDiff };
}
