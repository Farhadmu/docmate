import { NextResponse } from 'next/server';
import {
  formatAssistantErrorResponse,
  requirePatientAssistantAccess,
} from '@/lib/patient-assistant/api-auth';
import {
  buildRecordMeta,
  deletePatientDecodedRecord,
  listPatientDecodedRecords,
  savePatientDecodedRecord,
} from '@/lib/patient-assistant/history-store';
import { DecodedDocumentResultSchema } from '@/lib/patient-assistant/schemas/medical.schema';

export async function GET(req: Request) {
  try {
    const auth = await requirePatientAssistantAccess();
    if (auth.errorResponse) return auth.errorResponse;
    if (!auth.user) return NextResponse.json({ success: true, data: [] });

    const url = new URL(req.url);
    const profileId = url.searchParams.get('profileId');
    try {
      const items = await listPatientDecodedRecords({
        userId: auth.user.id,
        profileId,
      });
      return NextResponse.json({ success: true, data: items });
    } catch (dbErr) {
      console.warn('[patient-assistant/history GET] DB fallback:', dbErr instanceof Error ? dbErr.message : dbErr);
      return NextResponse.json({ success: true, data: [], dbOffline: true });
    }
  } catch (err) {
    return formatAssistantErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requirePatientAssistantAccess();
    if (auth.errorResponse) return auth.errorResponse;
    if (!auth.user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const url = new URL(req.url);
    const profileId = url.searchParams.get('profileId') || (typeof body?.profileId === 'string' ? body.profileId : null);

    const parsed = DecodedDocumentResultSchema.safeParse(body?.record ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          code: 'INVALID_RECORD',
          error: 'Invalid decoded document payload',
          messageBn: 'রেকর্ডের তথ্য সঠিক ফরম্যাটে নেই।',
        },
        { status: 400 }
      );
    }

    const record = parsed.data;
    const meta = buildRecordMeta(record);

    try {
      await savePatientDecodedRecord({
        id: record.id,
        userId: auth.user.id,
        profileId,
        recordType: record.documentType,
        title: meta.title,
        summaryBn: meta.summaryBn,
        payload: record,
      });
      return NextResponse.json({ success: true, id: record.id }, { status: 201 });
    } catch (dbErr) {
      console.warn('[patient-assistant/history POST] DB fallback:', dbErr instanceof Error ? dbErr.message : dbErr);
      return NextResponse.json({ success: true, id: record.id, dbOffline: true }, { status: 201 });
    }
  } catch (err) {
    return formatAssistantErrorResponse(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requirePatientAssistantAccess();
    if (auth.errorResponse) return auth.errorResponse;
    if (!auth.user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const url = new URL(req.url);
    const id = url.searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing id parameter' },
        { status: 400 }
      );
    }

    try {
      const deleted = await deletePatientDecodedRecord({
        id,
        userId: auth.user.id,
      });
      return NextResponse.json({ success: true, deleted });
    } catch (dbErr) {
      console.warn('[patient-assistant/history DELETE] DB fallback:', dbErr instanceof Error ? dbErr.message : dbErr);
      return NextResponse.json({ success: true, deleted: false, dbOffline: true });
    }
  } catch (err) {
    return formatAssistantErrorResponse(err);
  }
}
