import { NextResponse } from 'next/server';
import {
  extractUploadedImage,
  formatAssistantErrorResponse,
  requirePatientAssistantAccess,
} from '@/lib/patient-assistant/api-auth';
import { decodePrescriptionImage } from '@/lib/patient-assistant/gemini-vision';
import {
  buildRecordMeta,
  savePatientDecodedRecord,
} from '@/lib/patient-assistant/history-store';

export async function POST(req: Request) {
  try {
    const auth = await requirePatientAssistantAccess();
    if (auth.errorResponse) return auth.errorResponse;

    const extracted = await extractUploadedImage(req, 'image');
    if ('errorResponse' in extracted) return extracted.errorResponse;

    const result = await decodePrescriptionImage(extracted.buffer, extracted.mimeType);

    const url = new URL(req.url);
    const shouldSave = url.searchParams.get('save') === 'true' || url.searchParams.get('save') === '1';
    if (shouldSave && auth.user) {
      const meta = buildRecordMeta(result);
      await savePatientDecodedRecord({
        id: result.id,
        userId: auth.user.id,
        profileId: url.searchParams.get('profileId'),
        recordType: 'prescription',
        title: meta.title,
        summaryBn: meta.summaryBn,
        payload: result,
      }).catch((err) => console.warn('[decode-prescription] save skipped:', err));
    }

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    return formatAssistantErrorResponse(err);
  }
}
