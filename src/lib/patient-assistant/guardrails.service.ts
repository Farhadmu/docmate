import crypto from 'node:crypto';
import {
  CLINICAL_DISCLAIMER_BN,
  CLINICAL_DISCLAIMER_EN,
  LOW_CONFIDENCE_WARNING_BN,
  type DailySchedule,
  type LabReportResult,
  type LabTestItem,
  type LabTestStatus,
  type MealTiming,
  type MedicineItem,
  type PrescriptionResult,
  type RawLabReportExtraction,
  type RawPrescriptionExtraction,
  type ScheduleCounts,
} from './schemas/medical.schema';

const BANGLA_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const MEAL_TIMING_LABELS_BN: Record<MealTiming, string> = {
  before_meal: 'খাওয়ার আগে',
  after_meal: 'খাওয়ার পরে',
  with_meal: 'খাবারের সাথে',
  anytime: 'যেকোনো সময়',
  unknown: 'ডাক্তার/ফার্মাসিস্টের নির্দেশমতো',
};

const LAB_STATUS_LABELS_BN: Record<LabTestStatus, string> = {
  normal: 'স্বাভাবিক',
  high: 'উচ্চ (বেশি)',
  low: 'নিম্ন (কম)',
  critical: 'জরুরি যাচাই প্রয়োজন',
  unknown: 'অনিশ্চিত',
};

const LOW_CONFIDENCE_THRESHOLD = 0.72;

export function normalizeBanglaDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BANGLA_DIGITS[ch] ?? ch);
}

function parseNumericToken(token: string): number {
  const cleaned = normalizeBanglaDigits(token).trim();
  if (cleaned.includes('/')) {
    const [numStr, denStr] = cleaned.split('/');
    const num = Number.parseFloat(numStr);
    const den = Number.parseFloat(denStr);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return Number((num / den).toFixed(2));
    }
  }
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

export function parseDosageShorthand(rawDosage: string): {
  schedule: ScheduleCounts | null;
  mealTimingHint: MealTiming | null;
} {
  const normalized = normalizeBanglaDigits(rawDosage).trim();
  const upper = normalized.toUpperCase();

  let mealTimingHint: MealTiming | null = null;
  if (
    /\bAC\b/.test(upper) ||
    /BEFORE\s*MEAL/.test(upper) ||
    /খাওয়ার আগে|খালি পেটে/.test(rawDosage)
  ) {
    mealTimingHint = 'before_meal';
  } else if (
    /\bPC\b/.test(upper) ||
    /AFTER\s*MEAL/.test(upper) ||
    /খাওয়ার পরে|ভরা পেটে/.test(rawDosage)
  ) {
    mealTimingHint = 'after_meal';
  } else if (/WITH\s*(MEAL|FOOD)/.test(upper) || /খাবারের সাথে/.test(rawDosage)) {
    mealTimingHint = 'with_meal';
  }

  const tripleMatch = normalized.match(
    /(\d+\/\d+|\d+(?:\.\d+)?)\s*\+\s*(\d+\/\d+|\d+(?:\.\d+)?)\s*\+\s*(\d+\/\d+|\d+(?:\.\d+)?)/
  );
  if (tripleMatch) {
    return {
      schedule: {
        morning: parseNumericToken(tripleMatch[1]),
        noon: parseNumericToken(tripleMatch[2]),
        night: parseNumericToken(tripleMatch[3]),
      },
      mealTimingHint,
    };
  }

  if (/\b(TDS|TID)\b/.test(upper)) {
    return { schedule: { morning: 1, noon: 1, night: 1 }, mealTimingHint };
  }
  if (/\b(BD|BID)\b/.test(upper)) {
    return { schedule: { morning: 1, noon: 0, night: 1 }, mealTimingHint };
  }
  if (/\b(HS|NOCTE|BEDTIME)\b/.test(upper)) {
    return { schedule: { morning: 0, noon: 0, night: 1 }, mealTimingHint };
  }
  if (/\b(OD|MANE)\b/.test(upper)) {
    return { schedule: { morning: 1, noon: 0, night: 0 }, mealTimingHint };
  }

  return { schedule: null, mealTimingHint };
}

