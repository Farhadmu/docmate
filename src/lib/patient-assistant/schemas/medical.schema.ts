import { z } from 'zod';

export const CLINICAL_DISCLAIMER_BN =
  'শুধুমাত্র ক্লিনিকাল সিদ্ধান্ত সহায়তা। পেশাদার মূল্যায়নের বিকল্প নয়। এটি কেবল প্রাথমিক তথ্য ও সচেতনতার সহায়ক; ডাক্তার বা ফার্মাসিস্টের বিকল্প নয়।';

export const CLINICAL_DISCLAIMER_EN =
  'Clinical decision support only. Not a substitute for professional judgement. DocMate Patient Assistant helps patients understand existing prescriptions and lab reports without diagnosing or prescribing.';

export const LOW_CONFIDENCE_WARNING_BN =
  'হাতের লেখা অস্পষ্ট — অনুগ্রহ করে ফার্মাসিস্ট বা ডাক্তারের সাথে যাচাই করুন';

export const ConfidenceLevelSchema = z.enum(['high', 'medium', 'low']);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const MealTimingSchema = z.enum([
  'before_meal',
  'after_meal',
  'with_meal',
  'anytime',
  'unknown',
]);
export type MealTiming = z.infer<typeof MealTimingSchema>;

export const LabTestStatusSchema = z.enum([
  'normal',
  'high',
  'low',
  'critical',
  'unknown',
]);
export type LabTestStatus = z.infer<typeof LabTestStatusSchema>;

export const ScheduleCountsSchema = z.object({
  morning: z.number().min(0).default(0),
  noon: z.number().min(0).default(0),
  night: z.number().min(0).default(0),
});
export type ScheduleCounts = z.infer<typeof ScheduleCountsSchema>;

export const RawMedicineExtractionSchema = z.object({
  name: z.string().default(''),
  genericName: z.string().nullable().optional().default(''),
  strength: z.string().nullable().optional().default(''),
  rawDosage: z.string().default(''),
  schedule: ScheduleCountsSchema.optional().default({
    morning: 0,
    noon: 0,
    night: 0,
  }),
  mealTiming: MealTimingSchema.catch('unknown').default('unknown'),
  durationText: z.string().optional().default(''),
  durationBn: z.string().optional().default(''),
  purposeSimpleBn: z.string().optional().default(''),
  confidence: ConfidenceLevelSchema.catch('low').default('low'),
  confidenceScore: z.number().min(0).max(1).catch(0.5).default(0.5),
});
export type RawMedicineExtraction = z.infer<typeof RawMedicineExtractionSchema>;

export const RawPrescriptionExtractionSchema = z.object({
  medicines: z.array(RawMedicineExtractionSchema).default([]),
  generalAdviceBn: z.array(z.string()).default([]),
  voiceSummaryBn: z.string().optional().default(''),
});
export type RawPrescriptionExtraction = z.infer<
  typeof RawPrescriptionExtractionSchema
>;

export const MedicineItemSchema = z.object({
  name: z.string(),
  genericName: z.string(),
  strength: z.string(),
  rawDosage: z.string(),
  schedule: ScheduleCountsSchema,
  mealTiming: MealTimingSchema,
  mealTimingBn: z.string(),
  durationText: z.string(),
  durationBn: z.string(),
  purposeSimpleBn: z.string(),
  confidence: ConfidenceLevelSchema,
  confidenceScore: z.number().min(0).max(1),
  needsVerification: z.boolean(),
  warningBn: z.string().optional(),
});
export type MedicineItem = z.infer<typeof MedicineItemSchema>;

export const ScheduledDoseSchema = z.object({
  medicineName: z.string(),
  strength: z.string(),
  doseCount: z.number().positive(),
  mealTiming: MealTimingSchema,
  mealTimingBn: z.string(),
  needsVerification: z.boolean(),
});
export type ScheduledDose = z.infer<typeof ScheduledDoseSchema>;

export const DailyScheduleSchema = z.object({
  morning: z.array(ScheduledDoseSchema),
  noon: z.array(ScheduledDoseSchema),
  night: z.array(ScheduledDoseSchema),
});
export type DailySchedule = z.infer<typeof DailyScheduleSchema>;

export const PrescriptionResultSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  documentType: z.literal('prescription'),
  hasLowConfidenceItems: z.boolean(),
  medicines: z.array(MedicineItemSchema),
  dailySchedule: DailyScheduleSchema,
  generalAdviceBn: z.array(z.string()),
  voiceSummaryBn: z.string(),
  disclaimerBn: z.string(),
  disclaimerEn: z.string(),
  processedBy: z.string().min(1),
});
export type PrescriptionResult = z.infer<typeof PrescriptionResultSchema>;

export const RawLabTestExtractionSchema = z.object({
  testName: z.string().default(''),
  testNameBn: z.string().optional().default(''),
  patientValueRaw: z.string().default(''),
  patientValueNum: z.number().nullable().optional().default(null),
  unit: z.string().optional().default(''),
  referenceRangeText: z.string().optional().default(''),
  refMin: z.number().nullable().optional().default(null),
  refMax: z.number().nullable().optional().default(null),
  status: LabTestStatusSchema.catch('unknown').default('unknown'),
  plainBanglaExplanation: z.string().optional().default(''),
  confidence: ConfidenceLevelSchema.catch('low').default('low'),
  confidenceScore: z.number().min(0).max(1).catch(0.5).default(0.5),
});
export type RawLabTestExtraction = z.infer<typeof RawLabTestExtractionSchema>;

export const RawLabReportExtractionSchema = z.object({
  reportCategory: z.string().optional().default('Diagnostic Lab Report'),
  tests: z.array(RawLabTestExtractionSchema).default([]),
  overallSummaryBn: z.string().optional().default(''),
  voiceSummaryBn: z.string().optional().default(''),
});
export type RawLabReportExtraction = z.infer<
  typeof RawLabReportExtractionSchema
>;

export const LabTestItemSchema = z.object({
  testName: z.string(),
  testNameBn: z.string(),
  patientValueRaw: z.string(),
  patientValueNum: z.number().nullable(),
  unit: z.string(),
  referenceRangeText: z.string(),
  refMin: z.number().nullable(),
  refMax: z.number().nullable(),
  status: LabTestStatusSchema,
  statusBn: z.string(),
  plainBanglaExplanation: z.string(),
  confidence: ConfidenceLevelSchema,
  confidenceScore: z.number().min(0).max(1),
  needsVerification: z.boolean(),
  warningBn: z.string().optional(),
});
export type LabTestItem = z.infer<typeof LabTestItemSchema>;

export const LabReportResultSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  documentType: z.literal('lab_report'),
  reportCategory: z.string(),
  abnormalCount: z.number().int().min(0),
  hasLowConfidenceItems: z.boolean(),
  tests: z.array(LabTestItemSchema),
  overallSummaryBn: z.string(),
  voiceSummaryBn: z.string(),
  disclaimerBn: z.string(),
  disclaimerEn: z.string(),
  processedBy: z.string().min(1),
});
export type LabReportResult = z.infer<typeof LabReportResultSchema>;

export const DecodedDocumentResultSchema = z.discriminatedUnion('documentType', [
  PrescriptionResultSchema,
  LabReportResultSchema,
]);
export type DecodedDocumentResult = z.infer<typeof DecodedDocumentResultSchema>;
