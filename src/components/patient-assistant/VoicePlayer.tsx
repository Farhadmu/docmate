'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Square, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fetchBanglaAudioBlob } from '@/lib/patient-assistant/client/api';
import {
  getBanglaVoiceInfo,
  pauseBanglaSpeech,
  resumeBanglaSpeech,
  speakBanglaText,
  stopBanglaSpeech,
} from '@/lib/patient-assistant/client/tts';

interface VoicePlayerProps {
  text: string;
  label?: string;
}

export function VoicePlayer({
  text,
  label = 'শুনুন (বাংলা ভয়েস গাইড)',
}: VoicePlayerProps) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [prevText, setPrevText] = useState(text);
  const [rate, setRate] = useState<number>(1.0);
  const [modeUsed, setModeUsed] = useState<'audio' | 'speech'>('audio');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cachedAudioRef = useRef<{ text: string; url: string } | null>(null);

  if (text !== prevText) {
    setPrevText(text);
    setStatus('idle');
  }

  const cleanupAudioElement = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    stopBanglaSpeech();
  };

  useEffect(() => {
    cleanupAudioElement();
    if (cachedAudioRef.current && cachedAudioRef.current.text !== text) {
      URL.revokeObjectURL(cachedAudioRef.current.url);
      cachedAudioRef.current = null;
    }
  }, [text]);

  useEffect(() => {
    return () => {
      cleanupAudioElement();
      if (cachedAudioRef.current) {
        URL.revokeObjectURL(cachedAudioRef.current.url);
        cachedAudioRef.current = null;
      }
    };
  }, []);

  const handleRateChange = (nextRate: number) => {
    setRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const playFromUrl = async (url: string, playbackRate: number) => {
    cleanupAudioElement();
    const audio = new Audio(url);
    audio.playbackRate = playbackRate;
    audioRef.current = audio;
    setModeUsed('audio');

    audio.onended = () => setStatus('idle');
    audio.onerror = () => {
      setStatus('idle');
      toast.error('বাংলা অডিও প্লে করতে সমস্যা হয়েছে।');
    };

    await audio.play();
    setStatus('playing');
  };

  const handlePlayOrResume = async () => {
    if (status === 'paused') {
      if (modeUsed === 'audio' && audioRef.current) {
        await audioRef.current.play();
        setStatus('playing');
      } else {
        resumeBanglaSpeech();
        setStatus('playing');
      }
      return;
    }

    if (!text.trim()) {
      toast.error('শোনার জন্য কোনো বাংলা টেক্সট পাওয়া যায়নি।');
      return;
    }

    if (cachedAudioRef.current && cachedAudioRef.current.text === text) {
      try {
        await playFromUrl(cachedAudioRef.current.url, rate);
        return;
      } catch {
        // Fall through
      }
    }

    setStatus('loading');
    try {
      const blob = await fetchBanglaAudioBlob(text);
      const url = URL.createObjectURL(blob);
      if (cachedAudioRef.current) {
        URL.revokeObjectURL(cachedAudioRef.current.url);
      }
      cachedAudioRef.current = { text, url };
      await playFromUrl(url, rate);
    } catch (err) {
      const voiceInfo = getBanglaVoiceInfo();
      if (voiceInfo.supported && voiceInfo.hasBanglaVoice) {
        setModeUsed('speech');
        speakBanglaText(text, {
          rate,
          onStart: () => setStatus('playing'),
          onEnd: () => setStatus('idle'),
          onError: (msg) => {
            setStatus('idle');
            toast.error(msg);
          },
        });
        return;
      }

      setStatus('idle');
      toast.error(
        err instanceof Error
          ? err.message
          : 'বাংলা অডিও চালু করা যায়নি।'
      );
    }
  };

  const handlePause = () => {
    if (modeUsed === 'audio' && audioRef.current) {
      audioRef.current.pause();
    } else {
      pauseBanglaSpeech();
    }
    setStatus('paused');
  };

  const handleStop = () => {
    if (modeUsed === 'audio' && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    } else {
      stopBanglaSpeech();
    }
    setStatus('idle');
  };

  return (
    <div
      className={`no-print rounded-2xl border border-l-4 border-l-primary p-4 shadow-xs transition-colors sm:p-5 ${
        status === 'playing'
          ? 'border-primary/50 bg-primary/5'
          : 'border-border bg-card'
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Volume2 aria-hidden="true" className="size-5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-foreground sm:text-base">
                {label}
              </p>
              <Badge
                variant="secondary"
                className="border-primary/30 bg-primary/10 text-[11px] font-bold text-primary"
              >
                bn-BD • বাংলা অডিও
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              স্বাভাবিক বাংলা কণ্ঠে নির্দেশনা শুনতে &ldquo;শুনুন&rdquo; বাটনে চাপ দিন
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {status === 'playing' && (
            <div className="mr-1 flex h-6 items-end gap-1 px-1" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="w-1 animate-pulse rounded-full bg-primary"
                  style={{
                    height: `${12 + ((bar * 7) % 12)}px`,
                    animationDelay: `${bar * 120}ms`,
                  }}
                />
              ))}
            </div>
          )}

          <div
            role="group"
            aria-label="অডিওর গতি"
            className="flex items-center rounded-xl border border-border bg-muted/50 p-1 text-xs"
          >
            <button
              type="button"
              onClick={() => handleRateChange(0.85)}
              aria-pressed={rate < 0.95}
              className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-colors ${
                rate < 0.95
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              ধীরে
            </button>
            <button
              type="button"
              onClick={() => handleRateChange(1.0)}
              aria-pressed={rate >= 0.95}
              className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-colors ${
                rate >= 0.95
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              স্বাভাবিক
            </button>
          </div>

          {status === 'loading' ? (
            <Button type="button" disabled className="h-11 gap-2 rounded-xl px-5 text-sm font-bold">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              <span>প্রস্তুত হচ্ছে...</span>
            </Button>
          ) : status !== 'playing' ? (
            <Button
              type="button"
              onClick={() => void handlePlayOrResume()}
              disabled={!text.trim()}
              className="h-11 gap-2 rounded-xl px-5 text-sm font-bold"
            >
              <Play aria-hidden="true" className="size-4 fill-current" />
              <span>{status === 'paused' ? 'চালু করুন' : 'শুনুন'}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={handlePause}
              className="h-11 gap-2 rounded-xl px-4 text-sm font-bold"
            >
              <Pause aria-hidden="true" className="size-4 text-primary" />
              <span>বিরতি</span>
            </Button>
          )}

          {(status === 'playing' || status === 'paused') && (
            <Button
              type="button"
              variant="destructive"
              size="icon-lg"
              onClick={handleStop}
              className="size-11 rounded-xl"
              aria-label="অডিও বন্ধ করুন"
            >
              <Square aria-hidden="true" className="size-4 fill-current" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