function isIllegibleText(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 2) return true;
  return /\[অস্পষ্ট\]|\?{1,}|illegible|unclear|unreadable|unknown/i.test(trimmed);
}

function formatBanglaNumber(val: number): string {
  const map: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };
  return String(val).replace(/[0-9]/g, (d) => map[d] ?? d);
}

function buildFallbackPrescriptionVoiceSummary(
  medicines: MedicineItem[],
  hasLowConfidence: boolean
): string {
  if (medicines.length === 0) {
    return 'প্রেসক্রিপশন থেকে কোনো ওষুধ স্পষ্টভাবে পড়া যায়নি। অনুগ্রহ করে পরিষ্কার ছবি দিন অথবা ফার্মাসিস্টের সাথে যাচাই করুন।';
  }

  const lines = medicines.map((med) => {
    if (med.needsVerification) {
      return `${med.name || 'একটি ওষুধ'} অস্পষ্ট রয়েছে, অনুগ্রহ করে ফার্মাসিস্ট বা ডাক্তারের সাথে যাচাই করুন।`;
    }
    const parts: string[] = [];
    if (med.schedule.morning > 0) parts.push(`সকালে ${formatBanglaNumber(med.schedule.morning)}টি`);
    if (med.schedule.noon > 0) parts.push(`দুপুরে ${formatBanglaNumber(med.schedule.noon)}টি`);
    if (med.schedule.night > 0) parts.push(`রাতে ${formatBanglaNumber(med.schedule.night)}টি`);
    const scheduleText = parts.length > 0 ? parts.join(', ') : med.rawDosage || 'নির্দেশিত নিয়মে';
    const mealText = med.mealTiming !== 'unknown' ? ` (${med.mealTimingBn})` : '';
    return `${med.name}: ${scheduleText}${mealText}।`;
  });

  if (hasLowConfidence) {
    lines.push(`${LOW_CONFIDENCE_WARNING_BN}।`);
  }
  lines.push(CLINICAL_DISCLAIMER_BN);
  return lines.join(' ');
}

export function applyPrescriptionGuardrails(
  raw: RawPrescriptionExtraction,
  processedBy: string = 'gemini-2.5-flash'
): PrescriptionResult {
  const dailySchedule: DailySchedule = {
    morning: [],
    noon: [],
    night: [],
  };

  const medicines: MedicineItem[] = raw.medicines.map((item) => {
    const parsed = parseDosageShorthand(item.rawDosage || '');
    const rawSchedule = item.schedule ?? { morning: 0, noon: 0, night: 0 };
    const hasAiSchedule =
      rawSchedule.morning > 0 || rawSchedule.noon > 0 || rawSchedule.night > 0;

    const schedule: ScheduleCounts = hasAiSchedule
      ? rawSchedule
      : parsed.schedule ?? { morning: 0, noon: 0, night: 0 };

    const mealTiming: MealTiming =
      item.mealTiming !== 'unknown'
        ? item.mealTiming
        : parsed.mealTimingHint ?? 'unknown';
    const mealTimingBn = MEAL_TIMING_LABELS_BN[mealTiming];

    const name = item.name.trim() || '[অস্পষ্ট]';
    const lowConfidence =
      item.confidence === 'low' ||
      item.confidenceScore < LOW_CONFIDENCE_THRESHOLD ||
      isIllegibleText(name);

    const needsVerification = lowConfidence;
    const confidence = lowConfidence ? 'low' : item.confidence;

    const med: MedicineItem = {
      name,
      genericName: (item.genericName ?? '').trim(),
      strength: (item.strength ?? '').trim(),
      rawDosage: item.rawDosage.trim() || 'নির্দেশিত নিয়মে',
      schedule,
      mealTiming,
      mealTimingBn,
      durationText: item.durationText.trim() || 'নির্দেশিত সময় পর্যন্ত',
      durationBn: item.durationBn.trim() || item.durationText.trim() || 'ডাক্তারের নির্দেশমতো',
      purposeSimpleBn:
        item.purposeSimpleBn.trim() || 'ডাক্তার নির্দেশিত ওষুধ (বিস্তারিত চিকিৎসকের কাছে জানুন)',
      confidence,
      confidenceScore: Number(item.confidenceScore.toFixed(2)),
      needsVerification,
      ...(needsVerification ? { warningBn: LOW_CONFIDENCE_WARNING_BN } : {}),
    };

    if (schedule.morning > 0) {
      dailySchedule.morning.push({
        medicineName: med.name,
        strength: med.strength,
        doseCount: schedule.morning,
        mealTiming: med.mealTiming,
        mealTimingBn: med.mealTimingBn,
        needsVerification: med.needsVerification,
      });
    }
    if (schedule.noon > 0) {
      dailySchedule.noon.push({
        medicineName: med.name,
        strength: med.strength,
        doseCount: schedule.noon,
        mealTiming: med.mealTiming,
        mealTimingBn: med.mealTimingBn,
        needsVerification: med.needsVerification,
      });
    }
    if (schedule.night > 0) {
      dailySchedule.night.push({
        medicineName: med.name,
        strength: med.strength,
        doseCount: schedule.night,
        mealTiming: med.mealTiming,
        mealTimingBn: med.mealTimingBn,
        needsVerification: med.needsVerification,
      });
    }

    return med;
  });

  const hasLowConfidenceItems = medicines.some((m) => m.needsVerification);
  const voiceSummaryBn =
    raw.voiceSummaryBn.trim() ||
    buildFallbackPrescriptionVoiceSummary(medicines, hasLowConfidenceItems);

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    documentType: 'prescription',
    hasLowConfidenceItems,
    medicines,
    dailySchedule,
    generalAdviceBn: raw.generalAdviceBn.map((a) => a.trim()).filter(Boolean),
    voiceSummaryBn,
    disclaimerBn: CLINICAL_DISCLAIMER_BN,
    disclaimerEn: CLINICAL_DISCLAIMER_EN,
    processedBy,
  };
}

