import type {
  DecodedDocumentResult,
  HematoScanResult,
  HematoSymptoms,
  HistoryListItem,
  LabReportResult,
  PrescriptionResult,
  ProcessedCapture,
} from './types';

export class UserCancelledError extends Error {
  constructor() {
    super('অনুরোধ বাতিল করা হয়েছে।');
    this.name = 'UserCancelledError';
  }
}

function getReadableErrorMessage(data: unknown, fallback: string): string {
  if (typeof data === 'object' && data !== null) {
    const payload = data as { messageBn?: unknown; error?: unknown };
    if (typeof payload.messageBn === 'string' && payload.messageBn.trim()) {
      return payload.messageBn;
    }
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error;
    }
  }
  return fallback;
}

export async function decodePrescription(
  file: File,
  save = true,
  profileId?: string,
  signal?: AbortSignal
): Promise<PrescriptionResult> {
  const formData = new FormData();
  formData.append('image', file);
  const qs = new URLSearchParams({ save: String(save) });
  if (profileId) qs.set('profileId', profileId);

  try {
    const res = await fetch(`/api/patient/assistant/decode-prescription?${qs.toString()}`, {
      method: 'POST',
      body: formData,
      credentials: 'same-origin',
      signal,
    });
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: PrescriptionResult;
    } | null;

    if (!res.ok || !json?.success || !json.data) {
      throw new Error(
        getReadableErrorMessage(json, 'প্রেসক্রিপশন ডিকোড করা যায়নি। পরিষ্কার ছবি দিয়ে আবার চেষ্টা করুন।')
      );
    }
    return json.data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new UserCancelledError();
    }
    throw err;
  }
}

export async function decodeLabReport(
  file: File,
  save = true,
  profileId?: string,
  signal?: AbortSignal
): Promise<LabReportResult> {
  const formData = new FormData();
  formData.append('image', file);
  const qs = new URLSearchParams({ save: String(save) });
  if (profileId) qs.set('profileId', profileId);

  try {
    const res = await fetch(`/api/patient/assistant/decode-lab?${qs.toString()}`, {
      method: 'POST',
      body: formData,
      credentials: 'same-origin',
      signal,
    });
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: LabReportResult;
    } | null;

    if (!res.ok || !json?.success || !json.data) {
      throw new Error(
        getReadableErrorMessage(json, 'ল্যাব রিপোর্ট বিশ্লেষণ করা যায়নি। পরিষ্কার ছবি দিয়ে আবার চেষ্টা করুন।')
      );
    }
    return json.data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new UserCancelledError();
    }
    throw err;
  }
}

export async function screenHematology(params: {
  captures: ProcessedCapture[];
  symptoms: HematoSymptoms;
  profileId?: string;
  signal?: AbortSignal;
}): Promise<HematoScanResult> {
  const formData = new FormData();
  formData.append(
    'payload',
    JSON.stringify({
      captures: params.captures.map((c) => c.input),
      symptoms: params.symptoms,
    })
  );
  params.captures.forEach((c, index) => {
    formData.append(`raw_${index}`, c.rawRoiBlob, `raw_${index}.jpg`);
    formData.append(`calibrated_${index}`, c.calibratedRoiBlob, `calibrated_${index}.jpg`);
  });

  const qs = new URLSearchParams();
  if (params.profileId) qs.set('profileId', params.profileId);

  try {
    const res = await fetch(`/api/patient/assistant/hematoscan?${qs.toString()}`, {
      method: 'POST',
      body: formData,
      credentials: 'same-origin',
      signal: params.signal,
    });
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: HematoScanResult;
    } | null;

    if (!res.ok || !json?.success || !json.data) {
      throw new Error(
        getReadableErrorMessage(json, 'হেমাটোস্ক্যান বিশ্লেষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।')
      );
    }
    return json.data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new UserCancelledError();
    }
    throw err;
  }
}

export async function fetchBackendHistory(profileId?: string): Promise<HistoryListItem[]> {
  try {
    const qs = profileId ? `?profileId=${encodeURIComponent(profileId)}` : '';
    const res = await fetch(`/api/patient/assistant/history${qs}`, {
      credentials: 'same-origin',
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      success?: boolean;
      data?: Array<{
        id: string;
        recordType: string;
        title: string;
        summaryBn: string;
        createdAt: string;
        payload: unknown;
      }>;
    };
    if (!json.success || !Array.isArray(json.data)) return [];
    return json.data
      .filter((item) => item.recordType === 'prescription' || item.recordType === 'lab_report')
      .map((item) => {
        const record = item.payload as DecodedDocumentResult;
        return {
          id: item.id,
          documentType: item.recordType as 'prescription' | 'lab_report',
          title: item.title,
          createdAt: item.createdAt,
          hasLowConfidenceItems: Boolean(record?.hasLowConfidenceItems),
          summaryText: item.summaryBn,
          record,
        };
      });
  } catch {
    return [];
  }
}

export async function saveBackendHistory(
  record: DecodedDocumentResult,
  profileId?: string
): Promise<void> {
  try {
    await fetch('/api/patient/assistant/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ record, profileId }),
    });
  } catch {
    // Non-blocking
  }
}

export async function deleteBackendHistory(id: string): Promise<void> {
  try {
    await fetch(`/api/patient/assistant/history?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
  } catch {
    // Non-blocking
  }
}

export async function fetchBanglaAudioBlob(text: string): Promise<Blob> {
  const res = await fetch('/api/patient/assistant/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => null)) as unknown;
    throw new Error(getReadableErrorMessage(errJson, 'বাংলা অডিও তৈরি করা যায়নি।'));
  }

  return res.blob();
}
