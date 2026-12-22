import React, { useState, useMemo } from 'react';
import {
  Copy,
  Printer,
  FileText,
  ArrowLeft,
  Check,
  Pencil,
  Trash2,
  Plus,
  Quote,
  AlertTriangle,
  HelpCircle,
  Zap,
  CheckSquare,
  Square,
} from 'lucide-react';

const PRIORITY_STYLES = {
  High: 'border-rose-200 bg-rose-50 text-rose-700',
  Medium: 'border-amber-200 bg-amber-50 text-amber-800',
  Low: 'border-slate-200 bg-slate-100 text-slate-700',
};

export default function QuestionsView({
  analysis,
  onToggleQuestion,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onCopyQuestions,
  onCopyBrief,
  onPrint,
  onBackToBrief,
}) {
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const [newQText, setNewQText] = useState('');
  const [newQPriority, setNewQPriority] = useState('Medium');

  const questions = analysis.client_questions || [];

  const counts = useMemo(() => {
    return {
      All: questions.length,
      High: questions.filter((q) => q.priority === 'High').length,
      Medium: questions.filter((q) => q.priority === 'Medium').length,
      Low: questions.filter((q) => q.priority === 'Low').length,
      Included: questions.filter((q) => q.included !== false).length,
    };
  }, [questions]);

  const filtered = useMemo(() => {
    if (priorityFilter === 'All') return questions;
    return questions.filter((q) => q.priority === priorityFilter);
  }, [questions, priorityFilter]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newQText.trim()) return;
    onAddQuestion(newQText.trim(), newQPriority);
    setNewQText('');
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 animate-fade-in">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Prioritized Client Questions
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Concise, polite questions ranked High → Medium → Low. Every question links directly to
            an Unclear, Conflict, or Missing finding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToBrief}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-subtle transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Brief &amp; Checklist
          </button>
          <button
            type="button"
            onClick={onCopyQuestions}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Questions ({counts.Included})
          </button>
          <button
            type="button"
            onClick={onCopyBrief}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-subtle transition hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Brief
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-subtle transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      {/* Priority Filters */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['All', 'High', 'Medium', 'Low'].map((p) => {
            const active = priorityFilter === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition',
                  active
                    ? p === 'High'
                      ? 'border-rose-600 bg-rose-600 text-white'
                      : p === 'Medium'
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : p === 'Low'
                          ? 'border-slate-700 bg-slate-700 text-white'
                          : 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                ].join(' ')}
              >
                <span>{p}</span>
                <span
                  className={[
                    'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600',
                  ].join(' ')}
                >
                  {counts[p]}
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-500">
          {counts.Included} of {counts.All} selected for WhatsApp / email copy
        </span>
      </div>

      {/* Question List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No questions match this filter.
          </div>
        ) : (
          filtered.map((q, idx) => {
            const isEditing = editingId === q.id;
            const included = q.included !== false;

            const LinkedIcon =
              q.linkedType === 'Conflict'
                ? Zap
                : q.linkedType === 'Unclear'
                  ? AlertTriangle
                  : HelpCircle;

            const linkedTone =
              q.linkedType === 'Conflict'
                ? 'border-orange-200 bg-orange-50 text-orange-800'
                : q.linkedType === 'Unclear'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : q.linkedType === 'Custom'
                    ? 'border-brand-200 bg-brand-50 text-brand-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700';

            return (
              <article
                key={q.id}
                className={[
                  'group rounded-xl border bg-white p-4 shadow-subtle transition',
                  included
                    ? 'border-slate-200/90 hover:border-slate-300'
                    : 'border-slate-200/60 bg-slate-50/70 opacity-65',
                ].join(' ')}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleQuestion(q.id)}
                    className="mt-0.5 shrink-0 text-slate-400 transition hover:text-brand-600"
                    aria-label={included ? 'Exclude question from copy' : 'Include question in copy'}
                    title={included ? 'Included when copying' : 'Excluded from copy'}
                  >
                    {included ? (
                      <CheckSquare className="h-4 w-4 text-brand-600" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>

                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[11px] font-semibold text-slate-700">
                    {idx + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={[
                          'rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                          PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.Low,
                        ].join(' ')}
                      >
                        {q.priority} Priority
                      </span>

                      <span
                        className={[
                          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium',
                          linkedTone,
                        ].join(' ')}
                      >
                        <LinkedIcon className="h-3 w-3" aria-hidden="true" />
                        <span>
                          Resolves {q.linkedType}: {q.linkedLabel}
                        </span>
                      </span>

                      {q.linkedEvidence && (
                        <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                          <Quote className="h-2.5 w-2.5 text-slate-400" />
                          &ldquo;{q.linkedEvidence}&rdquo;
                        </span>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="mt-2 space-y-2">
                        <textarea
                          rows={2}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          autoFocus
                          className="w-full rounded-lg border border-brand-400 bg-white px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-brand-100"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (draft.trim()) onUpdateQuestion(q.id, draft.trim());
                              setEditingId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-1 text-xs font-medium text-white hover:bg-brand-700"
                          >
                            <Check className="h-3 w-3" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm leading-relaxed text-slate-900">{q.question}</p>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex shrink-0 items-center gap-1 opacity-75 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(q.id);
                          setDraft(q.question);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Edit question"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteQuestion(q.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete question"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Add Custom Question */}
      <form
        onSubmit={handleAdd}
        className="mt-5 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-subtle sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={newQText}
          onChange={(e) => setNewQText(e.target.value)}
          placeholder="Add a custom follow-up question for the client…"
          aria-label="Custom client question"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
        />
        <select
          value={newQPriority}
          onChange={(e) => setNewQPriority(e.target.value)}
          aria-label="Question priority"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        >
          <option value="High">High priority</option>
          <option value="Medium">Medium priority</option>
          <option value="Low">Low priority</option>
        </select>
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Question
        </button>
      </form>
    </main>
  );
}