export function parseReferenceRange(rangeText: string): {
  refMin: number | null;
  refMax: number | null;
} {
  const normalized = normalizeBanglaDigits(rangeText).trim();
  if (!normalized) return { refMin: null, refMax: null };

  const betweenMatch = normalized.match(
    /(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)/i
  );
  if (betweenMatch) {
    const min = Number.parseFloat(betweenMatch[1]);
    const max = Number.parseFloat(betweenMatch[2]);
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return min <= max
        ? { refMin: min, refMax: max }
        : { refMin: max, refMax: min };
    }
  }

  const upperMatch = normalized.match(/^(?:<=|≤|<|up\s*to|below)\s*(-?\d+(?:\.\d+)?)/i);
  if (upperMatch) {
    const max = Number.parseFloat(upperMatch[1]);
    if (Number.isFinite(max)) return { refMin: null, refMax: max };
  }

  const lowerMatch = normalized.match(/^(?:>=|≥|>|above)\s*(-?\d+(?:\.\d+)?)/i);
  if (lowerMatch) {
    const min = Number.parseFloat(lowerMatch[1]);
    if (Number.isFinite(min)) return { refMin: min, refMax: null };
  }

  return { refMin: null, refMax: null };
}

function parsePatientNumericValue(rawVal: string): number | null {
  const normalized = normalizeBanglaDigits(rawVal).replace(/,/g, '').trim();
  const match = normalized.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number.parseFloat(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function evaluateLabStatus(
  valueNum: number | null,
  refMin: number | null,
  refMax: number | null,
  fallbackStatus: LabTestStatus = 'unknown'
): LabTestStatus {
  if (valueNum === null || (refMin === null && refMax === null)) {
    return fallbackStatus;
  }

  if (refMax !== null && valueNum > refMax) {
    if (refMax > 0 && valueNum >= refMax * 1.5) {
      return 'critical';
    }
    return 'high';
  }

  if (refMin !== null && valueNum < refMin) {
    if (refMin > 0 && valueNum <= refMin * 0.6) {
      return 'critical';
    }
    return 'low';
  }

  return 'normal';
}

function buildFallbackLabVoiceSummary(
  tests: LabTestItem[],
  abnormalCount: number
): string {
  if (tests.length === 0) {
    return 'রিপোর্ট থেকে কোনো পরীক্ষার ফলাফল স্পষ্টভাবে পাওয়া যায়নি। অনুগ্রহ করে পরিষ্কার ছবি দিন।';
  }

  const abnormalTests = tests.filter(
    (t) => t.status === 'high' || t.status === 'low' || t.status === 'critical'
  );

  if (abnormalCount === 0) {
    return `মোট ${formatBanglaNumber(tests.length)}টি পরীক্ষার মধ্যে সবগুলোই স্বাভাবিক সীমার মধ্যে রয়েছে। বিস্তারিত জানতে আপনার ডাক্তারের সাথে পরামর্শ করুন। ${CLINICAL_DISCLAIMER_BN}`;
  }

  const highlights = abnormalTests
    .slice(0, 4)
    .map((t) => `${t.testNameBn || t.testName} (${t.statusBn})`)
    .join(', ');

  return `মোট ${formatBanglaNumber(tests.length)}টি পরীক্ষার মধ্যে ${formatBanglaNumber(abnormalCount)}টি ফলাফল স্বাভাবিকের চেয়ে কম বা বেশি রয়েছে: ${highlights}। অনুগ্রহ করে দ্রুত আপনার ডাক্তারের সাথে রিপোর্টটি দেখান। ${CLINICAL_DISCLAIMER_BN}`;
}

export function applyLabReportGuardrails(
  raw: RawLabReportExtraction,
  processedBy: string = 'gemini-2.5-flash'
): LabReportResult {
  const tests: LabTestItem[] = raw.tests.map((item) => {
    const testName = item.testName.trim() || '[অস্পষ্ট পরীক্ষা]';
    const patientValueRaw = item.patientValueRaw.trim();
    const patientValueNum =
      item.patientValueNum !== null && item.patientValueNum !== undefined
        ? item.patientValueNum
        : parsePatientNumericValue(patientValueRaw);

    const parsedRange = parseReferenceRange(item.referenceRangeText || '');
    const refMin =
      item.refMin !== null && item.refMin !== undefined
        ? item.refMin
        : parsedRange.refMin;
    const refMax =
      item.refMax !== null && item.refMax !== undefined
        ? item.refMax
        : parsedRange.refMax;

    const status = evaluateLabStatus(patientValueNum, refMin, refMax, item.status);
    const statusBn = LAB_STATUS_LABELS_BN[status];

    const lowConfidence =
      item.confidence === 'low' ||
      item.confidenceScore < LOW_CONFIDENCE_THRESHOLD ||
      isIllegibleText(testName) ||
      !patientValueRaw;

    const needsVerification = lowConfidence;
    const confidence = lowConfidence ? 'low' : item.confidence;

    return {
      testName,
      testNameBn: item.testNameBn.trim() || testName,
      patientValueRaw: patientValueRaw || '[অস্পষ্ট]',
      patientValueNum,
      unit: item.unit.trim(),
      referenceRangeText: item.referenceRangeText.trim() || 'উল্লেখ নেই',
      refMin,
      refMax,
      status,
      statusBn,
      plainBanglaExplanation:
        item.plainBanglaExplanation.trim() ||
        'এই পরীক্ষার ফলাফল সম্পর্কে আপনার ডাক্তারের কাছ থেকে বিস্তারিত জেনে নিন।',
      confidence,
      confidenceScore: Number(item.confidenceScore.toFixed(2)),
      needsVerification,
      ...(needsVerification ? { warningBn: LOW_CONFIDENCE_WARNING_BN } : {}),
    };
  });

  const abnormalCount = tests.filter(
    (t) => t.status === 'high' || t.status === 'low' || t.status === 'critical'
  ).length;
  const hasLowConfidenceItems = tests.some((t) => t.needsVerification);

  const fallbackSummary = buildFallbackLabVoiceSummary(tests, abnormalCount);

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    documentType: 'lab_report',
    reportCategory: raw.reportCategory.trim() || 'Diagnostic Lab Report',
    abnormalCount,
    hasLowConfidenceItems,
    tests,
    overallSummaryBn: raw.overallSummaryBn.trim() || fallbackSummary,
    voiceSummaryBn: raw.voiceSummaryBn.trim() || fallbackSummary,
    disclaimerBn: CLINICAL_DISCLAIMER_BN,
    disclaimerEn: CLINICAL_DISCLAIMER_EN,
    processedBy,
  };
}
