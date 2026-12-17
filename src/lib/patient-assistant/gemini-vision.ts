import type { z } from 'zod';
import { getRawAiCredentials } from '@/lib/ai-credentials';
import {
  LAB_REPORT_SYSTEM_INSTRUCTION,
  LAB_REPORT_USER_PROMPT,
} from './prompts/labReport.prompt';
import {
  PRESCRIPTION_SYSTEM_INSTRUCTION,
  PRESCRIPTION_USER_PROMPT,
} from './prompts/prescription.prompt';
import { HEMATOSCAN_SYSTEM_INSTRUCTION } from './prompts/hematoscan.prompt';
import {
  RawLabReportExtractionSchema,
  RawPrescriptionExtractionSchema,
  type LabReportResult,
  type PrescriptionResult,
} from './schemas/medical.schema';
import {
  HEMATO_AI_JSON_SCHEMA,
  HematoAiAssessmentSchema,
  type HematoAiAssessment,
} from './schemas/hematoscan.schema';
import {
  applyLabReportGuardrails,
  applyPrescriptionGuardrails,
} from './guardrails.service';

export class PatientAssistantError extends Error {
  status: number;
  code: string;
  userMessageBn: string;

  constructor(status: number, code: string, message: string, userMessageBn: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.userMessageBn = userMessageBn;
  }
}

export interface InlineImage {
  buffer: Buffer;
  mimeType: string;
}

const FALLBACK_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
];

const MODEL_ATTEMPT_TIMEOUT_MS = 25000;

async function resolveGeminiConfig(): Promise<{ apiKey: string | null; models: string[] }> {
  const creds = await getRawAiCredentials().catch(() => null);
  const envKey = process.env.GEMINI_API_KEY?.trim() || '';
  const apiKey =
    creds?.provider === 'gemini' && creds.apiKey
      ? creds.apiKey
      : envKey || null;

  const primaryModel =
    creds?.provider === 'gemini' && creds.model
      ? creds.model
      : process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';

  const models = Array.from(new Set([primaryModel, ...FALLBACK_GEMINI_MODELS].filter(Boolean)));
  return { apiKey, models };
}

export async function isGeminiVisionConfigured(): Promise<boolean> {
  const { apiKey } = await resolveGeminiConfig();
  return Boolean(apiKey);
}

function stripMarkdownJsonFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function isRetryableStatus(status: number, message: string): boolean {
  if (status === 429 || status === 404 || status === 503 || status === 504) {
    return true;
  }
  return /429|quota|rate limit|resource_exhausted|404|503|high demand|not found|timeout|aborted/i.test(
    message
  );
}

