'use client';

import { ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface SafetyBannerProps {
  compact?: boolean;
  isBn?: boolean;
}

export function SafetyBanner({ compact = false, isBn = true }: SafetyBannerProps) {
  return (
    <Alert className="print-only-clean flex items-start gap-3.5 rounded-2xl border border-border border-l-4 border-l-primary bg-card px-4 py-3.5 shadow-xs sm:px-5 sm:py-4">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <ShieldCheck aria-hidden="true" className="size-5" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <AlertTitle className="text-sm font-bold text-foreground sm:text-[15px]">
          {isBn
            ? 'ক্লিনিক্যাল সুরক্ষা নির্দেশিকা (Clinical Safety Notice)'
            : 'Clinical Safety Notice'}
        </AlertTitle>
        <AlertDescription className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          <span className="font-semibold text-primary">
            {isBn
              ? 'শুধুমাত্র ক্লিনিকাল সিদ্ধান্ত সহায়তা। পেশাদার মূল্যায়নের বিকল্প নয়।'
              : 'Clinical decision support only. Not a substitute for professional judgement.'}
          </span>{' '}
          {!compact && (
            <span>
              {isBn
                ? 'এই রোগী সহায়তা টুলটি কোনো রোগ নির্ণয় করে না বা নতুন ওষুধের পরামর্শ দেয় না। ওষুধ সেবন বা রিপোর্টের চূড়ান্ত সিদ্ধান্তের আগে নিবন্ধিত চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন।'
                : 'This assistant helps you understand existing prescriptions, lab reports, and optical screening cues without diagnosing or prescribing. Always consult a licensed physician or pharmacist.'}
            </span>
          )}
        </AlertDescription>
      </div>
    </Alert>
  );
}
