'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type {
  AgeGroup,
  HematoSymptoms,
  PregnancyStatus,
} from '@/lib/patient-assistant/client/types';

interface SymptomIntakeProps {
  symptoms: HematoSymptoms;
  onChange: (next: HematoSymptoms) => void;
}

const PREGNANCY_OPTIONS: Array<{ value: PregnancyStatus; labelBn: string }> = [
  { value: 'yes', labelBn: 'হ্যাঁ, গর্ভবতী' },
  { value: 'no', labelBn: 'না' },
  { value: 'not_applicable', labelBn: 'প্রযোজ্য নয়' },
];

const AGE_OPTIONS: Array<{ value: AgeGroup; labelBn: string }> = [
  { value: 'under5', labelBn: '৫ বছরের কম' },
  { value: '5_17', labelBn: '৫–১৭ বছর' },
  { value: '18_49', labelBn: '১৮–৪৯ বছর' },
  { value: '50_plus', labelBn: '৫০+ বছর' },
];

export function SymptomIntake({ symptoms, onChange }: SymptomIntakeProps) {
  return (
    <Card className="border-border bg-card">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-[11px] font-bold">
              ধাপ ৩
            </Badge>
            <h3 className="text-sm font-extrabold text-foreground sm:text-base">
              ৪-প্রশ্নের লক্ষণ তালিকা (Clinical Intake)
            </h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            রং-পরিমাপের সাথে এই ৪টি তথ্য মিলিয়ে সঠিক ঝুঁকি নির্ধারণ করা হয়।
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <fieldset className="space-y-2">
            <legend className="block text-xs font-bold text-foreground">
              ক) বর্তমানে গর্ভাবস্থা আছে কি? (Pregnancy Status)
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {PREGNANCY_OPTIONS.map((opt) => {
                const active = symptoms.pregnant === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...symptoms, pregnant: opt.value })}
                    className={`min-h-10 cursor-pointer rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                        : 'border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground'
                    }`}
                  >
                    {opt.labelBn}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="block text-xs font-bold text-foreground">
              খ) বয়স কত? (Age Group)
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AGE_OPTIONS.map((opt) => {
                const active = symptoms.ageGroup === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...symptoms, ageGroup: opt.value })}
                    className={`min-h-10 cursor-pointer rounded-xl border px-2 py-2 text-xs font-bold transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                        : 'border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground'
                    }`}
                  >
                    {opt.labelBn}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <button
            type="button"
            aria-pressed={symptoms.fatigueDizziness}
            onClick={() =>
              onChange({
                ...symptoms,
                fatigueDizziness: !symptoms.fatigueDizziness,
              })
            }
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
              symptoms.fatigueDizziness
                ? 'border-amber-500/60 bg-amber-500/10'
                : 'border-border bg-muted/40 hover:border-primary/50'
            }`}
          >
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-foreground">
                গ) অতিরিক্ত ক্লান্তি, দুর্বলতা বা মাথা ঘোরা?
              </p>
              <p className="text-[11px] text-muted-foreground">
                Fatigue, shortness of breath, or dizziness
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                symptoms.fatigueDizziness
                  ? 'border-amber-500/50 bg-amber-500/20 font-bold text-amber-800 dark:text-amber-300'
                  : 'font-semibold text-muted-foreground'
              }
            >
              {symptoms.fatigueDizziness ? 'হ্যাঁ' : 'না'}
            </Badge>
          </button>

          <button
            type="button"
            aria-pressed={symptoms.darkUrine}
            onClick={() => onChange({ ...symptoms, darkUrine: !symptoms.darkUrine })}
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
              symptoms.darkUrine
                ? 'border-destructive bg-destructive/10'
                : 'border-border bg-muted/40 hover:border-primary/50'
            }`}
          >
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-foreground">
                ঘ) গাঢ় হলুদ বা চা-রঙের প্রস্রাব হচ্ছে কি?
              </p>
              <p className="text-[11px] text-muted-foreground">
                Dark yellow or tea-colored urine (jaundice indicator)
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                symptoms.darkUrine
                  ? 'border-destructive/50 bg-destructive/20 font-bold text-destructive'
                  : 'font-semibold text-muted-foreground'
              }
            >
              {symptoms.darkUrine ? 'হ্যাঁ' : 'না'}
            </Badge>
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
