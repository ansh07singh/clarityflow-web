import React from 'react';
import { ClipboardPaste, ScanSearch, FileCheck2, MessageSquareText, Check } from 'lucide-react';

const STEPS = [
  { id: 'paste', number: 1, label: 'Paste', fullLabel: '1. Paste Request', icon: ClipboardPaste },
  { id: 'review', number: 2, label: 'Review', fullLabel: '2. Review Evidence', icon: ScanSearch },
  { id: 'brief', number: 3, label: 'Brief & Checklist', fullLabel: '3. Brief & Checklist', icon: FileCheck2 },
  { id: 'questions', number: 4, label: 'Client Questions', fullLabel: '4. Client Questions', icon: MessageSquareText },
];

export default function StepIndicator({ activeStep, onStepChange, hasAnalysis, counts }) {
  const activeIdx = STEPS.findIndex((s) => s.id === activeStep);

  return (
    <nav
      aria-label="Workflow steps"
      className="no-print border-b border-slate-200/70 bg-white/75"
    >
      <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8">
        <ol className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin sm:gap-2">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isActive = step.id === activeStep;
            const isLocked = step.id !== 'paste' && !hasAnalysis;
            const isCompleted = hasAnalysis && idx < activeIdx;

            let badge = null;
            if (hasAnalysis && counts) {
              if (step.id === 'review') badge = counts.totalFindings;
              if (step.id === 'brief') badge = counts.deliverables;
              if (step.id === 'questions') badge = counts.questions;
            }

            return (
              <React.Fragment key={step.id}>
                <li className="shrink-0">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => onStepChange(step.id)}
                    aria-current={isActive ? 'step' : undefined}
                    className={[
                      'group inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-all sm:text-[13px]',
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm'
                        : isLocked
                          ? 'cursor-not-allowed text-slate-400'
                          : isCompleted
                            ? 'bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/80'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold transition-colors',
                        isActive
                          ? 'bg-white/20 text-white'
                          : isCompleted
                            ? 'bg-emerald-600 text-white'
                            : isLocked
                              ? 'bg-slate-100 text-slate-400'
                              : 'bg-slate-200/80 text-slate-600 group-hover:bg-slate-300/70',
                      ].join(' ')}
                    >
                      {isCompleted ? <Check className="h-3 w-3" strokeWidth={3} /> : step.number}
                    </span>
                    <Icon className="hidden h-3.5 w-3.5 sm:inline-block" aria-hidden="true" />
                    <span className="whitespace-nowrap">{step.label}</span>
                    {badge !== null && (
                      <span
                        className={[
                          'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-200/75 text-slate-700',
                        ].join(' ')}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                </li>
                {idx < STEPS.length - 1 && (
                  <li aria-hidden="true" className="hidden h-px w-4 shrink-0 bg-slate-200 sm:block lg:w-8" />
                )}
              </React.Fragment>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
