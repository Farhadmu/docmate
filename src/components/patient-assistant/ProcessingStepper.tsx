'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toBanglaDigits } from '@/lib/patient-assistant/client/formatBn';

const PIPELINE_STEPS = [
  {
    title: '১. ছবি প্রস্তুত ও কম্প্রেশন',
    subtitle: 'লো-ব্যান্ডউইথ অপ্টিমাইজড ফরম্যাটে পাঠানো হচ্ছে',
  },
  {
    title: '২. Gemini Vision স্ট্রাকচার্ড ডিকোডিং',
    subtitle: 'ওষুধের নাম, মাত্রা বা ল্যাব মান পড়া হচ্ছে',
  },
  {
    title: '৩. ক্লিনিক্যাল সেফটি ও কনফিডেন্স গার্ডরেল',
    subtitle: 'অস্পষ্ট লেখা ও অস্বাভাবিক মান যাচাই চলছে',
  },
  {
    title: '৪. সহজ বাংলা শিডিউল ও ভয়েস প্রস্তুতি',
    subtitle: 'সকাল-দুপুর-রাত কার্ড তৈরি হচ্ছে',
  },
];

interface ProcessingStepperProps {
  mode: 'prescription' | 'lab_report';
  onCancel?: () => void;
}

export function ProcessingStepper({ mode, onCancel }: ProcessingStepperProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const stepTimer = window.setInterval(() => {
      setActiveIndex((prev) => (prev < 3 ? prev + 1 : prev));
    }, 1000);
    const secTimer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(secTimer);
    };
  }, []);

  const progressPercent = ((activeIndex + 1) / PIPELINE_STEPS.length) * 100;

  return (
    <Card
      aria-live="polite"
      aria-busy="true"
      className="border-primary/40 bg-card shadow-sm"
    >
      <div className="h-1.5 w-full bg-primary/15">
        <div
          className="h-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <CardContent className="p-6 sm:p-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
              <Sparkles aria-hidden="true" className="size-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground sm:text-lg">
                {mode === 'prescription'
                  ? 'প্রেসক্রিপশন বিশ্লেষণ করা হচ্ছে...'
                  : 'ল্যাব রিপোর্ট বিশ্লেষণ করা হচ্ছে...'}
              </h3>
              <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
                ৪-ধাপের সেফটি পাইপলাইন সক্রিয় • সময়: {toBanglaDigits(elapsedSec)} সেকেন্ড
              </p>
            </div>
          </div>

          {onCancel && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={onCancel}
              className="h-10 gap-1.5 rounded-xl px-4 text-xs font-bold"
            >
              <X aria-hidden="true" className="size-3.5" />
              <span>বাতিল করুন</span>
            </Button>
          )}
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {PIPELINE_STEPS.map((step, idx) => {
            const done = idx < activeIndex;
            const current = idx === activeIndex;
            return (
              <div
                key={step.title}
                className={`flex items-start gap-3 rounded-xl border p-4 transition-colors ${
                  current
                    ? 'border-primary bg-primary/10'
                    : done
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-border bg-muted/40 opacity-75'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {done ? (
                    <CheckCircle2 aria-hidden="true" className="size-5 text-emerald-600 dark:text-emerald-400" />
                  ) : current ? (
                    <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary" />
                  ) : (
                    <ShieldCheck aria-hidden="true" className="size-5 text-muted-foreground" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">{step.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{step.subtitle}</p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
