import React, { useState } from 'react';
import {
  MessageSquareReply,
  GitCompareArrows,
  CheckCircle2,
  Zap,
  HelpCircle,
  AlertCircle,
  ChevronDown,
  Quote,
  Sparkles,
} from 'lucide-react';

const SAMPLE_REPLY =
  'Project title: Luna Launch Site. We need 5 pages with a contact form. I will provide all text and images. Deadline: 28 February 2027. Budget: ₹45,000. Sarah will approve.';

export default function FollowUpPanel({
  turnCount = 1,
  revisionDiff = null,
  onReconcileReply,
  onHighlightQuote,
}) {
  const [isOpen, setIsOpen] = useState(Boolean(revisionDiff));
  const [replyText, setReplyText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onReconcileReply(replyText);
    if (res?.error) {
      setErrorMsg(res.error.message);
      return;
    }
    setErrorMsg('');
    setReplyText('');
    setIsOpen(true);
  };

  return (
    <section
      aria-label="Follow-Up Reply and Revision Diff"
      className="mb-5 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card"
    >
      {/* Header Toggle */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50/70 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <MessageSquareReply className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                Follow-Up Reply &amp; Revision Diff
              </h2>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 tabular-nums">
                Turn {turnCount}
              </span>
              {revisionDiff && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  +{revisionDiff.newlyConfirmed.length} confirmed
                  {revisionDiff.resolvedConflicts.length > 0
                    ? ` • ${revisionDiff.resolvedConflicts.length} conflict${revisionDiff.resolvedConflicts.length > 1 ? 's' : ''} resolved`
                    : ''}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              Paste a client’s reply to clarification questions and reconcile resolved gaps verbatim.
            </p>
          </div>
        </div>
        <ChevronDown
          className={[
            'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200',
            isOpen ? 'rotate-180' : '',
          ].join(' ')}
        />
      </button>

      {isOpen && (
        <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-4 sm:px-5 space-y-4">
          {/* Reply Input Form */}
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="follow-up-reply-input" className="text-xs font-medium text-slate-700">
                Paste Client’s Follow-Up Reply
              </label>
              <button
                type="button"
                onClick={() => {
                  setReplyText(SAMPLE_REPLY);
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-brand-700 transition hover:bg-brand-50"
              >
                <Sparkles className="h-3 w-3" />
                Fill sample reply
              </button>
            </div>

            <textarea
              id="follow-up-reply-input"
              rows={3}
              value={replyText}
              onChange={(e) => {
                setReplyText(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder='Example: "We need 5 pages with a contact form. Deadline: 28 February 2027. Budget: ₹45,000. Sarah will approve."'
              className={[
                'w-full resize-y rounded-xl border bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 transition focus:ring-2',
                errorMsg
                  ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-100'
                  : 'border-slate-200 focus:border-brand-500 focus:ring-brand-100',
              ].join(' ')}
            />

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex flex-col items-stretch justify-between gap-2 sm:flex-row sm:items-center">
              <p className="text-[11px] text-slate-500">
                Re-runs the deterministic analyzer on the combined thread so every new quote stays
                verified verbatim.
              </p>
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                Reconcile Reply
              </button>
            </div>
          </form>

          {/* Concise Revision Diff Summary */}
          {revisionDiff && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-subtle animate-fade-in">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <GitCompareArrows className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  Revision Diff — Turn {revisionDiff.turnNumber}
                </div>
                <span className="font-mono text-[10.5px] text-slate-500">
                  Guardrail: {revisionDiff.guardrailStats?.verified}/{revisionDiff.guardrailStats?.checked} verified
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* Newly Confirmed */}
                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/45 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Newly Confirmed ({revisionDiff.newlyConfirmed.length})
                  </p>
                  {revisionDiff.newlyConfirmed.length === 0 ? (
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      No new explicit facts extracted from this reply.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {revisionDiff.newlyConfirmed.map((item, idx) => (
                        <li key={idx} className="text-[11px] text-emerald-950">
                          <span className="font-medium">{item.category}:</span>{' '}
                          {item.evidence ? (
                            <button
                              type="button"
                              onClick={() =>
                                onHighlightQuote &&
                                onHighlightQuote(item.id, 'confirmed', [item.evidence], item.category)
                              }
                              className="inline-flex max-w-full items-center gap-1 rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-emerald-800 hover:bg-emerald-100/70"
                            >
                              <Quote className="h-2.5 w-2.5 shrink-0 text-emerald-600" />
                              <span className="truncate">&ldquo;{item.evidence}&rdquo;</span>
                            </button>
                          ) : (
                            item.statement
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Resolved Conflicts & Superseded Flags */}
                <div className="rounded-lg border border-sky-200/80 bg-sky-50/45 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-900">
                    <Zap className="h-3.5 w-3.5 text-sky-600" />
                    Resolved Conflicts ({revisionDiff.resolvedConflicts.length})
                  </p>
                  {revisionDiff.resolvedConflicts.length === 0 &&
                  (revisionDiff.resolvedUnclear?.length || 0) === 0 ? (
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {revisionDiff.remainingConflictCount > 0
                        ? `${revisionDiff.remainingConflictCount} conflict(s) still need clarification.`
                        : 'No conflicts superseded in this turn.'}
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-[11px] text-sky-950">
                      {revisionDiff.resolvedConflicts.map((c, idx) => (
                        <li key={`c-${idx}`}>
                          <span className="font-mono text-[10px] line-through opacity-75">
                            {c.phrase}
                          </span>
                          <span className="block text-[10.5px] text-sky-800">{c.reason}</span>
                        </li>
                      ))}
                      {(revisionDiff.resolvedUnclear || []).map((u, idx) => (
                        <li key={`u-${idx}`} className="text-[10.5px] text-sky-800">
                          Clarified vague {u.category.toLowerCase()}:{' '}
                          <span className="font-mono line-through">&ldquo;{u.phrase}&rdquo;</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Remaining Open Gaps */}
                <div className="rounded-lg border border-rose-200/80 bg-rose-50/35 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-rose-800">
                    <HelpCircle className="h-3.5 w-3.5 text-rose-500" />
                    Remaining Open Gaps ({revisionDiff.remainingGaps.length})
                  </p>
                  {revisionDiff.remainingGaps.length === 0 ? (
                    <p className="mt-1.5 text-[11px] font-medium text-emerald-700">
                      All mandatory brief decisions are now covered!
                    </p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {revisionDiff.remainingGaps.map((gap) => (
                        <li
                          key={gap}
                          className="rounded-md border border-rose-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-rose-800"
                        >
                          {gap}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
