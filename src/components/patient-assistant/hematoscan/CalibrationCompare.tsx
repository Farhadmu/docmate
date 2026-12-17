'use client';

import { ArrowRight, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ProcessedCapture } from '@/lib/patient-assistant/client/types';

interface CalibrationCompareProps {
  capture: ProcessedCapture;
}

export function CalibrationCompare({ capture }: CalibrationCompareProps) {
  const [rw, gw, bw] = capture.input.whiteRef.meanRgb;
  const gains = [
    (255 / Math.max(1, rw)).toFixed(2),
    (255 / Math.max(1, gw)).toFixed(2),
    (255 / Math.max(1, bw)).toFixed(2),
  ];

  return (
    <div className="space-y-3.5 rounded-2xl border border-border bg-card p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles aria-hidden="true" className="size-3.5" />
          </span>
          <h4 className="text-xs font-bold text-foreground sm:text-sm">
            হোয়াইট-ব্যালেন্স ক্যালিব্রেশন তুলনা (Before / After)
          </h4>
        </div>
        <Badge
          variant="outline"
          className={
            capture.input.referenceMode === 'white_paper'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-[11px] font-bold text-emerald-700 dark:text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/10 text-[11px] font-bold text-amber-800 dark:text-amber-300'
          }
        >
          {capture.input.referenceMode === 'white_paper'
            ? 'সাদা কাগজ ক্যালিব্রেটেড'
            : 'অটো ক্যালিব্রেশন (নিম্ন আস্থা)'}
        </Badge>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="space-y-1.5">
          <div className="aspect-square overflow-hidden rounded-xl border border-border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={capture.rawRoiUrl} alt="ক্যালিব্রেশনের আগে" className="size-full object-cover" />
          </div>
          <p className="text-center text-[11px] font-semibold text-muted-foreground">
            আগে (ঘরের আলোতে)
          </p>
        </div>

        <div className="flex size-8 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
          <ArrowRight aria-hidden="true" className="size-4" />
        </div>

        <div className="space-y-1.5">
          <div className="aspect-square overflow-hidden rounded-xl border-2 border-primary bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={capture.calibratedRoiUrl}
              alt="হোয়াইট-ব্যালেন্সের পরে"
              className="size-full object-cover"
            />
          </div>
          <p className="text-center text-[11px] font-bold text-primary">পরে (নিরপেক্ষ রং)</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-[11px] text-muted-foreground">
        <span
          className="inline-block size-4 shrink-0 rounded-full border border-border"
          style={{ backgroundColor: capture.whiteSwatchCss }}
        />
        <span>
          সাদা কাগজের RGB:{' '}
          <strong className="font-mono text-foreground tabular-nums">
            ({Math.round(rw)}, {Math.round(gw)}, {Math.round(bw)})
          </strong>
        </span>
        <span className="ml-auto font-mono text-[11px] font-bold text-primary tabular-nums">
          Gain ×({gains.join(', ')})
        </span>
      </div>
    </div>
  );
}
