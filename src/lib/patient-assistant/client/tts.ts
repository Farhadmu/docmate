export interface BanglaVoiceInfo {
  supported: boolean;
  hasBanglaVoice: boolean;
  voiceName: string | null;
  voiceLang: string | null;
}

interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

function selectBestBanglaVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const bnBd = voices.find((v) => v.lang.toLowerCase() === 'bn-bd');
  if (bnBd) return bnBd;
  const bnIn = voices.find((v) => v.lang.toLowerCase() === 'bn-in');
  if (bnIn) return bnIn;
  const anyBn = voices.find((v) => v.lang.toLowerCase().startsWith('bn'));
  if (anyBn) return anyBn;
  return voices.find((v) => /bangla|bengali/i.test(v.name)) ?? null;
}

export function getBanglaVoiceInfo(): BanglaVoiceInfo {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { supported: false, hasBanglaVoice: false, voiceName: null, voiceLang: null };
  }
  const voices = window.speechSynthesis.getVoices();
  const best = selectBestBanglaVoice(voices);
  return {
    supported: true,
    hasBanglaVoice: Boolean(best),
    voiceName: best?.name ?? null,
    voiceLang: best?.lang ?? null,
  };
}

function splitIntoChunks(text: string, maxLen = 155): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const rawSentences = normalized
    .split(/(?<=[।.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }
    const words = sentence.split(' ');
    let current = '';
    for (const word of words) {
      if (current && current.length + word.length + 1 > maxLen) {
        chunks.push(current);
        current = word;
      } else {
        current = current ? `${current} ${word}` : word;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

let activeSessionId = 0;

export function stopBanglaSpeech(): void {
  activeSessionId += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function pauseBanglaSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeBanglaSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

export function speakBanglaText(text: string, options: SpeakOptions = {}): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onError?.('এই ব্রাউজারে ভয়েস প্লেব্যাক সমর্থিত নয়।');
    return;
  }

  const chunks = splitIntoChunks(text);
  if (chunks.length === 0) {
    options.onError?.('শোনার জন্য কোনো টেক্সট পাওয়া যায়নি।');
    return;
  }

  stopBanglaSpeech();
  const sessionId = activeSessionId;
  const synth = window.speechSynthesis;
  const bestVoice = selectBestBanglaVoice(synth.getVoices());
  const rate = options.rate ?? 0.92;

  let index = 0;
  options.onStart?.();

  const speakNext = () => {
    if (sessionId !== activeSessionId) return;
    if (index >= chunks.length) {
      options.onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = bestVoice?.lang || 'bn-BD';
    if (bestVoice) utterance.voice = bestVoice;
    utterance.rate = rate;
    utterance.pitch = 1.0;

    utterance.onend = () => {
      if (sessionId !== activeSessionId) return;
      index += 1;
      speakNext();
    };

    utterance.onerror = (event) => {
      if (sessionId !== activeSessionId) return;
      if (event.error === 'canceled' || event.error === 'interrupted') return;
      options.onError?.('বাংলা অডিও চালু করতে সমস্যা হয়েছে।');
      options.onEnd?.();
    };

    synth.speak(utterance);
  };

  speakNext();
}
