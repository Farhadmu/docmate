'use client';

import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Printer,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { VoicePlayer } from './VoicePlayer';
import { formatDateBn, toBanglaDigits } from '@/lib/patient-assistant/client/formatBn';
import type {
  LabReportResult,
  LabTestItem,
  LabTestStatus,
} from '@/lib/patient-assistant/client/types';

interface LabReportViewProps {
  result: LabReportResult;
  onReset: () => void;
}

function getStatusStyles(status: LabTestStatus) {
  switch (status) {
    case 'critical':
    case 'high':
      return {
        card: 'border-border border-l-4 border-l-destructive bg-card',
        badge: 'bg-destructive text-destructive-foreground',
        value: 'text-destructive',
        dot: 'bg-destructive ring-destructive/30',
      };
    case 'low':
      return {
        card: 'border-border border-l-4 border-l-amber-500 bg-card',
        badge: 'border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
        value: 'text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500 ring-amber-500/30',
      };
    case 'normal':
      return {
        card: 'border-border border-l-4 border-l-emerald-500 bg-card',
        badge: 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        value: 'text-emerald-700 dark:text-emerald-400',
        dot: 'bg-emerald-600 ring-emerald-500/30',
      };
    default:
      return {
        card: 'border-border border-l-4 border-l-muted-foreground bg-card',
        badge: 'border border-border bg-muted text-muted-foreground',
        value: 'text-muted-foreground',
        dot: 'bg-muted-foreground ring-border',
      };
  }
}

