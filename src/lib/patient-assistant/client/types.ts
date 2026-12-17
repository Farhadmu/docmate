export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type MealTiming =
  | 'before_meal'
  | 'after_meal'
  | 'with_meal'
  | 'anytime'
  | 'unknown';

export type LabTestStatus =
  | 'normal'
  | 'high'
  | 'low'
  | 'critical'
  | 'unknown';

export interface ScheduleCounts {
  morning: number;
  noon: number;
  night: number;
}

export interface MedicineItem {
  name: string;
  genericName: string;
  strength: string;
  rawDosage: string;
  schedule: ScheduleCounts;
  mealTiming: MealTiming;
  mealTimingBn: string;
  durationText: string;
  durationBn: string;
  purposeSimpleBn: string;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  needsVerification: boolean;
  warningBn?: string;
}

export interface ScheduledDose {
  medicineName: string;
  strength: string;
  doseCount: number;
  mealTiming: MealTiming;
  mealTimingBn: string;
  needsVerification: boolean;
}

export interface DailySchedule {
  morning: ScheduledDose[];
  noon: ScheduledDose[];
  night: ScheduledDose[];
}

export interface PrescriptionResult {
  id: string;
  createdAt: string;
  documentType: 'prescription';
  hasLowConfidenceItems: boolean;
  medicines: MedicineItem[];
  dailySchedule: DailySchedule;
  generalAdviceBn: string[];
  voiceSummaryBn: string;
  disclaimerBn: string;
  disclaimerEn: string;
  processedBy: string;
}

export interface LabTestItem {
  testName: string;
  testNameBn: string;
  patientValueRaw: string;
  patientValueNum: number | null;
  unit: string;
  referenceRangeText: string;
  refMin: number | null;
  refMax: number | null;
  status: LabTestStatus;
  statusBn: string;
  plainBanglaExplanation: string;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  needsVerification: boolean;
  warningBn?: string;
}

export interface LabReportResult {
  id: string;
  createdAt: string;
  documentType: 'lab_report';
  reportCategory: string;
  abnormalCount: number;
  hasLowConfidenceItems: boolean;
  tests: LabTestItem[];
  overallSummaryBn: string;
  voiceSummaryBn: string;
  disclaimerBn: string;
  disclaimerEn: string;
  processedBy: string;
}

export type DecodedDocumentResult = PrescriptionResult | LabReportResult;

export interface HistoryListItem {
  id: string;
  documentType: 'prescription' | 'lab_report';
  title: string;
  createdAt: string;
  hasLowConfidenceItems: boolean;
  summaryText: string;
  record: DecodedDocumentResult;
}

export type RiskLevel = 'RED' | 'YELLOW' | 'GREEN';
export type ReferenceMode = 'white_paper' | 'auto_estimate';
export type ScreeningSite = 'conjunctiva' | 'nailbed' | 'sclera';

export interface NormalizedBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CaptureInput {
  site: ScreeningSite;
  referenceMode: ReferenceMode;
  whiteRef: {
    meanRgb: [number, number, number];
    luminance: number;
    stdDev: number;
    clippedRatio: number;
  };
  roiLab: {
    L: number;
    a: number;
    b: number;
    medianA: number;
    medianB: number;
    validPixelRatio: number;
  };
  quality: {
    blurScore: number;
    glareRatio: number;
    roiPixelCount: number;
  };
}

export type PregnancyStatus = 'yes' | 'no' | 'not_applicable';
export type AgeGroup = 'under5' | '5_17' | '18_49' | '50_plus';

export interface HematoSymptoms {
  pregnant: PregnancyStatus;
  fatigueDizziness: boolean;
  darkUrine: boolean;
  ageGroup: AgeGroup;
}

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
  referenceMode: ReferenceMode;
  lowConfidence: boolean;
  aiObservation?: {
    pallor: 'none' | 'mild' | 'marked';
    icterus: 'none' | 'mild' | 'marked';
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

export interface ProcessedCapture {
  input: CaptureInput;
  rawRoiBlob: Blob;
  calibratedRoiBlob: Blob;
  rawRoiUrl: string;
  calibratedRoiUrl: string;
  whiteSwatchCss: string;
  localWarningsBn: string[];
}
