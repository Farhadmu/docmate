'use client';

import { Check, Eye, Hand, ScanEye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { ScreeningSite } from '@/lib/patient-assistant/client/types';

interface SiteSelectorProps {
  value: ScreeningSite;
  onChange: (site: ScreeningSite) => void;
}

const SITE_OPTIONS: Array<{
  id: ScreeningSite;
  titleBn: string;
  subtitleEn: string;
  targetBn: string;
  howToBn: string;
  metricBadge: string;
  Icon: typeof Eye;
}> = [
  {
    id: 'conjunctiva',
    titleBn: 'চোখের নিচের পাতা',
    subtitleEn: 'Palpebral Conjunctiva',
    targetBn: 'রক্তস্বল্পতা (Anemia)',
    howToBn: 'পরিষ্কার আঙুলে নিচের পাতা আলতো টেনে লালচে ভেতরের অংশ দেখান।',
    metricBadge: 'a* লালচে সূচক',
    Icon: ScanEye,
  },
  {
    id: 'nailbed',
    titleBn: 'হাতের নখের গোড়া',
    subtitleEn: 'Fingernail Bed',
    targetBn: 'রক্তস্বল্পতা (Anemia)',
    howToBn: 'সাদা কাগজের পাশে হাতের আঙুল রাখুন (নেইলপলিশ ছাড়া, চাপ না দিয়ে)।',
    metricBadge: 'a* লালচে সূচক',
    Icon: Hand,
  },
  {
    id: 'sclera',
    titleBn: 'চোখের সাদা অংশ',
    subtitleEn: 'Sclera (White of Eye)',
    targetBn: 'জন্ডিস (Jaundice)',
    howToBn: 'উপরের দিকে তাকিয়ে চোখের নিচের সাদা অংশটি প্রাকৃতিক আলোতে দেখান।',
    metricBadge: 'b* হলদে সূচক',
    Icon: Eye,
  },
];

export function SiteSelector({ value, onChange }: SiteSelectorProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-[11px] font-bold">
            ধাপ ১
          </Badge>
          <h3 className="text-sm font-extrabold text-foreground sm:text-base">
            কোন অংশটি স্ক্যান করবেন?
          </h3>
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          রক্তস্বল্পতা (Anemia) বা জন্ডিস (Jaundice) নির্বাচন করুন
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SITE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          const Icon = opt.Icon;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`group relative flex cursor-pointer flex-col items-start gap-2.5 rounded-2xl border-2 p-4 text-left transition-colors ${
                active
                  ? 'border-primary bg-primary/10 shadow-xs'
                  : 'border-border bg-card hover:border-primary/50 hover:bg-primary/5'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div
                  className={`flex size-10 items-center justify-center rounded-xl transition-colors ${
                    active ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'
                  }`}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </div>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-bold ${
                    active ? 'border-primary bg-background text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {opt.metricBadge}
                </Badge>
              </div>

              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold text-foreground">{opt.titleBn}</span>
                  {active && (
                    <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check aria-hidden="true" className="size-3" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-primary">
                  {opt.targetBn} • {opt.subtitleEn}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">{opt.howToBn}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