function ReferenceRangeGauge({ test }: { test: LabTestItem }) {
  const { patientValueNum, refMin, refMax, status } = test;
  if (patientValueNum === null || (refMin === null && refMax === null)) {
    return null;
  }

  let markerPercent = 50;
  let normalStart = 25;
  let normalEnd = 75;

  if (refMin !== null && refMax !== null && refMax > refMin) {
    const span = refMax - refMin;
    const scaleMin = refMin - span * 0.6;
    const scaleMax = refMax + span * 0.6;
    const total = scaleMax - scaleMin;
    normalStart = ((refMin - scaleMin) / total) * 100;
    normalEnd = ((refMax - scaleMin) / total) * 100;
    markerPercent = Math.min(96, Math.max(4, ((patientValueNum - scaleMin) / total) * 100));
  } else if (refMax !== null && refMax > 0) {
    normalStart = 0;
    normalEnd = 62;
    const scaleMax = refMax * 1.6;
    markerPercent = Math.min(96, Math.max(4, (patientValueNum / scaleMax) * 100));
  } else if (refMin !== null && refMin > 0) {
    normalStart = 38;
    normalEnd = 100;
    const scaleMax = refMin * 1.8;
    markerPercent = Math.min(96, Math.max(4, (patientValueNum / scaleMax) * 100));
  }

  const styles = getStatusStyles(status);

  return (
    <div className="mt-3.5 space-y-1.5">
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="absolute top-0 bottom-0 bg-emerald-500/35"
          style={{
            left: `${normalStart}%`,
            width: `${Math.max(8, normalEnd - normalStart)}%`,
          }}
        />
        <div
          className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ${styles.dot}`}
          style={{ left: `${markerPercent}%` }}
        />
      </div>
      <div className="flex justify-between text-[11px] font-semibold text-muted-foreground">
        <span>কম</span>
        <span className="text-emerald-700 dark:text-emerald-400">স্বাভাবিক সীমা</span>
        <span>বেশি</span>
      </div>
    </div>
  );
}

export function LabReportView({ result, onReset }: LabReportViewProps) {
  const [filter, setFilter] = useState<'all' | 'abnormal' | 'normal'>('all');

  const normalCount = result.tests.filter((t) => t.status === 'normal').length;
  const filteredTests = result.tests.filter((t) => {
    if (filter === 'abnormal') {
      return t.status === 'high' || t.status === 'low' || t.status === 'critical';
    }
    if (filter === 'normal') {
      return t.status === 'normal';
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-foreground sm:text-xl">
              {result.reportCategory}
            </h2>
            {result.abnormalCount > 0 ? (
              <Badge variant="destructive" className="font-bold tabular-nums">
                {toBanglaDigits(result.abnormalCount)}টি অস্বাভাবিক ফলাফল
              </Badge>
            ) : (
              <Badge className="bg-emerald-600 font-bold text-white">সব স্বাভাবিক</Badge>
            )}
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
            <span>রিপোর্ট প্রিন্ট</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
          >
            <RotateCcw aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>নতুন রিপোর্ট</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Card className="border-border bg-card overflow-hidden">
          <div className="h-1 w-full bg-primary" />
          <CardContent className="p-3 text-center sm:p-5">
            <p className="text-xs font-semibold text-muted-foreground">মোট পরীক্ষা</p>
            <p className="mt-1.5 text-2xl font-extrabold text-foreground tabular-nums sm:text-3xl">
              {toBanglaDigits(result.tests.length)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card overflow-hidden">
          <div className="h-1 w-full bg-emerald-500" />
          <CardContent className="p-3 text-center sm:p-5">
            <p className="text-xs font-semibold text-muted-foreground">স্বাভাবিক</p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums sm:text-3xl">
              {toBanglaDigits(normalCount)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card overflow-hidden">
          <div className={`h-1 w-full ${result.abnormalCount > 0 ? 'bg-destructive' : 'bg-muted'}`} />
          <CardContent className="p-3 text-center sm:p-5">
            <p className="text-xs font-semibold text-muted-foreground">সীমার বাইরে</p>
            <p
              className={`mt-1.5 text-2xl font-extrabold tabular-nums sm:text-3xl ${
                result.abnormalCount > 0 ? 'text-destructive' : 'text-foreground'
              }`}
            >
              {toBanglaDigits(result.abnormalCount)}
            </p>
          </CardContent>
        </Card>
      </div>

      {result.hasLowConfidenceItems && (
        <Alert className="border-2 border-amber-500/60 bg-amber-500/10 text-foreground">
          <ShieldAlert aria-hidden="true" className="size-5 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="font-bold">
            কিছু মান অস্পষ্ট — অনুগ্রহ করে ল্যাব বা ডাক্তারের সাথে যাচাই করুন
          </AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground sm:text-sm">
            রিপোর্টের অস্পষ্ট অংশগুলো মূল কাগজের সাথে মিলিয়ে দেখার পরামর্শ দেওয়া হচ্ছে।
          </AlertDescription>
        </Alert>
      )}

      <VoicePlayer
        text={result.voiceSummaryBn}
        label="শুনুন (Listen in Bangla — রিপোর্টের সারাংশ)"
      />

      <Card className="print-only-clean border-border border-l-4 border-l-primary bg-card">
        <CardContent className="p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Activity aria-hidden="true" className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground sm:text-base">
                সহজ বাংলায় রিপোর্টের মূল সারাংশ
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {result.overallSummaryBn}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-foreground sm:text-lg">
          পরীক্ষাভিত্তিক ফলাফল ও রেফারেন্স রেঞ্জ
        </h3>

        <div
          role="group"
          aria-label="ল্যাব পরীক্ষার ফিল্টার"
          className="flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-xs"
        >
          {(
            [
              { key: 'all', label: `সব (${toBanglaDigits(result.tests.length)})` },
              { key: 'abnormal', label: `অস্বাভাবিক (${toBanglaDigits(result.abnormalCount)})` },
              { key: 'normal', label: `স্বাভাবিক (${toBanglaDigits(normalCount)})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              aria-pressed={filter === tab.key}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold tabular-nums transition-colors ${
                filter === tab.key
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filteredTests.map((test, idx) => {
          const styles = getStatusStyles(test.status);
          return (
            <Card key={`${test.testName}-${idx}`} className={`print-only-clean ${styles.card}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h4 className="text-base font-bold text-foreground">{test.testNameBn}</h4>
                    <p className="text-xs font-medium text-muted-foreground">{test.testName}</p>
                  </div>

                  <Badge className={`shrink-0 gap-1 font-bold ${styles.badge}`}>
                    {test.status === 'normal' ? (
                      <CheckCircle2 aria-hidden="true" className="size-3.5" />
                    ) : (
                      <AlertCircle aria-hidden="true" className="size-3.5" />
                    )}
                    <span>{test.statusBn}</span>
                  </Badge>
                </div>

                <div className="mt-4 flex items-baseline justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
                  <div>
                    <span className="block text-[11px] font-semibold text-muted-foreground">
                      আপনার ফলাফল
                    </span>
                    <span className={`mt-0.5 block text-2xl font-extrabold tabular-nums ${styles.value}`}>
                      {test.patientValueRaw}{' '}
                      <span className="text-xs font-semibold text-muted-foreground">
                        {test.unit}
                      </span>
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="block text-[11px] font-semibold text-muted-foreground">
                      স্বাভাবিক সীমা
                    </span>
                    <span className="mt-0.5 block text-sm font-bold text-foreground tabular-nums">
                      {test.referenceRangeText}{' '}
                      <span className="text-xs font-normal text-muted-foreground">
                        {test.unit}
                      </span>
                    </span>
                  </div>
                </div>

                <ReferenceRangeGauge test={test} />

                <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {test.plainBanglaExplanation}
                </p>

                {test.needsVerification && test.warningBn && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{test.warningBn}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="rounded-2xl border border-primary/30 bg-primary/10 px-5 py-3.5 text-center text-xs font-semibold text-foreground">
        {result.disclaimerBn}
      </div>
    </div>
  );
}
