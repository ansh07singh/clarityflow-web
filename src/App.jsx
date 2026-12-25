import React, { useState, useRef, useCallback, useEffect } from 'react';
import Header from './components/Header';
import StepIndicator from './components/StepIndicator';
import PasteView from './components/PasteView';
import ReviewView from './components/ReviewView';
import BriefView from './components/BriefView';
import QuestionsView from './components/QuestionsView';
import HowItWorksModal from './components/HowItWorksModal';
import AiSettingsModal from './components/AiSettingsModal';
import Toast from './components/Toast';
import {
  analyzeRequest,
  analyzeWithAiAssist,
  buildDraftBrief,
  TBC,
} from './utils/analyzer';
import {
  formatBriefMarkdown,
  formatQuestionsText,
  formatChecklistText,
} from './utils/formatters';
import { downloadMarkdownBrief, exportPdfBrief } from './utils/exporters';
import { reconcileFollowUpReply } from './utils/reconcile';
import {
  isStorageAvailable,
  loadSavedBriefs,
  loadActiveBriefId,
  setActiveBriefId as persistActiveBriefId,
  saveBriefRecord,
  deleteBriefRecord,
  deriveBriefLabel,
  createBriefId,
  loadAiSettings,
  saveAiSettings,
  clearAiApiKey,
} from './utils/storage';

function loadInitialSession() {
  const storageEnabled = isStorageAvailable();
  if (!storageEnabled) {
    return {
      storageEnabled: false,
      savedBriefs: [],
      activeBriefId: null,
      rawText: '',
      analysis: null,
      step: 'paste',
    };
  }
  const savedBriefs = loadSavedBriefs();
  const activeId = loadActiveBriefId();
  const active = activeId ? savedBriefs.find((b) => b.id === activeId) : null;
  if (active) {
    return {
      storageEnabled: true,
      savedBriefs,
      activeBriefId: active.id,
      rawText: active.rawText || active.analysis.original_request || '',
      analysis: active.analysis,
      step: active.step && active.step !== 'paste' ? active.step : 'review',
    };
  }
  return {
    storageEnabled: true,
    savedBriefs,
    activeBriefId: null,
    rawText: '',
    analysis: null,
    step: 'paste',
  };
}

