'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Clock,
  Droplet,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { GuidedCapture } from './GuidedCapture';
import { HematoResult } from './HematoResult';
import { SiteSelector } from './SiteSelector';
import { SymptomIntake } from './SymptomIntake';
import { screenHematology, UserCancelledError } from '@/lib/patient-assistant/client/api';
import { formatDateBn, toBanglaDigits } from '@/lib/patient-assistant/client/formatBn';
import { revokeProcessedCapture } from '@/lib/patient-assistant/client/hematoscan/canvasProcessor';
import type { HematoDemoPreset } from '@/lib/patient-assistant/client/hematoscan/demoPresets';
import {
  loadHematoHistory,
  saveHematoSummary,
  type SavedHematoSummary,
} from '@/lib/patient-assistant/client/hematoscanStorage';
import type {
  HematoScanResult,
  HematoSymptoms,
  ProcessedCapture,
  ScreeningSite,
} from '@/lib/patient-assistant/client/types';

const DEFAULT_SYMPTOMS: HematoSymptoms = {
  pregnant: 'not_applicable',
  fatigueDizziness: false,
  darkUrine: false,
  ageGroup: '18_49',
};

export function HematoScanWorkspace({ profileId }: { profileId?: string }) {
  const [site, setSite] = useState<ScreeningSite>('conjunctiva');
  const [processed, setProcessed] = useState<ProcessedCapture | null>(null);
  const [symptoms, setSymptoms] = useState<HematoSymptoms>(DEFAULT_SYMPTOMS);
  const [isScreening, setIsScreening] = useState(false);
  const [result, setResult] = useState<HematoScanResult | null>(null);
  const [captureKey, setCaptureKey] = useState(0);
  const [recentHistory, setRecentHistory] = useState<SavedHematoSummary[]>([]);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setRecentHistory(loadHematoHistory());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleDemoPresetLoaded = (preset: HematoDemoPreset) => {
    setSite(preset.site);
    setSymptoms(preset.symptoms);
    setResult(null);
  };

  const handleRunScreening = async () => {
    if (!processed) {
      toast.error('অনুগ্রহ করে আগে ছবি তুলুন বা আপলোড করুন।');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsScreening(true);
    try {
      const data = await screenHematology({
        captures: [processed],
        symptoms,
        profileId,
        signal: controller.signal,
      });
      setResult(data);
      if (!data.needsRetake) {
        setRecentHistory(saveHematoSummary(data));
        toast.success('হেমাটোস্ক্যান বিশ্লেষণ সম্পন্ন হয়েছে!');
      } else {
        toast.warning('ছবির মান যাচাইয়ে সমস্যা পাওয়া গেছে — আবার ছবি তুলুন।');
      }
    } catch (err) {
      if (err instanceof UserCancelledError) {
        toast.info('স্ক্রিনিং বাতিল করা হয়েছে।');
      } else {
        toast.error(err instanceof Error ? err.message : 'স্ক্রিনিং সম্পন্ন করা যায়নি।');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsScreening(false);
    }
  };

  const handleReset = () => {
    revokeProcessedCapture(processed);
    setProcessed(null);
    setResult(null);
    setCaptureKey((k) => k + 1);
  };

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card overflow-hidden">
        <div className="h-1.5 w-full bg-primary" />
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xs">
              <Droplet aria-hidden="true" className="size-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-foreground sm:text-lg">
                  HematoScan BD — রক্তস্বল্পতা ও জন্ডিস স্ক্রিনিং
                </h2>
                <Badge variant="secondary" className="text-[11px] font-bold">
                  জিরো-হার্ডওয়্যার কালারমেট্রি
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                সাধারণ স্মার্টফোন ক্যামেরা ও এক টুকরো সাদা কাগজ দিয়ে চোখের পাতা, নখ বা চোখের সাদা অংশের CIELAB (a*/b*) রং বিশ্লেষণ।
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-bold text-foreground">
            <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
            <span>শুধুমাত্র ক্রপ করা অংশ পাঠানো হয়</span>
          </div>
        </CardContent>
      </Card>

      {isScreening && (
        <Card aria-live="polite" aria-busy="true" className="border-primary/40 bg-card">
          <CardContent className="flex flex-col items-center justify-center space-y-4 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
              <Loader2 aria-hidden="true" className="size-8 animate-spin" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground">
                রং-পরিমাপ ও ক্লিনিক্যাল ঝুঁকি বিশ্লেষণ চলছে...
              </h3>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Gemini Vision Quality Gate এবং CIELAB রুল যাচাই করা হচ্ছে
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              onClick={() => abortRef.current?.abort()}
              className="h-10 gap-1.5 rounded-xl px-4 text-xs font-bold"
            >
              <XCircle aria-hidden="true" className="size-4" />
              <span>বাতিল করুন</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {!isScreening && result && (
        <HematoResult
          result={result}
          capture={processed}
          onReset={handleReset}
          onAdjustBoxes={() => setResult(null)}
        />
      )}

      <div className={isScreening || result ? 'hidden' : 'space-y-6'}>
        <SiteSelector value={site} onChange={setSite} />
        <GuidedCapture
          key={captureKey}
          site={site}
          processed={processed}
          onProcessedChange={setProcessed}
          onDemoPresetLoaded={handleDemoPresetLoaded}
        />
        <SymptomIntake symptoms={symptoms} onChange={setSymptoms} />

        <Card className="border-border bg-card">
          <CardContent className="flex flex-col items-stretch justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="space-y-0.5 text-xs text-muted-foreground sm:text-sm">
              <p className="font-bold text-foreground">বিশ্লেষণ শুরু করতে প্রস্তুত?</p>
              <p>
                {processed
                  ? 'হোয়াইট-ব্যালেন্স ও CIELAB মেট্রিক প্রস্তুত আছে। ডানের বাটনে চাপুন।'
                  : 'আগে ধাপ ২ থেকে একটি ছবি তুলুন, আপলোড করুন, বা ডেমো বাছাই করুন।'}
              </p>
            </div>
            <Button
              type="button"
              disabled={!processed || isScreening}
              onClick={() => void handleRunScreening()}
              className="h-12 gap-2 rounded-xl px-6 text-sm font-bold shadow-xs"
            >
              <Activity aria-hidden="true" className="size-4" />
              <span>স্ক্রিনিং ফলাফল দেখুন</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      {recentHistory.length > 0 && !isScreening && (
        <Card className="border-border bg-card">
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground sm:text-sm">
                <Clock aria-hidden="true" className="size-4 text-primary" />
                <span>সাম্প্রতিক স্ক্রিনিং (শুধু মেট্রিক — কোনো ছবি সংরক্ষিত নয়)</span>
              </div>
              <Badge variant="secondary" className="text-[11px] font-bold tabular-nums">
                {toBanglaDigits(recentHistory.length)}টি
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {recentHistory.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-foreground">{item.siteSummaryBn}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {item.metricName} = {toBanglaDigits(item.metricValue.toFixed(1))} •{' '}
                      {formatDateBn(item.screenedAt)}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[11px] font-bold ${
                      item.overallTier === 'RED'
                        ? 'border-destructive/40 bg-destructive/10 text-destructive'
                        : item.overallTier === 'YELLOW'
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {item.overallTier}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
