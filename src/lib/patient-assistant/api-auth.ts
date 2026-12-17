import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { canUse } from '@/lib/permissions';
import { PatientAssistantError } from './gemini-vision';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export async function requirePatientAssistantAccess() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          error: 'Authentication required',
          messageBn: 'লগইন করা প্রয়োজন। অনুগ্রহ করে আবার সাইন ইন করুন।',
        },
        { status: 401 }
      ),
    };
  }

  if (user.role !== 'doctor' && user.role !== 'super_admin') {
    const perm = await canUse(user, 'patient.portal');
    const allowOfflineDemo =
      process.env.DOCMATE_DEMO_MODE === 'true' &&
      user.role === 'patient' &&
      perm.reason === 'permission_check_error';
    if (!perm.allowed && !allowOfflineDemo) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          {
            error: `Access denied: ${perm.reason}`,
            messageBn: 'এই ফিচারটি ব্যবহারের অনুমতি নেই।',
          },
          { status: 403 }
        ),
      };
    }
  }

  return { user, errorResponse: null };
}

export async function extractUploadedImage(
  req: Request,
  fieldName: string = 'image'
): Promise<{ buffer: Buffer; mimeType: string } | { errorResponse: NextResponse }> {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Invalid multipart/form-data payload',
          messageBn: 'ছবি পাঠানোর ফরম্যাট সঠিক নয়।',
        },
        { status: 400 }
      ),
    };
  }

  const entry = formData.get(fieldName);
  if (!(entry instanceof File)) {
    return {
      errorResponse: NextResponse.json(
        {
          error: `Missing image file field "${fieldName}"`,
          messageBn: 'অনুগ্রহ করে একটি পরিষ্কার ছবি আপলোড করুন।',
        },
        { status: 400 }
      ),
    };
  }

  const mimeType = entry.type === 'image/jpg' ? 'image/jpeg' : entry.type;
  if (!ALLOWED_IMAGE_MIME_TYPES.has(entry.type)) {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Unsupported file type. Upload JPEG, PNG, or WEBP.',
          messageBn: 'শুধুমাত্র JPG, PNG অথবা WEBP ছবি আপলোড করা যাবে।',
        },
        { status: 400 }
      ),
    };
  }

  if (entry.size <= 0 || entry.size > MAX_IMAGE_BYTES) {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Image size must be between 1 byte and 10 MB.',
          messageBn: 'ছবির আকার সর্বোচ্চ ১০ মেগাবাইটের মধ্যে হতে হবে।',
        },
        { status: 413 }
      ),
    };
  }

  const arrayBuffer = await entry.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    mimeType: mimeType || 'image/jpeg',
  };
}

export function formatAssistantErrorResponse(err: unknown) {
  if (err instanceof PatientAssistantError) {
    return NextResponse.json(
      {
        success: false,
        code: err.code,
        error: err.message,
        messageBn: err.userMessageBn,
      },
      { status: err.status }
    );
  }
  console.error('[PatientAssistant API Error]', err);
  return NextResponse.json(
    {
      success: false,
      code: 'INTERNAL_ERROR',
      error: err instanceof Error ? err.message : 'Internal server error',
      messageBn: 'সার্ভারে সাময়িক সমস্যা হয়েছে। একটু পর আবার চেষ্টা করুন।',
    },
    { status: 500 }
  );
}