export default function App() {
  const initialRef = useRef(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialSession();
  }
  const initial = initialRef.current;

  const [storageEnabled] = useState(initial.storageEnabled);
  const [savedBriefs, setSavedBriefs] = useState(initial.savedBriefs);
  const [activeBriefId, setActiveBriefId] = useState(initial.activeBriefId);
  const [step, setStep] = useState(initial.step); // 'paste' | 'review' | 'brief' | 'questions'
  const [rawText, setRawText] = useState(initial.rawText);
  const [validationError, setValidationError] = useState(null);
  const [analysis, setAnalysis] = useState(initial.analysis);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);
  const [aiSettings, setAiSettings] = useState(() => loadAiSettings());
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const skipNextAutosaveRef = useRef(Boolean(initial.analysis));

  const aiActive = Boolean(aiSettings.enabled && aiSettings.apiKey.trim());

  // Auto-save active analyzed brief & edits whenever analysis or step changes
  useEffect(() => {
    if (!analysis || !activeBriefId) return;
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    const res = saveBriefRecord({
      id: activeBriefId,
      title: deriveBriefLabel(analysis, rawText),
      rawText: analysis.original_request || rawText,
      step,
      analysis,
    });
    if (res.briefs) {
      setSavedBriefs(res.briefs);
    }
  }, [analysis, activeBriefId, step, rawText]);

  const showToast = useCallback((title, preview = '') => {
    setToast({ title, preview });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const copyToClipboard = useCallback(
    async (text, successTitle) => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const area = document.createElement('textarea');
          area.value = text;
          area.style.position = 'fixed';
          area.style.left = '-9999px';
          document.body.appendChild(area);
          area.focus();
          area.select();
          document.execCommand('copy');
          document.body.removeChild(area);
        }
        showToast(successTitle, text);
      } catch {
        showToast('Ready to copy (clipboard permission blocked)', text);
      }
    },
    [showToast]
  );

  // Run deterministic or Hybrid AI analysis on given text
  const runAnalysis = useCallback(
    async (textToAnalyze) => {
      setIsAnalyzing(true);
      try {
        const result = aiActive
          ? await analyzeWithAiAssist(textToAnalyze, aiSettings)
          : analyzeRequest(textToAnalyze);

        if (result.error) {
          setValidationError(result.error);
          setStep('paste');
          return false;
        }
        const enriched = {
          ...result,
          meta: {
            ...result.meta,
            turnCount: 1,
            revisionHistory: [],
          },
        };
        const nextId = createBriefId();
        setValidationError(null);
        setActiveBriefId(nextId);
        setAnalysis(enriched);
        setStep('review');

        if (enriched.meta.aiWarning) {
          showToast(enriched.meta.aiWarning);
        } else if (enriched.meta.aiUsed) {
          const demotedCount = enriched.meta.guardrailStats?.demoted || 0;
          showToast(
            `Hybrid AI (${enriched.meta.aiProvider}) complete${
              demotedCount > 0 ? ` — ${demotedCount} unverified claim(s) demoted` : ''
            }`
          );
        }
        return true;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [aiActive, aiSettings, showToast]
  );

  const handleSaveAiSettings = (next) => {
    setAiSettings(next);
    saveAiSettings(next);
    showToast(
      next.enabled && next.apiKey
        ? `Hybrid AI Assist enabled (${next.provider === 'openai' ? 'OpenAI' : 'Gemini'})`
        : 'AI Assist off — running offline deterministic rules'
    );
  };

  const handleClearAiKey = () => {
    clearAiApiKey();
    setAiSettings((prev) => ({ ...prev, enabled: false, apiKey: '' }));
    showToast('Stored API key cleared from this browser');
  };

  const handleReviewClick = () => {
    runAnalysis(rawText);
  };

  const handleSelectSample = (sample) => {
    setRawText(sample.text);
    setValidationError(null);
    if (sample.autoAnalyze) {
      runAnalysis(sample.text);
    }
  };

  const handleReset = () => {
    persistActiveBriefId(null);
    setActiveBriefId(null);
    setRawText('');
    setValidationError(null);
    setAnalysis(null);
    setStep('paste');
  };

  const handleLoadBrief = (id) => {
    const found = savedBriefs.find((b) => b.id === id);
    if (!found) return;
    skipNextAutosaveRef.current = true;
    persistActiveBriefId(found.id);
    setActiveBriefId(found.id);
    setRawText(found.rawText || found.analysis.original_request || '');
    setAnalysis(found.analysis);
    setValidationError(null);
    setStep(found.step && found.step !== 'paste' ? found.step : 'review');
    showToast(`Loaded brief: ${found.title}`);
  };

  const handleDeleteBrief = (id) => {
    const target = savedBriefs.find((b) => b.id === id);
    const res = deleteBriefRecord(id);
    setSavedBriefs(res.briefs);
    if (activeBriefId === id) {
      setActiveBriefId(null);
      setRawText('');
      setAnalysis(null);
      setValidationError(null);
      setStep('paste');
    }
    if (target) {
      showToast(`Deleted saved brief: ${target.title}`);
    }
  };

  const handleReconcileReply = (replyText) => {
    if (!analysis) return { error: { message: 'Analyze an initial client request first.' } };
    const result = reconcileFollowUpReply(analysis, replyText);
    if (result.error) return result;
    setAnalysis(result.analysis);
    setRawText(result.analysis.original_request);
    const { turnNumber, newlyConfirmed, resolvedConflicts } = result.revisionDiff;
    showToast(
      `Turn ${turnNumber} reconciled: +${newlyConfirmed.length} confirmed${
        resolvedConflicts.length > 0
          ? `, ${resolvedConflicts.length} conflict${resolvedConflicts.length > 1 ? 's' : ''} resolved`
          : ''
      }`
    );
    return { ok: true };
  };

  // Review View mutations (kept synchronized with Brief)
  const handleUpdateConfirmed = (id, newStatement) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const confirmed = prev.confirmed.map((c) =>
        c.id === id ? { ...c, statement: newStatement } : c
      );
      return {
        ...prev,
        confirmed,
        draft_brief: buildDraftBrief(confirmed, prev.unclear, prev.missing),
      };
    });
  };

  const handleRemoveConfirmed = (id) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const confirmed = prev.confirmed.filter((c) => c.id !== id);
      return {
        ...prev,
        confirmed,
        draft_brief: buildDraftBrief(confirmed, prev.unclear, prev.missing),
      };
    });
  };

  const handleUpdateUnclearNote = (id, note) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const unclear = prev.unclear.map((u) => (u.id === id ? { ...u, note } : u));
      return {
        ...prev,
        unclear,
        draft_brief: buildDraftBrief(prev.confirmed, unclear, prev.missing),
      };
    });
  };

  const handleRemoveUnclear = (id) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const unclear = prev.unclear.filter((u) => u.id !== id);
      return {
        ...prev,
        unclear,
        draft_brief: buildDraftBrief(prev.confirmed, unclear, prev.missing),
      };
    });
  };

  const handleResolveMissing = (id, answerText) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const missing = prev.missing.map((m) =>
        m.id === id
          ? { ...m, answer: answerText, status: answerText ? 'User confirmed' : TBC }
          : m
      );
      const nextBrief = buildDraftBrief(prev.confirmed, prev.unclear, missing);

      // Reflect answered missing field cleanly inside its primary brief slot
      const target = missing.find((m) => m.id === id);
      if (target && answerText) {
        if (target.field === 'Project Title') nextBrief.project_title = answerText;
        if (target.field === 'Budget') {
          nextBrief.constraints_and_dates =
            nextBrief.constraints_and_dates === TBC
              ? `• Budget: ${answerText}`
              : `${nextBrief.constraints_and_dates}\n• Budget: ${answerText}`;
        }
        if (target.field === 'Exact Deadline / Milestones') {
          nextBrief.constraints_and_dates =
            nextBrief.constraints_and_dates === TBC
              ? `• Deadline: ${answerText}`
              : `${nextBrief.constraints_and_dates}\n• Deadline: ${answerText}`;
        }
        if (target.field === 'Page Count / Scope Size') {
          nextBrief.confirmed_scope =
            nextBrief.confirmed_scope === TBC
              ? `• Scope size: ${answerText}`
              : `${nextBrief.confirmed_scope}\n• Scope size: ${answerText}`;
        }
        if (target.field === 'Core Features') {
          nextBrief.confirmed_scope =
            nextBrief.confirmed_scope === TBC
              ? `• Features: ${answerText}`
              : `${nextBrief.confirmed_scope}\n• Features: ${answerText}`;
        }
        if (target.field === 'Content Owner') {
          nextBrief.responsibilities = nextBrief.responsibilities.replace(
            `Content Owner: ${TBC}`,
            `Content Owner: ${answerText}`
          );
        }
        if (target.field === 'Final Approver') {
          nextBrief.responsibilities = nextBrief.responsibilities.replace(
            `Final Approver: ${TBC}`,
            `Final Approver: ${answerText}`
          );
        }
        if (target.field === 'Acceptance Criteria') {
          nextBrief.acceptance_criteria = `• ${answerText}`;
        }
      }

      return { ...prev, missing, draft_brief: nextBrief };
    });
  };

  // Brief View mutations
  const handleUpdateBriefField = (fieldKey, value) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        draft_brief: { ...prev.draft_brief, [fieldKey]: value },
      };
    });
  };

  const handleResetBrief = () => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        draft_brief: buildDraftBrief(prev.confirmed, prev.unclear, prev.missing),
      };
    });
    showToast('Brief synced from current Review findings');
  };

  // Deliverables mutations
  const handleToggleDeliverable = (id) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.map((d) =>
          d.id === id ? { ...d, checked: !d.checked } : d
        ),
      };
    });
  };

  const handleAddDeliverable = (title) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const newItem = {
        id: `deliv-user-${Date.now()}`,
        title,
        checked: false,
        status: 'user',
        evidence: null,
        source: 'user',
      };
      return { ...prev, deliverables: [...prev.deliverables, newItem] };
    });
  };

  const handleUpdateDeliverable = (id, title) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.map((d) => (d.id === id ? { ...d, title } : d)),
      };
    });
  };

  const handleDeleteDeliverable = (id) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        deliverables: prev.deliverables.filter((d) => d.id !== id),
      };
    });
  };

  // Client Questions mutations
  const handleToggleQuestion = (id) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        client_questions: prev.client_questions.map((q) =>
          q.id === id ? { ...q, included: q.included === false } : q
        ),
      };
    });
  };

  const handleUpdateQuestion = (id, text) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        client_questions: prev.client_questions.map((q) =>
          q.id === id ? { ...q, question: text } : q
        ),
      };
    });
  };

  const handleAddQuestion = (question, priority) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const newQ = {
        id: `q-custom-${Date.now()}`,
        priority,
        question,
        linkedType: 'Custom',
        linkedLabel: 'Added by team',
        linkedEvidence: null,
        included: true,
      };
      return { ...prev, client_questions: [...prev.client_questions, newQ] };
    });
  };

  const handleDeleteQuestion = (id) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        client_questions: prev.client_questions.filter((q) => q.id !== id),
      };
    });
  };

  // Copy & Print handlers
  const handleCopyBrief = () => {
    if (!analysis) return;
    copyToClipboard(formatBriefMarkdown(analysis), 'Brief copied as Markdown');
  };

  const handleCopyQuestions = () => {
    if (!analysis) return;
    copyToClipboard(
      formatQuestionsText(analysis.client_questions),
      'Client questions copied (WhatsApp / email ready)'
    );
  };

  const handleCopyChecklist = () => {
    if (!analysis) return;
    copyToClipboard(
      formatChecklistText(analysis.deliverables),
      'Deliverables checklist copied'
    );
  };

  const handleDownloadMarkdown = () => {
    if (!analysis) return;
    const result = downloadMarkdownBrief(analysis);
    if (result) {
      showToast(`Downloaded ${result.filename}`, result.markdown);
    }
  };

  const handlePrint = () => {
    exportPdfBrief();
  };

  const counts = analysis
    ? {
        totalFindings:
          analysis.confirmed.length + analysis.unclear.length + analysis.missing.length,
        deliverables: analysis.deliverables.length,
        questions: analysis.client_questions.length,
      }
    : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <Header
        onOpenHowItWorks={() => setIsModalOpen(true)}
        onOpenAiSettings={() => setIsAiSettingsOpen(true)}
        aiActive={aiActive}
        onReset={handleReset}
        hasAnalysis={Boolean(analysis)}
        savedBriefs={savedBriefs}
        activeBriefId={activeBriefId}
        onLoadBrief={handleLoadBrief}
        onDeleteBrief={handleDeleteBrief}
        storageEnabled={storageEnabled}
      />

      <StepIndicator
        activeStep={step}
        onStepChange={setStep}
        hasAnalysis={Boolean(analysis)}
        counts={counts}
      />

      {/* Screen Views (hidden during print) */}
      <div className="no-print pb-16">
        {step === 'paste' && (
          <PasteView
            rawText={rawText}
            onChangeText={setRawText}
            onReview={handleReviewClick}
            onSelectSample={handleSelectSample}
            validationError={validationError}
            onClearError={() => setValidationError(null)}
            hasAnalysis={Boolean(analysis)}
            onReturnToReview={() => setStep('review')}
            aiActive={aiActive}
            isAnalyzing={isAnalyzing}
            onOpenAiSettings={() => setIsAiSettingsOpen(true)}
          />
        )}

        {step === 'review' && analysis && (
          <ReviewView
            analysis={analysis}
            onUpdateConfirmed={handleUpdateConfirmed}
            onRemoveConfirmed={handleRemoveConfirmed}
            onUpdateUnclearNote={handleUpdateUnclearNote}
            onRemoveUnclear={handleRemoveUnclear}
            onResolveMissing={handleResolveMissing}
            onReconcileReply={handleReconcileReply}
            onGoToBrief={() => setStep('brief')}
            onEditSource={() => setStep('paste')}
          />
        )}

        {step === 'brief' && analysis && (
          <BriefView
            analysis={analysis}
            onUpdateBriefField={handleUpdateBriefField}
            onResetBrief={handleResetBrief}
            onToggleDeliverable={handleToggleDeliverable}
            onAddDeliverable={handleAddDeliverable}
            onUpdateDeliverable={handleUpdateDeliverable}
            onDeleteDeliverable={handleDeleteDeliverable}
            onCopyBrief={handleCopyBrief}
            onDownloadMarkdown={handleDownloadMarkdown}
            onCopyChecklist={handleCopyChecklist}
            onExportPdf={handlePrint}
            onPrint={handlePrint}
            onBackToReview={() => setStep('review')}
            onGoToQuestions={() => setStep('questions')}
          />
        )}

        {step === 'questions' && analysis && (
          <QuestionsView
            analysis={analysis}
            onToggleQuestion={handleToggleQuestion}
            onUpdateQuestion={handleUpdateQuestion}
            onAddQuestion={handleAddQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onCopyQuestions={handleCopyQuestions}
            onCopyBrief={handleCopyBrief}
            onPrint={handlePrint}
            onBackToBrief={() => setStep('brief')}
          />
        )}
      </div>

      {/* Print / Save as PDF clean executive document */}
      {analysis && (
        <article className="print-only mx-auto max-w-3xl space-y-6 text-slate-900">
          <header className="print-keep border-b-2 border-slate-900 pb-4">
            <h1 className="text-2xl font-bold tracking-tight">ClarityFlow Project Brief</h1>
            <p className="mt-1 text-xs text-slate-600">
              Clarity before code. Alignment before delivery. • Evidence-First / Zero Assumptions
            </p>
          </header>

          <section>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Original Client Request (Verbatim)
            </h2>
            <p className="mt-1 rounded border border-slate-200 bg-slate-50 p-3 text-sm italic">
              &ldquo;{analysis.original_request}&rdquo;
            </p>
          </section>

          <section className="space-y-3">
            {[
              ['1. Project Title', analysis.draft_brief.project_title],
              ['2. Project Objective', analysis.draft_brief.project_objective],
              ['3. Confirmed Scope', analysis.draft_brief.confirmed_scope],
              ['4. Constraints & Dates', analysis.draft_brief.constraints_and_dates],
              ['5. Responsibilities', analysis.draft_brief.responsibilities],
              ['6. Acceptance / Definition of Done', analysis.draft_brief.acceptance_criteria],
              ['7. Open Decisions', analysis.draft_brief.open_decisions],
            ].map(([label, val]) => (
              <div key={label} className="border-b border-slate-200 pb-2">
                <h3 className="text-xs font-bold text-slate-700">{label}</h3>
                <p className="mt-0.5 whitespace-pre-wrap text-sm">{val}</p>
              </div>
            ))}
          </section>

          <section>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Deliverables Checklist
            </h2>
            <ul className="mt-2 space-y-1 text-sm">
              {analysis.deliverables.map((d) => (
                <li key={d.id}>
                  [{d.checked ? 'x' : ' '}] {d.title}{' '}
                  <span className="text-xs text-slate-500">
                    ({d.evidence ? `quote: "${d.evidence}"` : d.status === 'user' ? 'added' : TBC})
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Prioritized Client Questions
            </h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
              {analysis.client_questions
                .filter((q) => q.included !== false)
                .map((q) => (
                  <li key={q.id}>
                    <strong>[{q.priority}]</strong> {q.question}
                  </li>
                ))}
            </ol>
          </section>
        </article>
      )}

      <AiSettingsModal
        isOpen={isAiSettingsOpen}
        onClose={() => setIsAiSettingsOpen(false)}
        settings={aiSettings}
        onSave={handleSaveAiSettings}
        onClearKey={handleClearAiKey}
        storageEnabled={storageEnabled}
      />

      <HowItWorksModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        guardrailStats={analysis?.meta?.guardrailStats || null}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
