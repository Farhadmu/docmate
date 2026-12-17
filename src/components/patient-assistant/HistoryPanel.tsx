'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  FileText,
  FlaskConical,
  History,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateBn } from '@/lib/patient-assistant/client/formatBn';
import type {
  DecodedDocumentResult,
  HistoryListItem,
} from '@/lib/patient-assistant/client/types';

interface HistoryPanelProps {
  items: HistoryListItem[];
  onSelect: (record: DecodedDocumentResult) => void;
  onDelete: (id: string) => void;
}

export function HistoryPanel({ items, onSelect, onDelete }: HistoryPanelProps) {
  const [filter, setFilter] = useState<'all' | 'prescription' | 'lab_report'>('all');

  const visibleItems = items.filter((item) =>
    filter === 'all' ? true : item.documentType === filter
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            <History aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-foreground sm:text-lg">
              সংরক্ষিত প্রেসক্রিপশন ও রিপোর্ট
            </h2>
            <p className="text-xs text-muted-foreground">
              ডাটাবেস ও লোকাল ব্রাউজার হিস্ট্রিতে সংরক্ষিত ডিকোড তালিকা
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="ইতিহাস ফিল্টার"
          className="flex items-center gap-1 rounded-xl border border-border bg-muted/50 p-1"
        >
          {(
            [
              { key: 'all', label: 'সব' },
              { key: 'prescription', label: 'প্রেসক্রিপশন' },
              { key: 'lab_report', label: 'ল্যাব রিপোর্ট' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                filter === f.key
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <Card className="border-2 border-dashed border-border bg-card">
          <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
              <History aria-hidden="true" className="size-7" />
            </div>
            <p className="text-base font-bold text-foreground">
              এখনো কোনো রেকর্ড সংরক্ষিত নেই
            </p>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
              প্রেসক্রিপশন বা ল্যাব রিপোর্ট বিশ্লেষণ করলে (অথবা ডেমো চালালে) তা স্বয়ংক্রিয়ভাবে এখানে সংরক্ষিত থাকবে।
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleItems.map((item) => {
            const isRx = item.documentType === 'prescription';
            return (
              <Card
                key={item.id}
                className="border-border bg-card transition-colors hover:border-primary/50"
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border ${
                          isRx
                            ? 'border-primary/30 bg-primary/10 text-primary'
                            : 'border-border bg-muted text-foreground'
                        }`}
                      >
                        {isRx ? (
                          <FileText aria-hidden="true" className="size-4" />
                        ) : (
                          <FlaskConical aria-hidden="true" className="size-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-foreground sm:text-base">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDateBn(item.createdAt)}
                        </p>
                      </div>
                    </div>

                    {item.hasLowConfidenceItems && (
                      <Badge className="gap-1 border border-amber-500/40 bg-amber-500/15 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        <AlertTriangle aria-hidden="true" className="size-3" />
                        <span>অস্পষ্ট</span>
                      </Badge>
                    )}
                  </div>

                  <p className="mt-3.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {item.summaryText}
                  </p>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onSelect(item.record)}
                      className="h-10 gap-1.5 rounded-xl px-4 text-xs font-bold"
                    >
                      <span>বিস্তারিত দেখুন</span>
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onDelete(item.id)}
                      className="text-destructive hover:bg-destructive/10"
                      aria-label="রেকর্ড মুছুন"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
