import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  formatAssistantErrorResponse,
  requirePatientAssistantAccess,
} from '@/lib/patient-assistant/api-auth';
import {
  screenHematology,
  type HematoScanImage,
} from '@/lib/patient-assistant/hematoscan.service';
import { THRESHOLDS_V1 } from '@/lib/patient-assistant/hematoscan/riskStratifier';
import { savePatientDecodedRecord } from '@/lib/patient-assistant/history-store';
import { HematoScanRequestSchema } from '@/lib/patient-assistant/schemas/hematoscan.schema';

const IMAGE_FIELD = /^(raw|calibrated)_(\d)$/;

export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      thresholds: THRESHOLDS_V1,
    },
  });
}

export async function POST(req: Request) {
  try {
    const auth = await requirePatientAssistantAccess();
    if (auth.errorResponse) return auth.errorResponse;

    const contentType = req.headers.get('content-type') || '';
    let rawPayload: unknown = {};
    const images: HematoScanImage[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const payloadField = formData.get('payload');
      if (typeof payloadField === 'string') {
        try {
          rawPayload = JSON.parse(payloadField);
        } catch {
          return NextResponse.json(
            {
              success: false,
              code: 'INVALID_PAYLOAD',
              error: 'Field payload must be valid JSON.',
              messageBn: 'অনুরোধের তথ্য সঠিক ফরম্যাটে নেই।',
            },
            { status: 400 }
          );
        }
      }

      for (const [key, value] of formData.entries()) {
        const match = IMAGE_FIELD.exec(key);
        if (!match || !(value instanceof File)) continue;
        if (!ALLOWED_IMAGE_MIME_TYPES.has(value.type) || value.size > MAX_IMAGE_BYTES) {
          continue;
        }
        const captureIndex = Number.parseInt(match[2], 10);
        const ab = await value.arrayBuffer();
        images.push({
          captureIndex,
          kind: match[1] as 'raw' | 'calibrated',
          buffer: Buffer.from(ab),
          mimeType: value.type === 'image/jpg' ? 'image/jpeg' : value.type || 'image/jpeg',
        });
      }
    } else {
      rawPayload = await req.json().catch(() => ({}));
    }

    const parsed = HematoScanRequestSchema.parse(rawPayload);
    const filteredImages = images.filter((img) => img.captureIndex < parsed.captures.length);

    const result = await screenHematology({
      captures: parsed.captures,
      symptoms: parsed.symptoms,
      images: filteredImages,
    });

    const url = new URL(req.url);
    if (!result.needsRetake && auth.user && url.searchParams.get('save') !== 'false') {
      await savePatientDecodedRecord({
        id: result.id,
        userId: auth.user.id,
        profileId: url.searchParams.get('profileId'),
        recordType: 'hematoscan',
        title: `HematoScan • ${result.riskLabelBn}`,
        summaryBn: result.voiceSummaryBn,
        payload: result,
      }).catch((err) => console.warn('[hematoscan] save skipped:', err));
    }

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          code: 'INVALID_SCREENING_INPUT',
          error: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
          messageBn: 'স্ক্রিনিংয়ের তথ্য সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।',
        },
        { status: 400 }
      );
    }
    return formatAssistantErrorResponse(err);
  }
}
