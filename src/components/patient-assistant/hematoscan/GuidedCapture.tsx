'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  RefreshCw,
  Sparkles,
  Trash2,
  VideoOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { AlignmentOverlay } from './AlignmentOverlay';
import {
  loadImageSource,
  processCapture,
  revokeProcessedCapture,
} from '@/lib/patient-assistant/client/hematoscan/canvasProcessor';
import {
  generateDemoPresetFile,
  HEMATO_DEMO_PRESETS,
  type HematoDemoPreset,
} from '@/lib/patient-assistant/client/hematoscan/demoPresets';
import type {
  NormalizedBox,
  ProcessedCapture,
  ScreeningSite,
} from '@/lib/patient-assistant/client/types';

interface GuidedCaptureProps {
  site: ScreeningSite;
  processed: ProcessedCapture | null;
  onProcessedChange: (capture: ProcessedCapture | null) => void;
  onDemoPresetLoaded: (preset: HematoDemoPreset) => void;
}

const DEFAULT_ROI_BOX: NormalizedBox = { x: 0.12, y: 0.24, w: 0.36, h: 0.44 };
const DEFAULT_WHITE_BOX: NormalizedBox = { x: 0.56, y: 0.24, w: 0.32, h: 0.44 };

export function GuidedCapture({
  site,
  processed,
  onProcessedChange,
  onDemoPresetLoaded,
}: GuidedCaptureProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameUrlRef = useRef<string | null>(null);
  const processedRef = useRef<ProcessedCapture | null>(processed);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const [frameAspect, setFrameAspect] = useState<number>(4 / 3);
  const [roiBox, setRoiBox] = useState<NormalizedBox>(DEFAULT_ROI_BOX);
  const [whiteBox, setWhiteBox] = useState<NormalizedBox>(DEFAULT_WHITE_BOX);
  const [useWhitePaper, setUseWhitePaper] = useState(true);
  const [isProcessingFrame, setIsProcessingFrame] = useState(false);

  useEffect(() => {
    processedRef.current = processed;
  }, [processed]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      sourceCanvasRef.current = null;
      if (frameUrlRef.current) {
        URL.revokeObjectURL(frameUrlRef.current);
        frameUrlRef.current = null;
      }
    };
  }, [stopCamera]);

  const runCalibration = useCallback(
    async (targetSite: ScreeningSite, targetRoi: NormalizedBox, targetWhite: NormalizedBox | null) => {
      const sourceCanvas = sourceCanvasRef.current;
      if (!sourceCanvas) return;

      setIsProcessingFrame(true);
      try {
        const next = await processCapture({
          source: sourceCanvas,
          site: targetSite,
          roiBox: targetRoi,
          whiteBox: targetWhite,
        });
        revokeProcessedCapture(processedRef.current);
        onProcessedChange(next);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'ছবি ক্যালিব্রেশন করতে সমস্যা হয়েছে।');
      } finally {
        setIsProcessingFrame(false);
      }
    },
    [onProcessedChange]
  );

  useEffect(() => {
    if (!sourceCanvasRef.current) return;
    const timer = window.setTimeout(() => {
      void runCalibration(site, roiBox, useWhitePaper ? whiteBox : null);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [site, roiBox, whiteBox, useWhitePaper, runCalibration]);

  const loadFileIntoStage = async (
    file: File,
    opts?: {
      roi?: NormalizedBox;
      white?: NormalizedBox;
      withWhitePaper?: boolean;
      targetSite?: ScreeningSite;
    }
  ) => {
    stopCamera();
    try {
      const sourceCanvas = await loadImageSource(file);
      sourceCanvasRef.current = sourceCanvas;
      setFrameAspect(sourceCanvas.width / Math.max(1, sourceCanvas.height));
      if (frameUrlRef.current) {
        URL.revokeObjectURL(frameUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      frameUrlRef.current = nextUrl;
      setFrameUrl(nextUrl);

      const nextRoi = opts?.roi ?? DEFAULT_ROI_BOX;
      const nextWhite = opts?.white ?? DEFAULT_WHITE_BOX;
      const nextUseWhite = opts?.withWhitePaper ?? useWhitePaper;
      setRoiBox(nextRoi);
      setWhiteBox(nextWhite);
      setUseWhitePaper(nextUseWhite);

      await runCalibration(opts?.targetSite ?? site, nextRoi, nextUseWhite ? nextWhite : null);
    } catch {
      toast.error('ছবিটি লোড করা যায়নি। অনুগ্রহ করে JPG/PNG/WebP ছবি দিন।');
    }
  };

  const handleStartCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'এই ব্রাউজারে লাইভ ক্যামেরা সমর্থিত নয়। নিচ থেকে গ্যালারি ছবি আপলোড করুন।'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError(
        'ক্যামেরা চালু করা যায়নি (অনুমতি দেওয়া হয়নি বা ক্যামেরা পাওয়া যায়নি)। গ্যালারি থেকে ছবি আপলোড করুন।'
      );
    }
  };

  const handleCaptureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error('ক্যামেরা ফ্রেম ক্যাপচার করা যায়নি।');
          return;
        }
        const file = new File([blob], `hematoscan-${Date.now()}.jpg`, { type: 'image/jpeg' });
        void loadFileIntoStage(file);
      },
      'image/jpeg',
      0.93
    );
  };

  const handleClearFrame = () => {
    sourceCanvasRef.current = null;
    if (frameUrlRef.current) {
      URL.revokeObjectURL(frameUrlRef.current);
      frameUrlRef.current = null;
    }
    setFrameUrl(null);
    revokeProcessedCapture(processedRef.current);
    onProcessedChange(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleLoadDemo = async (preset: HematoDemoPreset) => {
    try {
      const file = await generateDemoPresetFile(preset.id);
      onDemoPresetLoaded(preset);
      await loadFileIntoStage(file, {
        roi: preset.roiBox,
        white: preset.whiteBox,
        withWhitePaper: preset.useWhitePaper,
        targetSite: preset.site,
      });
      toast.success(`ডেমো স্যাম্পল লোড হয়েছে: ${preset.titleBn}`);
    } catch {
      toast.error('ডেমো স্যাম্পল তৈরি করা যায়নি।');
    }
  };

  const metricLabel =
    site === 'sclera'
      ? `b* (হলদে সূচক): ${processed?.input.roiLab.medianB.toFixed(1) ?? '—'}`
      : `a* (লালচে সূচক): ${processed?.input.roiLab.medianA.toFixed(1) ?? '—'}`;

  return (
    <Card className="border-border bg-card">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-[11px] font-bold">
                ধাপ ২
              </Badge>
              <h3 className="text-sm font-extrabold text-foreground sm:text-base">
                গাইডেড ক্যাপচার ও হোয়াইট-ব্যালেন্স ক্যালিব্রেশন
              </h3>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              পাশে একটি সাদা কাগজ রেখে ছবি তুলুন — আমাদের ইঞ্জিন ঘরের আলোর রঙের প্রভাব দূর করবে।
            </p>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-2">
            <span className="text-xs font-bold text-foreground">সাদা কাগজ রেফারেন্স</span>
            <Switch
              checked={useWhitePaper}
              onCheckedChange={setUseWhitePaper}
              aria-label="সাদা কাগজ রেফারেন্স চালু/বন্ধ করুন"
            />
          </div>
        </div>

        {!frameUrl && !cameraActive && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Button
                type="button"
                onClick={() => void handleStartCamera()}
                className="h-14 gap-2.5 rounded-2xl text-sm font-bold shadow-xs"
              >
                <Camera aria-hidden="true" className="size-5" />
                <span>লাইভ ক্যামেরা চালু করুন</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                className="h-14 gap-2.5 rounded-2xl border-2 border-dashed border-primary/40 text-sm font-bold"
              >
                <ImagePlus aria-hidden="true" className="size-5 text-primary" />
                <span>গ্যালারি থেকে ছবি আপলোড করুন</span>
              </Button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void loadFileIntoStage(file);
                }}
              />
            </div>

            {cameraError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{cameraError}</span>
              </div>
            )}

            <div className="rounded-2xl border border-border bg-muted/40 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-foreground">
                <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Sparkles aria-hidden="true" className="size-3.5" />
                </span>
                <span>দ্রুত ডেমো টেস্ট (ছবি ছাড়াই যাচাই করুন)</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {HEMATO_DEMO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => void handleLoadDemo(preset)}
                    className="flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:border-primary/50 hover:bg-primary/5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-foreground">{preset.titleBn}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{preset.subtitleBn}</p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`shrink-0 text-[11px] font-bold ${
                        preset.expectedBadge === 'RED'
                          ? 'border-destructive/40 bg-destructive/10 text-destructive'
                          : preset.expectedBadge === 'GREEN'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {preset.expectedBadge}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {cameraActive && !frameUrl && (
          <div className="space-y-3.5">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-primary bg-black">
              <video ref={videoRef} playsInline muted className="size-full object-cover" />
              <AlignmentOverlay
                site={site}
                roiBox={roiBox}
                whiteBox={whiteBox}
                showWhiteBox={useWhitePaper}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                নীল বক্সে লক্ষ্য অংশ এবং সাদা বক্সে সাদা কাগজ রেখে ছবি তুলুন (ফ্ল্যাশ বন্ধ রাখুন)।
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={stopCamera}
                  className="h-11 gap-1.5 rounded-xl px-4"
                >
                  <VideoOff aria-hidden="true" className="size-4" />
                  <span>বন্ধ করুন</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleCaptureFromCamera()}
                  className="h-11 gap-2 rounded-xl px-5 font-bold"
                >
                  <Camera aria-hidden="true" className="size-4" />
                  <span>ছবি তুলুন</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {frameUrl && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs text-foreground">
              <span className="font-semibold">
                বক্সগুলো টেনে সঠিক জায়গায় বসান এবং কোণার বৃত্ত টেনে আকার ছোট/বড় করুন।
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRoiBox(DEFAULT_ROI_BOX);
                    setWhiteBox(DEFAULT_WHITE_BOX);
                  }}
                  className="h-9 gap-1.5 px-3 text-xs font-bold text-primary"
                >
                  <RefreshCw aria-hidden="true" className="size-3.5" />
                  <span>বক্স রিসেট</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFrame}
                  className="h-9 gap-1.5 px-3 text-xs font-bold text-destructive hover:bg-destructive/10"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                  <span>নতুন ছবি</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div
                  className="relative mx-auto w-full overflow-hidden rounded-2xl border-2 border-border bg-black"
                  style={{ aspectRatio: `${frameAspect}` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={frameUrl} alt="স্ক্রিনিং ছবি" className="size-full object-contain" />
                  <AlignmentOverlay
                    site={site}
                    roiBox={roiBox}
                    whiteBox={whiteBox}
                    showWhiteBox={useWhitePaper}
                    interactive
                    onRoiChange={setRoiBox}
                    onWhiteChange={setWhiteBox}
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-border bg-muted/40 p-4 lg:col-span-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">
                      রিয়েল-টাইম ক্যালিব্রেশন প্রিভিউ
                    </span>
                    <Badge variant="secondary" className="text-[11px] font-bold tabular-nums">
                      {isProcessingFrame ? 'হিসাব হচ্ছে...' : metricLabel}
                    </Badge>
                  </div>

                  {processed && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <div className="aspect-square overflow-hidden rounded-xl border border-border bg-background">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={processed.rawRoiUrl}
                              alt="ক্যালিব্রেশনের আগে"
                              className="size-full object-cover"
                            />
                          </div>
                          <p className="text-center text-[11px] font-semibold text-muted-foreground">
                            আগে (মূল ছবি)
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <div className="aspect-square overflow-hidden rounded-xl border-2 border-primary bg-background">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={processed.calibratedRoiUrl}
                              alt="হোয়াইট-ব্যালেন্সের পরে"
                              className="size-full object-cover"
                            />
                          </div>
                          <p className="text-center text-[11px] font-bold text-primary">
                            পরে (ক্যালিব্রেটেড)
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
                        <span
                          className="inline-block size-4 shrink-0 rounded-full border border-border"
                          style={{ backgroundColor: processed.whiteSwatchCss }}
                          title="White reference color"
                        />
                        <span>
                          সাদা রেফারেন্স:{' '}
                          <strong className="font-mono text-foreground tabular-nums">
                            RGB({processed.input.whiteRef.meanRgb.map(Math.round).join(', ')})
                          </strong>
                        </span>
                        <span className="ml-auto font-mono text-[11px] tabular-nums">
                          L* {processed.input.roiLab.L.toFixed(0)} • a*{' '}
                          {processed.input.roiLab.medianA.toFixed(1)} • b*{' '}
                          {processed.input.roiLab.medianB.toFixed(1)}
                        </span>
                      </div>

                      {processed.localWarningsBn.length > 0 ? (
                        <div className="space-y-1 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                          <div className="flex items-center gap-1.5 font-bold">
                            <AlertTriangle aria-hidden="true" className="size-3.5" />
                            <span>মান যাচাই সতর্কতা (Quality Gate):</span>
                          </div>
                          <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
                            {processed.localWarningsBn.map((w) => (
                              <li key={w}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
                          <span>ছবির মান ও হোয়াইট-ব্যালেন্স ঠিক আছে।</span>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {!useWhitePaper && (
                  <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    সাদা কাগজ ছাড়া অটো ক্যালিব্রেশন চালু আছে — ফলাফলের নির্ভরযোগ্যতা কম হবে।
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
