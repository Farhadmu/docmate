import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { patientDecodedRecords } from '@/db/schema';
import type { DecodedDocumentResult } from './schemas/medical.schema';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function safeUuid(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

export interface PatientAssistantHistoryItem {
  id: string;
  recordType: 'prescription' | 'lab_report' | 'hematoscan';
  title: string;
  summaryBn: string;
  createdAt: string;
  profileId: string | null;
  payload: unknown;
}

export function buildRecordMeta(record: DecodedDocumentResult): {
  title: string;
  summaryBn: string;
} {
  if (record.documentType === 'prescription') {
    const firstMed = record.medicines[0]?.name || 'প্রেসক্রিপশন';
    return {
      title:
        record.medicines.length > 1
          ? `${firstMed} (+${record.medicines.length - 1})`
          : firstMed,
      summaryBn: record.voiceSummaryBn || `${record.medicines.length}টি ওষুধ`,
    };
  }
  return {
    title: record.reportCategory || 'ল্যাব রিপোর্ট',
    summaryBn: record.overallSummaryBn || record.voiceSummaryBn || '',
  };
}

export async function savePatientDecodedRecord(params: {
  id: string;
  userId: string;
  profileId?: string | null;
  recordType: 'prescription' | 'lab_report' | 'hematoscan';
  title: string;
  summaryBn: string;
  payload: unknown;
}): Promise<void> {
  const validProfileId = safeUuid(params.profileId);
  await db
    .insert(patientDecodedRecords)
    .values({
      id: params.id,
      userId: params.userId,
      profileId: validProfileId,
      recordType: params.recordType,
      title: params.title.slice(0, 200),
      summaryBn: params.summaryBn,
      payload: params.payload,
    })
    .onConflictDoUpdate({
      target: patientDecodedRecords.id,
      set: {
        title: params.title.slice(0, 200),
        summaryBn: params.summaryBn,
        payload: params.payload,
      },
    });
}

export async function listPatientDecodedRecords(params: {
  userId: string;
  profileId?: string | null;
  limit?: number;
}): Promise<PatientAssistantHistoryItem[]> {
  const validProfileId = safeUuid(params.profileId);
  const whereClause = validProfileId
    ? and(
        eq(patientDecodedRecords.userId, params.userId),
        eq(patientDecodedRecords.profileId, validProfileId)
      )
    : eq(patientDecodedRecords.userId, params.userId);

  const rows = await db
    .select()
    .from(patientDecodedRecords)
    .where(whereClause)
    .orderBy(desc(patientDecodedRecords.createdAt))
    .limit(params.limit ?? 30);

  return rows.map((r) => ({
    id: r.id,
    recordType: r.recordType as PatientAssistantHistoryItem['recordType'],
    title: r.title,
    summaryBn: r.summaryBn,
    createdAt: r.createdAt.toISOString(),
    profileId: r.profileId,
    payload: r.payload,
  }));
}

export async function deletePatientDecodedRecord(params: {
  id: string;
  userId: string;
}): Promise<boolean> {
  const deleted = await db
    .delete(patientDecodedRecords)
    .where(
      and(
        eq(patientDecodedRecords.id, params.id),
        eq(patientDecodedRecords.userId, params.userId)
      )
    )
    .returning({ id: patientDecodedRecords.id });
  return deleted.length > 0;
}
