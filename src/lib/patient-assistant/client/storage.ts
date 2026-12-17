import type { DecodedDocumentResult, HistoryListItem } from './types';

const STORAGE_KEY = 'docmate_patient_decoded_history_v1';

function buildLocalTitle(record: DecodedDocumentResult): string {
  if (record.documentType === 'prescription') {
    const names = record.medicines
      .slice(0, 2)
      .map((m) => m.name)
      .filter(Boolean);
    return names.length > 0
      ? `প্রেসক্রিপশন: ${names.join(', ')}${record.medicines.length > 2 ? '...' : ''}`
      : 'প্রেসক্রিপশন ডিকোড';
  }
  return `ল্যাব রিপোর্ট: ${record.reportCategory}`;
}

export function loadLocalHistory(): HistoryListItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryListItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalHistory(record: DecodedDocumentResult): HistoryListItem {
  const item: HistoryListItem = {
    id: record.id,
    documentType: record.documentType,
    title: buildLocalTitle(record),
    createdAt: record.createdAt,
    hasLowConfidenceItems: record.hasLowConfidenceItems,
    summaryText: record.voiceSummaryBn,
    record,
  };

  if (typeof window === 'undefined') return item;

  try {
    const existing = loadLocalHistory().filter((x) => x.id !== item.id);
    const updated = [item, ...existing].slice(0, 30);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors
  }

  return item;
}

export function deleteLocalHistory(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const updated = loadLocalHistory().filter((x) => x.id !== id);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
}

export function mergeHistories(
  backendItems: HistoryListItem[],
  localItems: HistoryListItem[]
): HistoryListItem[] {
  const map = new Map<string, HistoryListItem>();
  for (const item of localItems) {
    map.set(item.id, item);
  }
  for (const item of backendItems) {
    map.set(item.id, item);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
