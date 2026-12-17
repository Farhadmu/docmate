import { describe, expect, it } from 'vitest';
import {
  CLINICAL_DISCLAIMER_BN,
  CLINICAL_DISCLAIMER_EN,
  LOW_CONFIDENCE_WARNING_BN,
} from '@/lib/patient-assistant/schemas/medical.schema';
import {
  applyLabReportGuardrails,
  applyPrescriptionGuardrails,
  evaluateLabStatus,
  parseDosageShorthand,
  parseReferenceRange,
} from '@/lib/patient-assistant/guardrails.service';
import {
  classifySign,
  evaluateQualityGate,
  stratifyRisk,
  THRESHOLDS_V1,
} from '@/lib/patient-assistant/hematoscan/riskStratifier';
import { screenHematology } from '@/lib/patient-assistant/hematoscan.service';
import { rgbToLab } from '@/lib/patient-assistant/client/hematoscan/colorScience';
import { applyWhiteBalance } from '@/lib/patient-assistant/client/hematoscan/whiteBalance';
import type {
  CaptureInput,
  HematoSymptoms,
} from '@/lib/patient-assistant/schemas/hematoscan.schema';

function makeCapture(overrides: Partial<CaptureInput> = {}): CaptureInput {
  return {
    site: 'conjunctiva',
    referenceMode: 'white_paper',
    whiteRef: {
      meanRgb: [220, 218, 215],
      luminance: 218,
      stdDev: 5,
      clippedRatio: 0.01,
    },
    roiLab: {
      L: 62,
      a: 24,
      b: 12,
      medianA: 24,
      medianB: 12,
      validPixelRatio: 0.85,
    },
    quality: {
      blurScore: 80,
      glareRatio: 0.01,
      roiPixelCount: 12000,
    },
    ...overrides,
  };
}

const DEFAULT_SYMPTOMS: HematoSymptoms = {
  pregnant: 'not_applicable',
  fatigueDizziness: false,
  darkUrine: false,
  ageGroup: '18_49',
};

describe('Patient Assistant Guardrails (Rx Decoder & Lab Report Analyzer)', () => {
  it('parses Bangla digits, fractions, and clinical shorthand dosages', () => {
    const bangla = parseDosageShorthand('১+০+১ খাওয়ার পরে');
    expect(bangla.schedule).toEqual({ morning: 1, noon: 0, night: 1 });
    expect(bangla.mealTimingHint).toBe('after_meal');

    const bd = parseDosageShorthand('BD AC');
    expect(bd.schedule).toEqual({ morning: 1, noon: 0, night: 1 });
    expect(bd.mealTimingHint).toBe('before_meal');

    const tds = parseDosageShorthand('TDS PC');
    expect(tds.schedule).toEqual({ morning: 1, noon: 1, night: 1 });
    expect(tds.mealTimingHint).toBe('after_meal');

    const half = parseDosageShorthand('1/2 + 0 + 1/2');
    expect(half.schedule).toEqual({ morning: 0.5, noon: 0, night: 0.5 });
  });

  it('builds dailySchedule, flags illegible items, and attaches disclaimers', () => {
    const result = applyPrescriptionGuardrails({
      medicines: [
        {
          name: 'Tab. Napa Extend',
          genericName: 'Paracetamol',
          strength: '665mg',
          rawDosage: '1+0+1 PC',
          schedule: { morning: 0, noon: 0, night: 0 },
          mealTiming: 'unknown',
          durationText: '5 days',
          durationBn: '৫ দিন',
          purposeSimpleBn: 'জ্বর ও ব্যথা কমানোর জন্য',
          confidence: 'high',
          confidenceScore: 0.94,
        },
        {
          name: '[অস্পষ্ট]',
          genericName: '',
          strength: '',
          rawDosage: 'HS',
          schedule: { morning: 0, noon: 0, night: 1 },
          mealTiming: 'after_meal',
          durationText: '7 days',
          durationBn: '৭ দিন',
          purposeSimpleBn: '',
          confidence: 'medium',
          confidenceScore: 0.85,
        },
      ],
      generalAdviceBn: ['প্রচুর পানি খাবেন'],
      voiceSummaryBn: '',
    });

    expect(result.documentType).toBe('prescription');
    expect(result.hasLowConfidenceItems).toBe(true);
    expect(result.medicines[0].needsVerification).toBe(false);
    expect(result.medicines[0].mealTiming).toBe('after_meal');
    expect(result.medicines[0].schedule).toEqual({ morning: 1, noon: 0, night: 1 });

    expect(result.medicines[1].needsVerification).toBe(true);
    expect(result.medicines[1].confidence).toBe('low');
    expect(result.medicines[1].warningBn).toBe(LOW_CONFIDENCE_WARNING_BN);

    expect(result.dailySchedule.morning).toHaveLength(1);
    expect(result.dailySchedule.noon).toHaveLength(0);
    expect(result.dailySchedule.night).toHaveLength(2);
    expect(result.disclaimerBn).toBe(CLINICAL_DISCLAIMER_BN);
    expect(result.disclaimerEn).toBe(CLINICAL_DISCLAIMER_EN);
  });

  it('parses bounded/one-sided ranges and overrides mismatched LLM lab status', () => {
    expect(parseReferenceRange('3.9 - 6.1')).toEqual({ refMin: 3.9, refMax: 6.1 });
    expect(parseReferenceRange('< 200')).toEqual({ refMin: null, refMax: 200 });
    expect(parseReferenceRange('>= 40')).toEqual({ refMin: 40, refMax: null });

    expect(evaluateLabStatus(5.2, 3.9, 6.1)).toBe('normal');
    expect(evaluateLabStatus(7.4, 3.9, 6.1)).toBe('high');
    expect(evaluateLabStatus(11.0, 3.9, 6.1)).toBe('critical');
    expect(evaluateLabStatus(3.1, 3.9, 6.1)).toBe('low');
    expect(evaluateLabStatus(2.0, 3.9, 6.1)).toBe('critical');

    const report = applyLabReportGuardrails({
      reportCategory: 'Blood Glucose',
      tests: [
        {
          testName: 'Fasting Blood Glucose',
          testNameBn: 'খালি পেটে রক্তের সুগার',
          patientValueRaw: '8.4',
          patientValueNum: 8.4,
          unit: 'mmol/L',
          referenceRangeText: '3.9 - 6.1',
          refMin: null,
          refMax: null,
          status: 'normal',
          plainBanglaExplanation: 'খালি পেটে রক্তের শর্করা পরিমাপ করে।',
          confidence: 'high',
          confidenceScore: 0.95,
        },
      ],
      overallSummaryBn: '',
      voiceSummaryBn: '',
    });

    expect(report.tests[0].status).toBe('high');
    expect(report.abnormalCount).toBe(1);
    expect(report.disclaimerBn).toBe(CLINICAL_DISCLAIMER_BN);
  });
});

