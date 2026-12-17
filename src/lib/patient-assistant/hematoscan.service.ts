import crypto from 'node:crypto';
import { buildHematoScanUserPrompt } from './prompts/hematoscan.prompt';
import {
  HEMATOSCAN_DISCLAIMER_BN,
  HEMATOSCAN_DISCLAIMER_EN,
  type CaptureInput,
  type HematoAiAssessment,
  type HematoScanResult,
  type HematoSymptoms,
} from './schemas/hematoscan.schema';
import {
  isGeminiVisionConfigured,
  runHematoScanVisionAnalysis,
} from './gemini-vision';
import {
  buildGuidance,
  buildVoiceSummaryBn,
  HELPLINES,
} from './hematoscan/guidanceContent';
import {
  evaluateQualityGate,
  RISK_LABEL_BN,
  stratifyRisk,
  THRESHOLDS_V1,
} from './hematoscan/riskStratifier';

export interface HematoScanImage {
  captureIndex: number;
  kind: 'raw' | 'calibrated';
  buffer: Buffer;
  mimeType: string;
}

export interface HematoScanPipelineInput {
  captures: CaptureInput[];
  symptoms: HematoSymptoms;
  images: HematoScanImage[];
}

export interface HematoScanDeps {
  runCloudAi?: typeof runHematoScanVisionAnalysis;
  cloudAvailable?: () => Promise<boolean> | boolean;
}

const RETAKE_LABEL_BN = 'ছবি পরিষ্কার নয় — পুনরায় তুলুন';

function orderedImages(images: HematoScanImage[]): HematoScanImage[] {
  return [...images].sort((a, b) =>
    a.captureIndex !== b.captureIndex
      ? a.captureIndex - b.captureIndex
      : a.kind === 'raw'
        ? -1
        : 1
  );
}

function buildRetakeResult(params: {
  base: Pick<HematoScanResult, 'id' | 'screenedAt' | 'symptoms'>;
  reasonsBn: string[];
  aiProviderUsed: HematoScanResult['aiProviderUsed'];
  aiModelUsed?: string;
}): HematoScanResult {
  const message = params.reasonsBn.join(' ');
  return {
    ...params.base,
    needsRetake: true,
    retakeReasonsBn: params.reasonsBn,
    retakeMessageBn: message,
    sites: [],
    anemiaTier: null,
    jaundiceTier: null,
    overallTier: 'YELLOW',
    riskLabelBn: RETAKE_LABEL_BN,
    reasonsBn: [],
    lowConfidence: false,
    aiProviderUsed: params.aiProviderUsed,
    ...(params.aiModelUsed ? { aiModelUsed: params.aiModelUsed } : {}),
    aiEscalated: false,
    guidance: {
      cards: [],
      referral: {
        levelBn: 'পুনরায় ছবি তুলুন',
        actionBn: 'পরামর্শ অনুযায়ী ভালো আলোতে আবার ছবি তুলুন।',
        testsBn: [],
        helplines: HELPLINES,
      },
    },
    voiceSummaryBn: `${RETAKE_LABEL_BN}। ${message}`,
    thresholdsVersion: THRESHOLDS_V1.version,
    disclaimerBn: HEMATOSCAN_DISCLAIMER_BN,
    disclaimerEn: HEMATOSCAN_DISCLAIMER_EN,
  };
}

function aiRetakeReasons(ai: HematoAiAssessment, captureCount: number): string[] {
  const reasons: string[] = [];
  for (const c of ai.captures) {
    if (c.captureIndex < 0 || c.captureIndex >= captureCount) continue;
    const failed = !c.siteVisible || !c.siteMatches || c.isBlurry || c.hasGlare;
    if (!failed) continue;
    if (c.retakeGuidanceBn.trim()) {
      reasons.push(c.retakeGuidanceBn.trim());
    } else if (!c.siteVisible || !c.siteMatches) {
      reasons.push('লক্ষ্য বক্সে নির্বাচিত অংশটি (চোখের পাতা/নখ/চোখের সাদা অংশ) পরিষ্কার দেখা যাচ্ছে না।');
    } else if (c.isBlurry) {
      reasons.push('AI যাচাইয়ে ছবি ঝাপসা পাওয়া গেছে — ফোন স্থির রেখে আবার তুলুন।');
    } else {
      reasons.push('AI যাচাইয়ে আলোর প্রতিফলন পাওয়া গেছে — ফ্ল্যাশ বন্ধ করে আবার তুলুন।');
    }
  }
  return Array.from(new Set(reasons));
}

