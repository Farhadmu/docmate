'use client';

import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Info,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { VoicePlayer } from '../VoicePlayer';
import { CalibrationCompare } from './CalibrationCompare';
import { GuidanceCards } from './GuidanceCards';
import { LabGauge } from './LabGauge';
import { formatDateBn } from '@/lib/patient-assistant/client/formatBn';
import type {
  HematoScanResult,
  ProcessedCapture,
  RiskLevel,
} from '@/lib/patient-assistant/client/types';

interface HematoResultProps {
  result: HematoScanResult;
  capture: ProcessedCapture | null;
  onReset: () => void;
  onAdjustBoxes: () => void;
}

function getTierTheme(tier: RiskLevel) {
  switch (tier) {
    case 'RED':
      return {
        border: 'border-destructive/50',
        headerBg: 'bg-destructive text-destructive-foreground',
        pillText: 'উচ্চ ঝুঁকি — জরুরি রেফারাল (RED)',
        Icon: ShieldAlert,
      };
    case 'YELLOW':
      return {
        border: 'border-amber-500/60',
        headerBg: 'bg-amber-600 text-white',
        pillText: 'সতর্কতা — হালকা/মাঝারি (YELLOW)',
        Icon: AlertTriangle,
      };
    case 'GREEN':
      return {
        border: 'border-emerald-500/50',
        headerBg: 'bg-emerald-600 text-white',
        pillText: 'স্বাভাবিক — প্রাথমিক ঝুঁকি কম (GREEN)',
        Icon: CheckCircle2,
      };
  }
}

export function HematoResult({
  result,
  capture,
  onReset,
  onAdjustBoxes,
}: HematoResultProps) {
  if (result.needsRetake) {
    return (
      <div className="space-y-5">
        <Card className="border-2 border-amber-500/60 bg-amber-500/10">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-600 text-white">
                <Camera aria-hidden="true" className="size-6" />
              </div>
              <div className="space-y-1.5">
                <Badge variant="outline" className="bg-background text-[11px] font-bold">
                  Quality Gate — পুনরায় ছবি প্রয়োজন
                </Badge>
                <h3 className="text-lg font-bold text-foreground">{result.riskLabelBn}</h3>
                <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                  {result.retakeReasonsBn.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                onClick={onAdjustBoxes}
                className="h-11 gap-2 rounded-xl px-5 text-sm font-bold"
              >
                <Camera aria-hidden="true" className="size-4" />
                <span>বক্স ঠিক করে আবার যাচাই করুন</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onReset}
                className="h-11 gap-2 rounded-xl px-5 text-sm font-bold"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>নতুন ছবি তুলুন</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        <VoicePlayer text={result.voiceSummaryBn} label="বাংলায় নির্দেশনা শুনুন (Listen in Bangla)" />
      </div>
    );
  }

  const theme = getTierTheme(result.overallTier);
  const RiskIcon = theme.Icon;

  const providerBadge =
    result.aiProviderUsed === 'gemini'
      ? `Gemini Vision (${result.aiModelUsed || 'cloud'})`
      : 'যাচাইকৃত রং-পরিমাপ রুল (অফলাইন)';

  return (
    <div className="space-y-6">
      <Card className={`border-2 bg-card shadow-sm overflow-hidden ${theme.border}`}>
        <div className={`px-5 py-5 sm:px-6 ${theme.headerBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3.5">
            <div className="flex items-center gap-3.5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <RiskIcon aria-hidden="true" className="size-7" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide">
                  {theme.pillText}
                </span>
                <h3 className="mt-1 text-lg font-extrabold sm:text-xl">{result.riskLabelBn}</h3>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={onReset}
              className="h-10 gap-1.5 rounded-xl border-white/60 bg-background px-4 text-xs font-bold text-foreground"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>নতুন স্ক্রিনিং</span>
            </Button>
          </div>
        </div>

        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="secondary" className="gap-1 font-bold">
              <Sparkles aria-hidden="true" className="size-3 text-primary" />
              {providerBadge}
            </Badge>
            {result.lowConfidence && (
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/10 font-bold text-amber-800 dark:text-amber-300"
              >
                নিম্ন আস্থা (সাদা কাগজ ছাড়া)
              </Badge>
            )}
            <span className="ml-auto text-[11px] font-medium text-muted-foreground">
              {formatDateBn(result.screenedAt)}
            </span>
          </div>

          {result.reasonsBn.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-border bg-muted/40 p-4">
              <p className="text-xs font-bold text-foreground">বিশ্লেষণের মূল কারণসমূহ:</p>
              <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed text-foreground">
                {result.reasonsBn.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          {result.aiNarrativeBn && (
            <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm leading-relaxed text-foreground">
              <p className="mb-1 text-xs font-extrabold text-primary">AI ভিশন সারসংক্ষেপ:</p>
              <p>{result.aiNarrativeBn}</p>
            </div>
          )}

          {result.aiStatusNoteBn && (
            <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
              <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>{result.aiStatusNoteBn}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <VoicePlayer
        text={result.voiceSummaryBn}
        label="বাংলায় ফলাফল ও পরামর্শ শুনুন (bn-BD Voice)"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {capture && <CalibrationCompare capture={capture} />}
        <div className="grid grid-cols-1 gap-4">
          {result.sites.map((site) => (
            <LabGauge key={site.site} site={site} />
          ))}
        </div>
      </div>

      <GuidanceCards guidance={result.guidance} overallTier={result.overallTier} />

      <Alert className="border-destructive/40 bg-destructive/10 text-destructive">
        <Info aria-hidden="true" className="size-4" />
        <AlertTitle className="text-xs font-bold">
          ক্লিনিক্যাল নিরাপত্তা বিজ্ঞপ্তি (Clinical Safety Notice)
        </AlertTitle>
        <AlertDescription className="mt-1 space-y-1 text-xs leading-relaxed">
          <p>{result.disclaimerBn}</p>
          <p className="text-[11px] opacity-85">{result.disclaimerEn}</p>
        </AlertDescription>
      </Alert>
    </div>
  );
}