describe('HematoScan Colorimetry, Quality Gate & Risk Stratifier', () => {
  it('classifies boundary signs and rejects poor image quality', () => {
    expect(classifySign(20, THRESHOLDS_V1.sites.conjunctiva)).toBe('normal');
    expect(classifySign(19.9, THRESHOLDS_V1.sites.conjunctiva)).toBe('moderate');
    expect(classifySign(13.9, THRESHOLDS_V1.sites.conjunctiva)).toBe('severe');
    expect(classifySign(18.1, THRESHOLDS_V1.sites.sclera)).toBe('severe');

    expect(evaluateQualityGate([makeCapture()]).passed).toBe(true);
    expect(
      evaluateQualityGate([
        makeCapture({ quality: { blurScore: 2, glareRatio: 0, roiPixelCount: 1000 } }),
      ]).passed
    ).toBe(false);
    expect(
      evaluateQualityGate([
        makeCapture({ quality: { blurScore: 50, glareRatio: 0.25, roiPixelCount: 1000 } }),
      ]).passed
    ).toBe(false);
  });

  it('escalates moderate anemia during pregnancy to RED and supports offline/mock AI pipeline', async () => {
    const modCapture = makeCapture({
      roiLab: { L: 65, a: 16, b: 10, medianA: 16, medianB: 10, validPixelRatio: 0.85 },
    });

    const nonPreg = stratifyRisk({ captures: [modCapture], symptoms: DEFAULT_SYMPTOMS });
    expect(nonPreg.overallTier).toBe('YELLOW');

    const preg = stratifyRisk({
      captures: [modCapture],
      symptoms: { ...DEFAULT_SYMPTOMS, pregnant: 'yes' },
    });
    expect(preg.overallTier).toBe('RED');

    const screened = await screenHematology(
      {
        captures: [modCapture],
        symptoms: { ...DEFAULT_SYMPTOMS, pregnant: 'yes' },
        images: [],
      },
      { cloudAvailable: () => false }
    );
    expect(screened.needsRetake).toBe(false);
    expect(screened.overallTier).toBe('RED');
    expect(screened.guidance.referral.testsBn).toContain('CBC (হিমোগ্লোবিন) রক্ত পরীক্ষা');
  });

  it('performs white-balance calibration and CIELAB conversion cleanly', () => {
    const raw = new Uint8ClampedArray([200, 120, 90, 255]);
    const calibrated = applyWhiteBalance(raw, [238, 216, 176]);
    expect(calibrated[0]).toBeGreaterThan(200);
    const lab = rgbToLab([calibrated[0], calibrated[1], calibrated[2]]);
    expect(lab.a).toBeGreaterThan(10);
  });
});
