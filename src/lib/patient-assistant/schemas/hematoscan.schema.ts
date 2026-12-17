import { z } from 'zod';

export const HEMATOSCAN_DISCLAIMER_EN =
  'HematoScan BD is a preliminary community screening and health-awareness tool, not a replacement for laboratory blood tests (CBC or Serum Bilirubin) or a licensed physician. High-risk flags serve solely to accelerate timely hospital and clinic referrals.';

export const HEMATOSCAN_DISCLAIMER_BN =
  'সতর্কতা: হেমাটোস্ক্যান শুধুমাত্র প্রাথমিক কমিউনিটি স্ক্রিনিং ও স্বাস্থ্য-সচেতনতার টুল; এটি ল্যাবরেটরি রক্ত পরীক্ষা (CBC বা Serum Bilirubin) বা নিবন্ধিত চিকিৎসকের বিকল্প নয়। উচ্চ ঝুঁকির সতর্কতা শুধুমাত্র দ্রুত হাসপাতাল/ক্লিনিকে যাওয়ার জন্য।';

export const SCREENING_SITES = ['conjunctiva', 'nailbed', 'sclera'] as const;
export type ScreeningSite = (typeof SCREENING_SITES)[number];

const Channel = z.number().min(0).max(255);

export const CaptureInputSchema = z.object({
  site: z.enum(SCREENING_SITES),
  referenceMode: z.enum(['white_paper', 'auto_estimate']),
  whiteRef: z.object({
    meanRgb: z.tuple([Channel, Channel, Channel]),
    luminance: z.number().min(0).max(255),
    stdDev: z.number().min(0),
    clippedRatio: z.number().min(0).max(1),
  }),
  roiLab: z.object({
    L: z.number().min(0).max(100),
    a: z.number().min(-128).max(128),
    b: z.number().min(-128).max(128),
    medianA: z.number().min(-128).max(128),
    medianB: z.number().min(-128).max(128),
    validPixelRatio: z.number().min(0).max(1),
  }),
  quality: z.object({
    blurScore: z.number().min(0),
    glareRatio: z.number().min(0).max(1),
    roiPixelCount: z.number().int().min(0),
  }),
});

export type CaptureInput = z.infer<typeof CaptureInputSchema>;

export const HematoSymptomsSchema = z.object({
  pregnant: z.enum(['yes', 'no', 'not_applicable']).default('not_applicable'),
  fatigueDizziness: z.boolean().default(false),
  darkUrine: z.boolean().default(false),
  ageGroup: z.enum(['under5', '5_17', '18_49', '50_plus']).default('18_49'),
});

export type HematoSymptoms = z.infer<typeof HematoSymptomsSchema>;

export const HematoScanRequestSchema = z.object({
  captures: z.array(CaptureInputSchema).min(1).max(3),
  symptoms: HematoSymptomsSchema,
});

export type HematoScanRequest = z.infer<typeof HematoScanRequestSchema>;

const Observation = z.enum(['none', 'mild', 'marked']);

export const HematoAiImageAssessmentSchema = z.object({
  captureIndex: z.number().int().min(0),
  siteVisible: z.boolean().default(true),
  siteMatches: z.boolean().default(true),
  isBlurry: z.boolean().default(false),
  hasGlare: z.boolean().default(false),
  pallorObserved: Observation.default('none'),
  icterusObserved: Observation.default('none'),
  retakeGuidanceBn: z.string().default(''),
});

export const HematoAiAssessmentSchema = z.object({
  captures: z.array(HematoAiImageAssessmentSchema).default([]),
  narrativeBn: z.string().default(''),
});

export type HematoAiAssessment = z.infer<typeof HematoAiAssessmentSchema>;

export const HEMATO_AI_JSON_SCHEMA = {
  type: 'object',
  properties: {
    captures: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          captureIndex: { type: 'integer' },
          siteVisible: { type: 'boolean' },
          siteMatches: { type: 'boolean' },
          isBlurry: { type: 'boolean' },
          hasGlare: { type: 'boolean' },
          pallorObserved: { type: 'string', enum: ['none', 'mild', 'marked'] },
          icterusObserved: { type: 'string', enum: ['none', 'mild', 'marked'] },
          retakeGuidanceBn: { type: 'string' },
        },
        required: [
          'captureIndex',
          'siteVisible',
          'siteMatches',
          'isBlurry',
          'hasGlare',
          'pallorObserved',
          'icterusObserved',
          'retakeGuidanceBn',
        ],
      },
    },
    narrativeBn: { type: 'string' },
  },
  required: ['captures', 'narrativeBn'],
} as const;

export type RiskLevel = 'RED' | 'YELLOW' | 'GREEN';
export type SignLevel = 'normal' | 'moderate' | 'severe';

export interface SiteAssessment {
  site: ScreeningSite;
  siteLabelBn: string;
  condition: 'anemia' | 'jaundice';
  metric: 'a' | 'b';
  metricLabelBn: string;
  value: number;
  gauge: {
    direction: 'lower_is_worse' | 'higher_is_worse';
    greenLimit: number;
    redLimit: number;
    min: number;
    max: number;
  };
  colorimetrySign: SignLevel;
  finalSign: SignLevel;
  aiEscalated: boolean;
  referenceMode: CaptureInput['referenceMode'];
  lowConfidence: boolean;
  aiObservation?: {
    pallor: z.infer<typeof Observation>;
    icterus: z.infer<typeof Observation>;
  };
}

export interface GuidanceCard {
  id: string;
  titleBn: string;
  itemsBn: string[];
  tipBn: string;
  tone: 'diet' | 'care' | 'warning';
}

export interface HematoScanResult {
  id: string;
  screenedAt: string;
  needsRetake: boolean;
  retakeReasonsBn: string[];
  retakeMessageBn?: string;
  sites: SiteAssessment[];
  anemiaTier: RiskLevel | null;
  jaundiceTier: RiskLevel | null;
  overallTier: RiskLevel;
  riskLabelBn: string;
  reasonsBn: string[];
  lowConfidence: boolean;
  aiProviderUsed: 'none' | 'gemini';
  aiModelUsed?: string;
  aiEscalated: boolean;
  aiNarrativeBn?: string;
  aiStatusNoteBn?: string;
  guidance: {
    cards: GuidanceCard[];
    referral: {
      levelBn: string;
      actionBn: string;
      testsBn: string[];
      helplines: Array<{ labelBn: string; number: string }>;
    };
  };
  voiceSummaryBn: string;
  thresholdsVersion: string;
  symptoms: HematoSymptoms;
  disclaimerBn: string;
  disclaimerEn: string;
}
