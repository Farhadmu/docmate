import { NextResponse } from 'next/server';
import { Readable } from 'node:stream';
import { z } from 'zod';
import {
  formatAssistantErrorResponse,
  requirePatientAssistantAccess,
} from '@/lib/patient-assistant/api-auth';

const SpeakSchema = z.object({
  text: z.string().trim().min(1).max(1800),
});

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function POST(req: Request) {
  try {
    const auth = await requirePatientAssistantAccess();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const parsed = SpeakSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Text is required', messageBn: 'শোনার জন্য কোনো টেক্সট পাওয়া যায়নি।' },
        { status: 400 }
      );
    }

    const { text } = parsed.data;

    // Primary: Edge Neural TTS (Bangla female voice)
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { MsEdgeTTS, OUTPUT_FORMAT } = (await import('msedge-tts' as any)) as any;
      const tts = new MsEdgeTTS();
      await tts.setMetadata('bn-BD-NabanitaNeural', OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate: '+0%', pitch: '+0Hz' });
      const buffer = await streamToBuffer(audioStream as Readable);

      if (buffer.length > 0) {
        return new Response(new Uint8Array(buffer), {
          headers: {
            'Content-Type': 'audio/mpeg',
            'X-TTS-Provider': 'msedge-bn',
            'Cache-Control': 'private, max-age=3600',
          },
        });
      }
    } catch (edgeErr) {
      console.warn('[patient-assistant/tts] Edge TTS fallback:', edgeErr instanceof Error ? edgeErr.message : edgeErr);
    }

    // Fallback: Google Translate TTS Bangla chunks
    const snippet = text.slice(0, 180);
    const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=bn&q=${encodeURIComponent(snippet)}`;
    const gtRes = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(8000),
    });

    if (gtRes.ok) {
      const ab = await gtRes.arrayBuffer();
      return new Response(ab, {
        headers: {
          'Content-Type': 'audio/mpeg',
          'X-TTS-Provider': 'google-translate-bn',
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }

    return NextResponse.json(
      { error: 'TTS unavailable', messageBn: 'সার্ভার অডিও তৈরি করা যায়নি।' },
      { status: 503 }
    );
  } catch (err) {
    return formatAssistantErrorResponse(err);
  }
}
