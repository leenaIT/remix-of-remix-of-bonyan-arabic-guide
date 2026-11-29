import type { RegulatoryEngineResult } from './regulatory-engine';

const STORAGE_KEY = 'bunyan-active-regulatory-report';

export type StoredReportSnapshot = {
  savedAt: string;
  projectName: string;
  result: RegulatoryEngineResult;
};

export function saveActiveReportSnapshot(projectName: string, result: RegulatoryEngineResult) {
  if (typeof window === 'undefined') return;
  try {
    const payload: StoredReportSnapshot = { savedAt: new Date().toISOString(), projectName, result };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage quota or private mode; ignore silently.
  }
}

export function readActiveReportSnapshot(): StoredReportSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredReportSnapshot;
    if (!parsed?.result?.parcel?.number || !Array.isArray(parsed.result.requirements)) return null;
    return parsed;
  } catch {
    return null;
  }
}