import React, { useState } from 'react';
import {
  FileText,
  Copy,
  Download,
  Printer,
  CheckSquare,
  Square,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Quote,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';
import { TBC } from '../utils/analyzer';

const BRIEF_FIELDS = [
  { key: 'project_title', label: 'Project Title', rows: 1, hint: 'Official name for proposals & sign-off' },
  { key: 'project_objective', label: 'Project Objective', rows: 2, hint: 'Grounded goal without invented KPIs' },
  { key: 'confirmed_scope', label: 'Confirmed Scope', rows: 3, hint: 'Explicit deliverables, sizes, and features only' },
  { key: 'constraints_and_dates', label: 'Constraints & Dates', rows: 3, hint: 'Exact budgets, dates, and technical rules' },
  { key: 'responsibilities', label: 'Responsibilities', rows: 3, hint: 'Content owner, asset delivery, and approver' },
  { key: 'acceptance_criteria', label: 'Acceptance / Definition of Done', rows: 2, hint: 'Measurable criteria confirming launch readiness' },
  { key: 'open_decisions', label: 'Open Decisions', rows: 4, hint: 'Unresolved ambiguities and missing fields' },
];

export default function BriefView({
  analysis,
  onUpdateBriefField,
  onResetBrief,
  onToggleDeliverable,
  onAddDeliverable,
  onUpdateDeliverable,
  onDeleteDeliverable,
  onCopyBrief,
  onDownloadMarkdown,
  onCopyChecklist,
  onExportPdf,
  onPrint,
  onBackToReview,
  onGoToQuestions,
}) {
  const [editingField, setEditingField] = useState(null);
  const [fieldDraft, setFieldDraft] = useState('');

  const [newDelivText, setNewDelivText] = useState('');
  const [editingDelivId, setEditingDelivId] = useState(null);
  const [delivDraft, setDelivDraft] = useState('');

  const { draft_brief: brief, deliverables } = analysis;
  const completedCount = deliverables.filter((d) => d.checked).length;
  const progressPct = deliverables.length ? Math.round((completedCount / deliverables.length) * 100) : 0;

  const startEditField = (key, currentValue) => {
    setEditingField(key);
    setFieldDraft(currentValue || TBC);
  };

  const saveEditField = (key) => {
    const cleaned = fieldDraft.trim();
    onUpdateBriefField(key, cleaned || TBC);
    setEditingField(null);
  };

  const handleAddDeliverable = (e) => {
    e.preventDefault();
    const cleaned = newDelivText.trim();
    if (!cleaned) return;
    onAddDeliverable(cleaned);
    setNewDelivText('');
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 animate-fade-in">
      {/* Header & Action Bar */}
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Editable Draft Brief &amp; Deliverables Checklist
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Click any brief section to edit inline. Unresolved details remain explicitly marked{' '}
            <span className="font-medium text-slate-800">{TBC}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToReview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-subtle transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Review Evidence
          </button>
          <button
            type="button"
            onClick={onCopyBrief}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Brief
          </button>
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-subtle transition hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .md
          </button>
          <button
            type="button"
            onClick={onExportPdf || onPrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-subtle transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={onGoToQuestions}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Client Questions
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Editable Brief Template */}
        <section
          aria-label="Editable project brief"
          className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card lg:col-span-7"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/75 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-brand-600" aria-hidden="true" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Structured Project Brief
              </h2>
            </div>
            <button
              type="button"
              onClick={onResetBrief}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-800"
              title="Regenerate brief from current Review findings"
            >
              <RotateCcw className="h-3 w-3" />
              Sync from Review
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {BRIEF_FIELDS.map((field, index) => {
              const value = brief[field.key] || TBC;
              const isEditing = editingField === field.key;
              const isPureTbc = value.trim().toLowerCase() === TBC.toLowerCase();
              const containsTbc = value.toLowerCase().includes(TBC.toLowerCase());

              return (
                <div key={field.key} className="group px-5 py-4 transition hover:bg-slate-50/50">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10.5px] font-medium text-slate-400">
                        0{index + 1}
                      </span>
                      <label className="text-xs font-semibold text-slate-800">{field.label}</label>
                      {containsTbc && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          {isPureTbc ? TBC : 'Contains TBC'}
                        </span>
                      )}
                    </div>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditField(field.key, value)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 opacity-85 transition hover:bg-slate-200/60 hover:text-slate-900 group-hover:opacity-100"
                        aria-label={`Edit ${field.label}`}
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="mt-2 space-y-2">
                      {field.rows === 1 ? (
                        <input
                          type="text"
                          value={fieldDraft}
                          onChange={(e) => setFieldDraft(e.target.value)}
                          autoFocus
                          className="w-full rounded-lg border border-brand-400 bg-white px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-brand-100"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEditField(field.key);
                            if (e.key === 'Escape') setEditingField(null);
                          }}
                        />
                      ) : (
                        <textarea
                          rows={field.rows}
                          value={fieldDraft}
                          onChange={(e) => setFieldDraft(e.target.value)}
                          autoFocus
                          className="w-full resize-y rounded-lg border border-brand-400 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:ring-2 focus:ring-brand-100"
                        />
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEditField(field.key)}
                          className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-1 text-xs font-medium text-white hover:bg-brand-700"
                        >
                          <Check className="h-3 w-3" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateBriefField(field.key, TBC);
                            setEditingField(null);
                          }}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          Reset to &ldquo;{TBC}&rdquo;
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingField(null)}
                          className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => startEditField(field.key, value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          startEditField(field.key, value);
                        }
                      }}
                      className={[
                        'cursor-text rounded-lg border border-transparent px-2 py-1.5 -mx-2 text-sm leading-relaxed whitespace-pre-wrap transition hover:border-slate-200 hover:bg-white',
                        isPureTbc ? 'italic text-slate-500' : 'text-slate-800',
                      ].join(' ')}
                    >
                      {value}
                    </div>
                  )}

                  <p className="mt-1 text-[10.5px] text-slate-400">{field.hint}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Interactive Deliverables Checklist */}
        <section
          aria-label="Interactive deliverables checklist"
          className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card lg:sticky lg:top-[84px] lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/75 px-5 py-3.5">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Deliverables Checklist
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {completedCount} of {deliverables.length} completed ({progressPct}%)
              </p>
            </div>
            <button
              type="button"
              onClick={onCopyChecklist}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
              Copy Checklist
            </button>
          </div>

          {/* Progress Bar */}
          <div className="h-1 w-full bg-slate-100">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="p-4">
            {/* Add New Deliverable Form */}
            <form onSubmit={handleAddDeliverable} className="mb-4 flex items-center gap-2">
              <input
                type="text"
                value={newDelivText}
                onChange={(e) => setNewDelivText(e.target.value)}
                placeholder="Add deliverable item…"
                aria-label="New deliverable item"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
                aria-label="Add deliverable"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            {/* Checklist items */}
            {deliverables.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                No deliverables yet. Add an item above to start tracking sign-off.
              </div>
            ) : (
              <ul className="space-y-2 max-h-[56vh] overflow-y-auto pr-1 scrollbar-thin">
                {deliverables.map((item) => {
                  const isEditing = editingDelivId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={[
                        'group rounded-xl border p-3 transition',
                        item.checked
                          ? 'border-emerald-200 bg-emerald-50/35'
                          : 'border-slate-200/80 bg-white hover:border-slate-300',
                      ].join(' ')}
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={delivDraft}
                            onChange={(e) => setDelivDraft(e.target.value)}
                            autoFocus
                            className="w-full rounded-lg border border-brand-400 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:ring-2 focus:ring-brand-100"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && delivDraft.trim()) {
                                onUpdateDeliverable(item.id, delivDraft.trim());
                                setEditingDelivId(null);
                              }
                              if (e.key === 'Escape') setEditingDelivId(null);
                            }}
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (delivDraft.trim()) {
                                  onUpdateDeliverable(item.id, delivDraft.trim());
                                }
                                setEditingDelivId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded bg-brand-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-brand-700"
                            >
                              <Check className="h-3 w-3" /> Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDelivId(null)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
                            >
                              <X className="h-3 w-3" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() => onToggleDeliverable(item.id)}
                            className="mt-0.5 shrink-0 text-slate-400 transition hover:text-emerald-600"
                            aria-label={`Mark "${item.title}" as ${item.checked ? 'incomplete' : 'complete'}`}
                          >
                            {item.checked ? (
                              <CheckSquare className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <p
                              className={[
                                'text-xs font-medium leading-snug',
                                item.checked
                                  ? 'text-slate-500 line-through'
                                  : 'text-slate-900',
                              ].join(' ')}
                            >
                              {item.title}
                            </p>

                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {item.status === 'confirmed' && item.evidence ? (
                                <span className="inline-flex max-w-full items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800">
                                  <Quote className="h-2.5 w-2.5 shrink-0 text-emerald-600" />
                                  <span className="truncate">&ldquo;{item.evidence}&rdquo;</span>
                                </span>
                              ) : item.status === 'user' ? (
                                <span className="rounded border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-700">
                                  Added by team
                                </span>
                              ) : (
                                <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                  {TBC}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDelivId(item.id);
                                setDelivDraft(item.title);
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              aria-label={`Edit deliverable ${item.title}`}
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDeliverable(item.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Delete deliverable ${item.title}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
