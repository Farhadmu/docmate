'use client';

import { useRef, useState } from 'react';
import {
  Camera,
  FileWarning,
  FlaskConical,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Volume2,
  Wifi,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  compressMedicalImage,
  formatBytes,
  type CompressedImageResult,
} from '@/lib/patient-assistant/client/compressImage';

interface ImageUploaderProps {
  mode: 'prescription' | 'lab_report';
  isProcessing: boolean;
  onAnalyze: (file: File) => void;
  onLoadDemo: (demoKey: 'rx_clear' | 'rx_illegible' | 'lab_report') => void;
}

export function ImageUploader({
  mode,
  isProcessing,
  onAnalyze,
  onLoadDemo,
}: ImageUploaderProps) {
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [selected, setSelected] = useState<CompressedImageResult | null>(null);

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('অনুগ্রহ করে একটি বৈধ ছবি (JPG/PNG/WebP) বাছাই করুন।');
      return;
    }

    setIsCompressing(true);
    try {
      const compressed = await compressMedicalImage(file);
      if (selected?.previewUrl) {
        URL.revokeObjectURL(selected.previewUrl);
      }
      setSelected(compressed);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ছবি প্রস্তুত করতে সমস্যা হয়েছে।');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleClear = () => {
    if (selected?.previewUrl) {
      URL.revokeObjectURL(selected.previewUrl);
    }
    setSelected(null);
    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const isPrescription = mode === 'prescription';

  return (
    <div className="no-print space-y-5">
      <Card
        className={`border-2 border-dashed transition-colors duration-150 ${
          isDragging
            ? 'border-primary bg-primary/10 shadow-sm'
            : 'border-primary/40 bg-card hover:border-primary'
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFilePicked(e.dataTransfer.files?.[0]);
        }}
      >
        <CardContent className="p-6 sm:p-10">
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            className="hidden"
            onChange={(e) => void handleFilePicked(e.target.files?.[0])}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handleFilePicked(e.target.files?.[0])}
          />

          {!selected ? (
            <div className="flex flex-col items-center text-center">
              <div className="mb-5 flex size-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
                <UploadCloud aria-hidden="true" className="size-8" />
              </div>

              <Badge variant="secondary" className="mb-3 font-bold">
                {isPrescription ? 'প্রেসক্রিপশন ডিকোডার' : 'ডায়াগনস্টিক রিপোর্ট বিশ্লেষক'}
              </Badge>

              <h2 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                {isPrescription
                  ? 'প্রেসক্রিপশনের ছবি তুলুন বা আপলোড করুন'
                  : 'ডায়াগনস্টিক ল্যাব রিপোর্টের ছবি দিন'}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                {isPrescription
                  ? 'ডাক্তারের হাতে লেখা প্রেসক্রিপশন থেকে সকাল-দুপুর-রাত অনুযায়ী পরিষ্কার বাংলা সময়সূচী ও ভয়েস নির্দেশনা তৈরি হবে।'
                  : 'CBC, Blood Sugar, Lipid Profile বা Creatinine রিপোর্ট থেকে উচ্চ/নিম্ন মান স্পষ্ট সূচকে ও সহজ বাংলায় ব্যাখ্যা করা হবে।'}
              </p>

              <div className="mt-7 flex w-full max-w-md flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={isCompressing || isProcessing}
                  className="h-12 flex-1 gap-2 rounded-xl text-sm font-bold shadow-xs"
                >
                  <Camera aria-hidden="true" className="size-4" />
                  <span>ক্যামেরা দিয়ে তুলুন</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => galleryInputRef.current?.click()}
                  disabled={isCompressing || isProcessing}
                  className="h-12 flex-1 gap-2 rounded-xl border border-primary/30 text-sm font-bold"
                >
                  <ImagePlus aria-hidden="true" className="size-4 text-primary" />
                  <span>গ্যালারি থেকে বাছাই</span>
                </Button>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 font-medium">
                  <Wifi aria-hidden="true" className="size-3.5 text-primary" />
                  স্বয়ংক্রিয় লো-ব্যান্ডউইথ কম্প্রেশন
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 font-medium">
                  <ShieldCheck aria-hidden="true" className="size-3.5 text-primary" />
                  অস্পষ্ট লেখা সেফটি গার্ডরেল
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 font-medium">
                  <Volume2 aria-hidden="true" className="size-3.5 text-primary" />
                  বাংলা ভয়েস নির্দেশনা
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6 md:flex-row md:items-center">
              <Dialog>
                <div className="relative mx-auto w-full max-w-xs shrink-0 overflow-hidden rounded-2xl border border-border bg-muted md:mx-0 md:w-60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selected.previewUrl}
                    alt="নির্বাচিত মেডিকেল ডকুমেন্ট"
                    className="h-48 w-full object-cover"
                  />
                  <DialogTrigger
                    render={
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="absolute right-2.5 bottom-2.5 gap-1.5 bg-background/95 text-xs font-bold shadow-sm"
                      />
                    }
                  >
                    <ZoomIn aria-hidden="true" className="size-3.5 text-primary" />
                    <span>বড় করে দেখুন</span>
                  </DialogTrigger>
                </div>

                <DialogContent className="max-w-3xl">
                  <DialogHeader>
                    <DialogTitle>আপলোডকৃত ছবির প্রিভিউ</DialogTitle>
                  </DialogHeader>
                  <div className="max-h-[75vh] overflow-auto rounded-xl border border-border bg-muted p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selected.previewUrl}
                      alt="পূর্ণ প্রিভিউ"
                      className="mx-auto max-h-[70vh] w-auto rounded-lg object-contain"
                    />
                  </div>
                </DialogContent>
              </Dialog>

              <div className="flex flex-1 flex-col justify-between gap-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="font-bold">
                      রুরাল নেটওয়ার্ক অপ্টিমাইজড
                    </Badge>
                    {selected.savedPercent > 0 ? (
                      <Badge variant="outline" className="font-semibold tabular-nums">
                        {formatBytes(selected.originalSizeBytes)} →{' '}
                        {formatBytes(selected.compressedSizeBytes)} ({selected.savedPercent}% সাশ্রয়)
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground tabular-nums">
                        সাইজ: {formatBytes(selected.compressedSizeBytes)}
                      </Badge>
                    )}
                  </div>

                  <h3 className="mt-3 text-lg font-bold text-foreground">
                    ছবি বিশ্লেষণের জন্য প্রস্তুত
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    নিচের বাটনে চাপ দিলে Gemini Vision ও ক্লিনিক্যাল সেফটি গার্ডরেল দিয়ে ডিকোড শুরু হবে।
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    onClick={() => onAnalyze(selected.file)}
                    disabled={isProcessing || isCompressing}
                    className="h-12 gap-2 rounded-xl px-6 text-sm font-bold shadow-xs"
                  >
                    <Sparkles aria-hidden="true" className="size-4" />
                    <span>{isProcessing ? 'বিশ্লেষণ চলছে...' : 'বিশ্লেষণ শুরু করুন'}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleClear}
                    disabled={isProcessing}
                    className="h-12 gap-2 rounded-xl px-4 text-sm font-bold"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    <span>বাতিল</span>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardContent className="flex flex-col gap-3.5 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5 text-xs font-bold text-foreground sm:text-sm">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Zap aria-hidden="true" className="size-4" />
            </span>
            <span>তাৎক্ষণিক ডেমো (ছবি ছাড়াই ১ ক্লিকে টেস্ট করুন):</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {isPrescription ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onLoadDemo('rx_clear')}
                  disabled={isProcessing}
                  className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                >
                  <Sparkles aria-hidden="true" className="size-3.5 text-primary" />
                  <span>স্যাম্পল প্রেসক্রিপশন (পরিষ্কার)</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onLoadDemo('rx_illegible')}
                  disabled={isProcessing}
                  className="h-10 gap-1.5 rounded-xl border-amber-500/40 bg-amber-500/10 px-3.5 text-xs font-bold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                >
                  <FileWarning aria-hidden="true" className="size-3.5" />
                  <span>অস্পষ্ট লেখা (সেফটি টেস্ট)</span>
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onLoadDemo('lab_report')}
                disabled={isProcessing}
                className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
              >
                <FlaskConical aria-hidden="true" className="size-3.5 text-primary" />
                <span>স্যাম্পল Blood Sugar + CBC রিপোর্ট</span>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
