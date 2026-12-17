'use client';

import {
  AlertOctagon,
  Building2,
  HeartPulse,
  PhoneCall,
  Salad,
  TestTube2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { HematoScanResult } from '@/lib/patient-assistant/client/types';

interface GuidanceCardsProps {
  guidance: HematoScanResult['guidance'];
  overallTier: HematoScanResult['overallTier'];
}

export function GuidanceCards({ guidance, overallTier }: GuidanceCardsProps) {
  const { cards, referral } = guidance;

  const referralCardClass =
    overallTier === 'RED'
      ? 'border-destructive/40 border-l-4 border-l-destructive bg-destructive/10'
      : overallTier === 'YELLOW'
        ? 'border-amber-500/40 border-l-4 border-l-amber-500 bg-amber-500/10'
        : 'border-emerald-500/40 border-l-4 border-l-emerald-600 bg-emerald-500/10';

  const referralIconClass =
    overallTier === 'RED'
      ? 'bg-destructive text-destructive-foreground'
      : overallTier === 'YELLOW'
        ? 'bg-amber-600 text-white'
        : 'bg-emerald-600 text-white';

  return (
    <div className="space-y-5">
      <Card className={referralCardClass}>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${referralIconClass}`}>
              <Building2 aria-hidden="true" className="size-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-extrabold text-foreground sm:text-base">
                {referral.levelBn}
              </h4>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {referral.actionBn}
              </p>
            </div>
          </div>

          {referral.testsBn.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <TestTube2 aria-hidden="true" className="size-3.5 text-primary" />
                নিশ্চিত হতে প্রস্তাবিত ল্যাব টেস্ট:
              </span>
              {referral.testsBn.map((testName) => (
                <Badge key={testName} variant="outline" className="bg-background text-xs font-bold">
                  {testName}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 border-t border-border pt-3.5">
            {referral.helplines.map((h) => (
              <a
                key={h.number}
                href={`tel:${h.number}`}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground shadow-xs transition-colors hover:border-primary hover:bg-primary/10"
              >
                <PhoneCall aria-hidden="true" className="size-3.5 text-primary" />
                <span>
                  {h.labelBn}: <strong className="tabular-nums">{h.number}</strong>
                </span>
              </a>
            ))}
          </div>
        </CardContent>
      </Card>

      {cards.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {cards.map((card) => {
            const Icon =
              card.tone === 'diet' ? Salad : card.tone === 'warning' ? AlertOctagon : HeartPulse;
            const toneStyle =
              card.tone === 'warning'
                ? 'border-border border-l-4 border-l-destructive bg-card'
                : card.tone === 'diet'
                  ? 'border-border border-l-4 border-l-primary bg-card'
                  : 'border-border bg-card';
            const iconBg =
              card.tone === 'warning'
                ? 'border-destructive/40 bg-destructive/10 text-destructive'
                : card.tone === 'diet'
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border bg-muted text-foreground';

            return (
              <Card key={card.id} className={toneStyle}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${iconBg}`}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </div>
                    <h5 className="text-sm font-extrabold text-foreground">{card.titleBn}</h5>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {card.itemsBn.map((item) => (
                      <Badge
                        key={item}
                        variant="outline"
                        className="rounded-lg bg-muted/50 px-2.5 py-1 text-xs font-semibold"
                      >
                        {item}
                      </Badge>
                    ))}
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">{card.tipBn}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