async function callGeminiRestOnce(params: {
  apiKey: string;
  model: string;
  images: InlineImage[];
  systemInstruction: string;
  userPrompt: string;
  responseJsonSchema?: unknown;
}): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const parts = [
    ...params.images.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.buffer.toString('base64'),
      },
    })),
    { text: params.userPrompt },
  ];

  const body = {
    systemInstruction: {
      parts: [{ text: params.systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts,
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      ...(params.responseJsonSchema ? { responseJsonSchema: params.responseJsonSchema } : {}),
      temperature: 0.1,
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(MODEL_ATTEMPT_TIMEOUT_MS),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Gemini HTTP ${res.status}: ${errText}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  return text.trim();
}

async function extractStructuredFromImages<T>(params: {
  images: InlineImage[];
  systemInstruction: string;
  userPrompt: string;
  zodSchema: z.ZodType<T>;
  responseJsonSchema?: unknown;
}): Promise<{ data: T; modelUsed: string }> {
  const { apiKey, models } = await resolveGeminiConfig();
  if (!apiKey) {
    throw new PatientAssistantError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'GEMINI_API_KEY is not configured.',
      'সার্ভারে Gemini API কী কনফিগার করা নেই।'
    );
  }

  let lastErr: unknown;
  for (let i = 0; i < models.length; i += 1) {
    const modelName = models[i];
    try {
      const rawText = await callGeminiRestOnce({
        apiKey,
        model: modelName,
        images: params.images,
        systemInstruction: params.systemInstruction,
        userPrompt: params.userPrompt,
        responseJsonSchema: params.responseJsonSchema,
      });

      if (!rawText) {
        throw new PatientAssistantError(
          502,
          'GEMINI_EMPTY_RESPONSE',
          'Gemini returned an empty response.',
          'ছবিটি থেকে তথ্য পাওয়া যায়নি। অনুগ্রহ করে পরিষ্কার ছবি দিয়ে আবার চেষ্টা করুন।'
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(stripMarkdownJsonFence(rawText));
      } catch {
        throw new PatientAssistantError(
          502,
          'GEMINI_INVALID_JSON',
          'Gemini returned malformed JSON.',
          'তথ্য প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে পরিষ্কার ছবি দিয়ে আবার চেষ্টা করুন।'
        );
      }

      return {
        data: params.zodSchema.parse(parsedJson),
        modelUsed: modelName,
      };
    } catch (err) {
      if (err instanceof PatientAssistantError) throw err;
      lastErr = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const message = err instanceof Error ? err.message : String(err);
      const isTimeout =
        (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) ||
        /aborted|timeout/i.test(message);
      if ((isTimeout || isRetryableStatus(status, message)) && i < models.length - 1) {
        console.warn(`[PatientAssistant Gemini] "${modelName}" failed, trying "${models[i + 1]}".`);
        continue;
      }
      break;
    }
  }

  const status =
    typeof lastErr === 'object' && lastErr !== null && 'status' in lastErr
      ? Number((lastErr as { status?: unknown }).status)
      : 0;
  const message = lastErr instanceof Error ? lastErr.message : String(lastErr);

  if (status === 429 || /429|quota|rate limit/i.test(message)) {
    throw new PatientAssistantError(
      429,
      'GEMINI_RATE_LIMITED',
      'Gemini API rate limit exceeded.',
      'AI সার্ভিসের সীমা সাময়িকভাবে পূর্ণ হয়েছে। একটু পর আবার চেষ্টা করুন।'
    );
  }

  throw new PatientAssistantError(
    502,
    'GEMINI_UPSTREAM_ERROR',
    `Gemini processing failed: ${message}`,
    'ডকুমেন্ট বিশ্লেষণ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
  );
}

export async function decodePrescriptionImage(
  buffer: Buffer,
  mimeType: string
): Promise<PrescriptionResult> {
  const { data, modelUsed } = await extractStructuredFromImages({
    images: [{ buffer, mimeType }],
    systemInstruction: PRESCRIPTION_SYSTEM_INSTRUCTION,
    userPrompt: PRESCRIPTION_USER_PROMPT,
    zodSchema: RawPrescriptionExtractionSchema,
  });

  return applyPrescriptionGuardrails(data, modelUsed);
}

export async function decodeLabReportImage(
  buffer: Buffer,
  mimeType: string
): Promise<LabReportResult> {
  const { data, modelUsed } = await extractStructuredFromImages({
    images: [{ buffer, mimeType }],
    systemInstruction: LAB_REPORT_SYSTEM_INSTRUCTION,
    userPrompt: LAB_REPORT_USER_PROMPT,
    zodSchema: RawLabReportExtractionSchema,
  });

  return applyLabReportGuardrails(data, modelUsed);
}

export async function runHematoScanVisionAnalysis(params: {
  images: InlineImage[];
  userPrompt: string;
}): Promise<{ data: HematoAiAssessment; modelUsed: string }> {
  return extractStructuredFromImages({
    images: params.images,
    systemInstruction: HEMATOSCAN_SYSTEM_INSTRUCTION,
    userPrompt: params.userPrompt,
    zodSchema: HematoAiAssessmentSchema,
    responseJsonSchema: HEMATO_AI_JSON_SCHEMA,
  });
}
