'use client';

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Moon,
  Pill,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sun,
  SunMedium,
  Utensils,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { VoicePlayer } from './VoicePlayer';
import { formatDateBn, toBanglaDigits } from '@/lib/patient-assistant/client/formatBn';
import type {
  MealTiming,
  PrescriptionResult,
  ScheduledDose,
} from '@/lib/patient-assistant/client/types';

interface PrescriptionViewProps {
  result: PrescriptionResult;
  onReset: () => void;
}

function getMealBadgeClass(mealTiming: MealTiming): string {
  switch (mealTiming) {
    case 'before_meal':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300';
    case 'after_meal':
      return 'border-primary/40 bg-primary/10 text-primary';
    case 'with_meal':
      return 'border-border bg-muted text-foreground';
    default:
      return 'border-border bg-muted/60 text-muted-foreground';
  }
}

interface TimeSlotColumnProps {
  title: string;
  subtitle: string;
  headerBg: string;
  iconBoxClass: string;
  icon: React.ReactNode;
  doses: ScheduledDose[];
}

function TimeSlotColumn({
  title,
  subtitle,
  headerBg,
  iconBoxClass,
  icon,
  doses,
}: TimeSlotColumnProps) {
  return (
    <Card className="print-only-clean border-border bg-card">
      <CardHeader className={`border-b border-border px-4 py-3.5 ${headerBg}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${iconBoxClass}`}
            >
              {icon}
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground">{title}</CardTitle>
              <p className="text-xs font-medium text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          <Badge variant="outline" className="px-2.5 py-0.5 text-xs font-bold tabular-nums">
            {toBanglaDigits(doses.length)}টি ওষুধ
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-4">
        {doses.length === 0 ? (
          <div className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center">
            <p className="text-sm font-medium text-muted-foreground">এই বেলায় কোনো ওষুধ নেই</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {doses.map((dose, index) => (
              <li
                key={`${dose.medicineName}-${index}`}
                className={`rounded-xl border p-3.5 transition-colors ${
                  dose.needsVerification
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-border bg-muted/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground sm:text-[15px]">
                      {dose.medicineName}
                    </p>
                    {dose.strength && (
                      <p className="text-xs font-semibold text-muted-foreground">{dose.strength}</p>
                    )}
                  </div>
                  <Badge className="shrink-0 px-2.5 py-1 text-xs font-bold tabular-nums">
                    {toBanglaDigits(dose.doseCount)}টি
                  </Badge>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className={`gap-1 text-xs font-semibold ${getMealBadgeClass(dose.mealTiming)}`}
                  >
                    <Utensils aria-hidden="true" className="size-3" />
                    <span>{dose.mealTimingBn}</span>
                  </Badge>

                  {dose.needsVerification && (
                    <Badge className="gap-1 bg-amber-600 text-[11px] font-bold text-white">
                      <AlertTriangle aria-hidden="true" className="size-3" />
                      <span>যাচাই করুন</span>
                    </Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function PrescriptionView({ result, onReset }: PrescriptionViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-foreground sm:text-xl">
              প্রেসক্রিপশন ডিকোড ফলাফল
            </h2>
            <Badge variant="secondary" className="font-bold tabular-nums">
              {toBanglaDigits(result.medicines.length)}টি ওষুধ পাওয়া গেছে
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            তৈরি হয়েছে: {formatDateBn(result.createdAt)} • ইঞ্জিন: {result.processedBy}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
          >
            <Printer aria-hidden="true" className="size-4 text-primary" />
            <span>রুটিন প্রিন্ট করুন</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
          >
            <RotateCcw aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>নতুন স্ক্যান</span>
          </Button>
        </div>
      </div>

      {result.hasLowConfidenceItems && (
        <Alert className="border-2 border-amber-500/60 bg-amber-500/10 text-foreground shadow-xs">
          <ShieldAlert aria-hidden="true" className="size-5 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="text-sm font-bold sm:text-base">
            হাতের লেখা অস্পষ্ট — অনুগ্রহ করে ফার্মাসিস্ট বা ডাক্তারের সাথে যাচাই করুন
          </AlertTitle>
          <AlertDescription className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            সুরক্ষার স্বার্থে অস্পষ্ট ওষুধের নাম অনুমান করা হয়নি। নিচে হলুদ চিহ্নিত ওষুধগুলো খাওয়ার আগে অবশ্যই ফার্মাসিস্ট বা চিকিৎসককে দেখিয়ে নিশ্চিত হয়ে নিন।
          </AlertDescription>
        </Alert>
      )}

      <VoicePlayer
        text={result.voiceSummaryBn}
        label="শুনুন (Listen in Bangla — দৈনিক ওষুধের নিয়ম)"
      />

      <section aria-label="দৈনিক ওষুধের সময়সূচী" className="space-y-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CalendarClock aria-hidden="true" className="size-4" />
          </span>
          <h3 className="text-base font-bold text-foreground sm:text-lg">
            দৈনিক ভিজ্যুয়াল ওষুধের সময়সূচী (সকাল • দুপুর • রাত)
          </h3>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <TimeSlotColumn
            title="সকাল (Morning)"
            subtitle="ঘুম থেকে ওঠার পর / নাস্তা"
            headerBg="bg-muted/40"
            iconBoxClass="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            icon={<Sun aria-hidden="true" className="size-5" />}
            doses={result.dailySchedule.morning}
          />
          <TimeSlotColumn
            title="দুপুর (Noon)"
            subtitle="দুপুরের খাবারের আগে বা পরে"
            headerBg="bg-primary/5"
            iconBoxClass="border-primary/30 bg-background text-primary"
            icon={<SunMedium aria-hidden="true" className="size-5" />}
            doses={result.dailySchedule.noon}
          />
          <TimeSlotColumn
            title="রাত (Night)"
            subtitle="রাতের খাবার বা ঘুমানোর আগে"
            headerBg="bg-muted/40"
            iconBoxClass="border-primary/30 bg-primary/10 text-primary"
            icon={<Moon aria-hidden="true" className="size-5" />}
            doses={result.dailySchedule.night}
          />
        </div>
      </section>

      <section aria-label="ওষুধের বিস্তারিত তালিকা" className="space-y-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Pill aria-hidden="true" className="size-4" />
          </span>
          <h3 className="text-base font-bold text-foreground sm:text-lg">
            বিস্তারিত ওষুধ ও নির্দেশনা
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {result.medicines.map((med, idx) => (
            <Card
              key={`${med.name}-${idx}`}
              className={`print-only-clean ${
                med.needsVerification
                  ? 'border-2 border-amber-500/60 bg-amber-500/5'
                  : 'border-border bg-card'
              }`}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-foreground">{med.name}</h4>
                      {med.strength && (
                        <Badge variant="outline" className="text-xs font-semibold">
                          {med.strength}
                        </Badge>
                      )}
                    </div>
                    {med.genericName && (
                      <p className="mt-1 text-xs font-medium text-muted-foreground">
                        জেনেরিক: {med.genericName}
                      </p>
                    )}
                  </div>

                  <Badge
                    variant="outline"
                    className={`shrink-0 text-xs font-bold tabular-nums ${
                      med.needsVerification
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {med.needsVerification ? (
                      <span className="flex items-center gap-1">
                        <AlertTriangle aria-hidden="true" className="size-3" />
                        যাচাই প্রয়োজন
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 aria-hidden="true" className="size-3" />
                        নিশ্চিত ({Math.round(med.confidenceScore * 100)}%)
                      </span>
                    )}
                  </Badge>
                </div>

                <Separator className="my-3.5" />

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl border border-border bg-muted/40 p-2.5">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      ডোজ কোড
                    </span>
                    <span className="mt-0.5 block break-words font-bold text-foreground tabular-nums">
                      {med.rawDosage}
                    </span>
                  </div>
                  <div className="rounded-xl border border-primary/30 bg-primary/10 p-2.5">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      খাবার সময়
                    </span>
                    <span className="mt-0.5 block break-words font-bold text-primary">
                      {med.mealTimingBn}
                    </span>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/40 p-2.5">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      মেয়াদ
                    </span>
                    <span className="mt-0.5 block break-words font-bold text-foreground">
                      {med.durationBn}
                    </span>
                  </div>
                </div>

                <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {med.purposeSimpleBn}
                </p>

                {med.needsVerification && med.warningBn && (
                  <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{med.warningBn}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {result.generalAdviceBn.length > 0 && (
        <Card className="print-only-clean border-border bg-card">
          <CardHeader className="px-5 pt-5 pb-2.5">
            <CardTitle className="flex items-center gap-2.5 text-base font-bold text-foreground">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ClipboardList aria-hidden="true" className="size-4" />
              </span>
              <span>ডাক্তারের সাধারণ পরামর্শ</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pt-1 pb-5">
            <ul className="space-y-2">
              {result.generalAdviceBn.map((advice, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground"
                >
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="text-foreground">{advice}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="rounded-2xl border border-primary/30 bg-primary/10 px-5 py-3.5 text-center text-xs font-semibold text-foreground">
        {result.disclaimerBn}
      </div>
    </div>
  );
}
