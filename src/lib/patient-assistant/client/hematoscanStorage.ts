import type { HematoScanResult } from './types';

const STORAGE_KEY = 'docmate_patient_hematoscan_history_v1';
const MAX_RECORDS = 15;

export interface SavedHematoSummary {
  id: string;
  screenedAt: string;
  overallTier: HematoScanResult['overallTier'];
  riskLabelBn: string;
  siteSummaryBn: string;
  metricValue: number;
  metricName: 'a*' | 'b*';
}

export function loadHematoHistory(): SavedHematoSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedHematoSummary[]) : [];
  } catch {
    return [];
  }
}

export function saveHematoSummary(result: HematoScanResult): SavedHematoSummary[] {
  if (typeof window === 'undefined' || result.needsRetake || result.sites.length === 0) {
    return loadHematoHistory();
  }
  const primary = result.sites[0];
  const entry: SavedHematoSummary = {
    id: result.id,
    screenedAt: result.screenedAt,
    overallTier: result.overallTier,
    riskLabelBn: result.riskLabelBn,
    siteSummaryBn: primary.siteLabelBn,
    metricValue: primary.value,
    metricName: primary.metric === 'a' ? 'a*' : 'b*',
  };

  const next = [entry, ...loadHematoHistory().filter((r) => r.id !== entry.id)].slice(
    0,
    MAX_RECORDS
  );
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}
