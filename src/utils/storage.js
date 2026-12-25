import { TBC } from './analyzer.js';

const BRIEFS_KEY = 'clarityflow_saved_briefs_v1';
const ACTIVE_ID_KEY = 'clarityflow_active_brief_id_v1';
const AI_SETTINGS_KEY = 'clarityflow_ai_settings_v1';
const MAX_SAVED_BRIEFS = 25;

export const DEFAULT_AI_SETTINGS = {
  enabled: false,
  provider: 'gemini',
  apiKey: '',
  model: '',
};

export function loadAiSettings() {
  if (!isStorageAvailable()) return { ...DEFAULT_AI_SETTINGS };
  try {
    const raw = window.localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_AI_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_AI_SETTINGS };
    return {
      enabled: Boolean(parsed.enabled),
      provider: parsed.provider === 'openai' ? 'openai' : 'gemini',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
    };
  } catch {
    return { ...DEFAULT_AI_SETTINGS };
  }
}

export function saveAiSettings(settings) {
  if (!isStorageAvailable()) return false;
  try {
    const normalized = {
      enabled: Boolean(settings?.enabled),
      provider: settings?.provider === 'openai' ? 'openai' : 'gemini',
      apiKey: typeof settings?.apiKey === 'string' ? settings.apiKey.trim() : '',
      model: typeof settings?.model === 'string' ? settings.model.trim() : '',
    };
    window.localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function clearAiApiKey() {
  const current = loadAiSettings();
  return saveAiSettings({ ...current, enabled: false, apiKey: '' });
}

export function isStorageAvailable() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probeKey = '__clarityflow_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function deriveBriefLabel(analysis, rawText = '') {
  const title = analysis?.draft_brief?.project_title?.trim();
  if (title && title.toLowerCase() !== TBC.toLowerCase()) {
    return title.length > 48 ? `${title.slice(0, 45)}…` : title;
  }
  const source = (analysis?.original_request || rawText || '').trim().replace(/\s+/g, ' ');
  if (!source) return 'Untitled Request';
  return source.length > 48 ? `${source.slice(0, 45)}…` : source;
}

export function formatSavedTimestamp(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (diffMs < 60_000) return 'Just now';
    if (diffMs < 3_600_000) {
      const mins = Math.max(1, Math.floor(diffMs / 60_000));
      return `${mins}m ago`;
    }
    const isSameDay =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();
    const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (isSameDay) return `Today, ${timeStr}`;
    const dateStr = date.toLocaleDateString([], { day: 'numeric', month: 'short' });
    return `${dateStr}, ${timeStr}`;
  } catch {
    return '';
  }
}

export function loadSavedBriefs() {
  if (!isStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(BRIEFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && item.analysis)
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function loadActiveBriefId() {
  if (!isStorageAvailable()) return null;
  try {
    return window.localStorage.getItem(ACTIVE_ID_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveBriefId(id) {
  if (!isStorageAvailable()) return false;
  try {
    if (!id) {
      window.localStorage.removeItem(ACTIVE_ID_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_ID_KEY, id);
    }
    return true;
  } catch {
    return false;
  }
}

function writeBriefsList(list) {
  const capped = list.slice(0, MAX_SAVED_BRIEFS);
  try {
    window.localStorage.setItem(BRIEFS_KEY, JSON.stringify(capped));
    return { ok: true, briefs: capped };
  } catch {
    // Handle QuotaExceededError gracefully by trimming oldest entries once
    try {
      const trimmed = capped.slice(0, Math.max(1, Math.floor(capped.length / 2)));
      window.localStorage.setItem(BRIEFS_KEY, JSON.stringify(trimmed));
      return { ok: true, briefs: trimmed, trimmed: true };
    } catch {
      return { ok: false, briefs: loadSavedBriefs(), error: 'Storage quota or privacy restriction.' };
    }
  }
}

export function saveBriefRecord(record) {
  if (!record || !record.id || !record.analysis) {
    return { ok: false, briefs: loadSavedBriefs() };
  }
  const nowIso = new Date().toISOString();
  const existing = loadSavedBriefs();
  const prev = existing.find((b) => b.id === record.id);

  const normalized = {
    id: record.id,
    title: record.title || deriveBriefLabel(record.analysis, record.rawText),
    rawText: record.rawText ?? record.analysis.original_request ?? '',
    step: record.step || 'review',
    analysis: record.analysis,
    createdAt: prev?.createdAt || record.createdAt || nowIso,
    updatedAt: nowIso,
    turnCount: record.analysis?.meta?.turnCount || prev?.turnCount || 1,
  };

  const next = [normalized, ...existing.filter((b) => b.id !== record.id)];
  const result = writeBriefsList(next);
  if (result.ok) {
    setActiveBriefId(normalized.id);
  }
  return { ...result, savedRecord: normalized };
}

export function deleteBriefRecord(id) {
  const existing = loadSavedBriefs();
  const next = existing.filter((b) => b.id !== id);
  const result = writeBriefsList(next);
  if (loadActiveBriefId() === id) {
    setActiveBriefId(null);
  }
  return result;
}

export function createBriefId() {
  return `brief-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
