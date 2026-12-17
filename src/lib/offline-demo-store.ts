import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AnalysisOutput } from '@/types';
import type { ScoredChunk } from './retrieval';

export interface OfflineCaseRecord {
  id: string;
  doctorId: string;
  profileId: string | null;
  patientCode: string;
  status: string;
  structuredInput: Record<string, unknown>;
  confirmedDiagnosis: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OfflineAnalysisRecord {
  id: string;
  caseId: string;
  round: number;
  output: AnalysisOutput;
  model: string;
  tokens: number;
  createdAt: Date;
}

const g = globalThis as unknown as {
  __docmateOfflineCases?: Map<string, OfflineCaseRecord>;
  __docmateOfflineAnalyses?: Map<string, OfflineAnalysisRecord[]>;
  __docmateOfflineChunks?: ScoredChunk[];
};

export function getOfflineCasesMap(): Map<string, OfflineCaseRecord> {
  if (!g.__docmateOfflineCases) {
    g.__docmateOfflineCases = new Map();
  }
  return g.__docmateOfflineCases;
}

export function getOfflineAnalysesMap(): Map<string, OfflineAnalysisRecord[]> {
  if (!g.__docmateOfflineAnalyses) {
    g.__docmateOfflineAnalyses = new Map();
  }
  return g.__docmateOfflineAnalyses;
}

export function isDbConnectionError(err: unknown): boolean {
  const seen = new Set<unknown>();
  let cur: unknown = err;
  while (cur && typeof cur === 'object' && !seen.has(cur)) {
    seen.add(cur);
    const rec = cur as { message?: unknown; code?: unknown; cause?: unknown; errors?: unknown[] };
    const msg = typeof rec.message === 'string' ? rec.message : '';
    const code = typeof rec.code === 'string' ? rec.code : '';
    if (
      /ECONNREFUSED|ETIMEDOUT|ENOTFOUND|Connection terminated|timeout|AggregateError/i.test(
        `${code} ${msg}`
      )
    ) {
      return true;
    }
    if (Array.isArray(rec.errors)) {
      for (const inner of rec.errors) {
        if (isDbConnectionError(inner)) return true;
      }
    }
    cur = rec.cause;
  }
  return false;
}

function stableUuid(seed: string): string {
  const h = crypto.createHash('sha256').update(seed).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Loads real closed-library guideline chunks directly from `data/library/*.md`
 * for offline/resilient demo execution when PostgreSQL is unreachable.
 */
export function loadOfflineLibraryChunks(): ScoredChunk[] {
  if (g.__docmateOfflineChunks) return g.__docmateOfflineChunks;

  const libraryDir = path.join(process.cwd(), 'data', 'library');
  if (!fs.existsSync(libraryDir)) {
    g.__docmateOfflineChunks = [];
    return [];
  }

  const files = fs.readdirSync(libraryDir).filter((f) => f.endsWith('.md')).sort();
  const chunks: ScoredChunk[] = [];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(libraryDir, file), 'utf8');
    const titleMatch = raw.match(/\*\*Source Title\*\*:\s*(.+)/i);
    const yearMatch = raw.match(/\*\*Publication Year\*\*:\s*(\d{4})/i);
    const evMatch = raw.match(/\*\*Evidence Level\*\*:\s*([^\r\n]+)/i);

    const sourceId = stableUuid(`source:${file}`);
    const sourceTitle = titleMatch ? titleMatch[1].trim() : file.replace(/\.md$/, '');
    const sourceYear = yearMatch ? Number.parseInt(yearMatch[1], 10) : 2024;
    const evidenceRaw = evMatch ? evMatch[1].trim() : 'Ia';
    const validEvidenceLevels = new Set(['Ia', 'Ib', 'IIa', 'IIb', 'III', 'IV']);
    const evidenceLevel = (validEvidenceLevels.has(evidenceRaw) ? evidenceRaw : 'Ia') as ScoredChunk['evidence_level'];

    const sections = raw.split(/\r?\n###\s+/);
    sections.forEach((block, idx) => {
      if (idx === 0) return;
      const lines = block.split(/\r?\n/);
      const sectionTitle = lines[0].trim();
      const body = lines.slice(1).join('\n').trim();
      if (!body) return;

      chunks.push({
        id: stableUuid(`chunk:${file}:${idx}`),
        source_id: sourceId,
        source_title: sourceTitle,
        source_year: sourceYear,
        page: idx,
        section: sectionTitle,
        headingPath: sectionTitle,
        sourceVersionId: sourceId,
        ordinal: idx,
        contentHash: crypto.createHash('sha256').update(body).digest('hex'),
        text: body,
        evidence_level: evidenceLevel,
        created_at: new Date().toISOString(),
        rrfScore: 0,
      });
    });
  }

  g.__docmateOfflineChunks = chunks;
  return chunks;
}

export function searchOfflineLibrary(query: string, limit = 12): ScoredChunk[] {
  const all = loadOfflineLibraryChunks();
  const terms = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  if (terms.length === 0) return all.slice(0, limit);

  const scored = all
    .map((chunk) => {
      const hay = `${chunk.source_title} ${chunk.section} ${chunk.text}`.toLowerCase();
      let hits = 0;
      for (const term of terms) {
        if (hay.includes(term)) hits += 1;
      }
      return { ...chunk, rrfScore: hits / terms.length, textScore: hits };
    })
    .filter((c) => c.rrfScore > 0)
    .sort((a, b) => b.rrfScore - a.rrfScore);

  return (scored.length > 0 ? scored : all).slice(0, limit);
}