export async function screenHematology(
  input: HematoScanPipelineInput,
  deps: HematoScanDeps = {}
): Promise<HematoScanResult> {
  const runCloudAi = deps.runCloudAi ?? runHematoScanVisionAnalysis;
  const cloudAvailable = deps.cloudAvailable ?? isGeminiVisionConfigured;

  const base = {
    id: `hematoscan-${crypto.randomUUID()}`,
    screenedAt: new Date().toISOString(),
    symptoms: input.symptoms,
  };

  const gate = evaluateQualityGate(input.captures);
  if (!gate.passed) {
    return buildRetakeResult({ base, reasonsBn: gate.reasonsBn, aiProviderUsed: 'none' });
  }

  let aiAssessment: HematoAiAssessment | undefined;
  let aiProviderUsed: HematoScanResult['aiProviderUsed'] = 'none';
  let aiModelUsed: string | undefined;
  let aiStatusNoteBn: string | undefined;

  const images = orderedImages(input.images);
  if (images.length === 0) {
    aiStatusNoteBn = 'ছবি পাঠানো হয়নি — শুধুমাত্র রং-পরিমাপের ভিত্তিতে ফলাফল দেখানো হচ্ছে।';
  } else {
    const userPrompt = buildHematoScanUserPrompt({
      captures: input.captures,
      symptoms: input.symptoms,
      imagesAttached: true,
    });

    if (await cloudAvailable()) {
      try {
        const out = await runCloudAi({
          images: images.map((img) => ({ buffer: img.buffer, mimeType: img.mimeType })),
          userPrompt,
        });
        aiAssessment = out.data;
        aiProviderUsed = 'gemini';
        aiModelUsed = out.modelUsed;
      } catch (err) {
        console.warn('[HematoScan] Gemini analysis failed:', err instanceof Error ? err.message : err);
        aiStatusNoteBn =
          'ক্লাউড AI থেকে উত্তর পাওয়া যায়নি; শুধুমাত্র যাচাইকৃত রং-পরিমাপ রুল ব্যবহার করা হয়েছে।';
      }
    } else {
      aiStatusNoteBn =
        'Gemini API কনফিগার করা নেই; শুধুমাত্র যাচাইকৃত রং-পরিমাপ রুল ব্যবহার করা হয়েছে।';
    }
  }

  if (aiAssessment) {
    const reasons = aiRetakeReasons(aiAssessment, input.captures.length);
    if (reasons.length > 0) {
      return buildRetakeResult({ base, reasonsBn: reasons, aiProviderUsed, aiModelUsed });
    }
  }

  const strat = stratifyRisk({
    captures: input.captures,
    symptoms: input.symptoms,
    aiAssessment,
  });

  const riskLabelBn = RISK_LABEL_BN[strat.overallTier];
  const guidance = buildGuidance({
    overallTier: strat.overallTier,
    anemiaTier: strat.anemiaTier,
    jaundiceTier: strat.jaundiceTier,
    symptoms: input.symptoms,
  });

  return {
    ...base,
    needsRetake: false,
    retakeReasonsBn: [],
    sites: strat.sites,
    anemiaTier: strat.anemiaTier,
    jaundiceTier: strat.jaundiceTier,
    overallTier: strat.overallTier,
    riskLabelBn,
    reasonsBn: strat.reasonsBn,
    lowConfidence: strat.lowConfidence,
    aiProviderUsed,
    ...(aiModelUsed ? { aiModelUsed } : {}),
    aiEscalated: strat.aiEscalated,
    ...(aiAssessment?.narrativeBn.trim() ? { aiNarrativeBn: aiAssessment.narrativeBn.trim() } : {}),
    ...(aiStatusNoteBn ? { aiStatusNoteBn } : {}),
    guidance,
    voiceSummaryBn: buildVoiceSummaryBn({
      riskLabelBn,
      reasonsBn: strat.reasonsBn,
      referralActionBn: guidance.referral.actionBn,
      cards: guidance.cards,
    }),
    thresholdsVersion: THRESHOLDS_V1.version,
    disclaimerBn: HEMATOSCAN_DISCLAIMER_BN,
    disclaimerEn: HEMATOSCAN_DISCLAIMER_EN,
  };
}
