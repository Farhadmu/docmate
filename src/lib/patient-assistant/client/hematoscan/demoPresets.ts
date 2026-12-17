import type { HematoSymptoms, NormalizedBox, ScreeningSite } from '../types';

export interface HematoDemoPreset {
  id: string;
  titleBn: string;
  subtitleBn: string;
  expectedBadge: 'GREEN' | 'YELLOW' | 'RED' | 'RETAKE';
  site: ScreeningSite;
  useWhitePaper: boolean;
  roiBox: NormalizedBox;
  whiteBox: NormalizedBox;
  symptoms: HematoSymptoms;
}

export const HEMATO_DEMO_PRESETS: HematoDemoPreset[] = [
  {
    id: 'normal_nailbed_warm',
    titleBn: 'স্বাভাবিক নখ + সাদা কাগজ (উষ্ণ আলো)',
    subtitleBn: 'হোয়াইট-ব্যালেন্স ক্যালিব্রেশন ডেমো • স্বাভাবিক a* সূচক',
    expectedBadge: 'GREEN',
    site: 'nailbed',
    useWhitePaper: true,
    roiBox: { x: 0.14, y: 0.25, w: 0.34, h: 0.45 },
    whiteBox: { x: 0.58, y: 0.25, w: 0.3, h: 0.45 },
    symptoms: {
      pregnant: 'no',
      fatigueDizziness: false,
      darkUrine: false,
      ageGroup: '18_49',
    },
  },
  {
    id: 'anemia_conjunctiva_red',
    titleBn: 'ফ্যাকাশে চোখের পাতা (তীব্র রক্তস্বল্পতা)',
    subtitleBn: 'গর্ভাবস্থা + মাথা ঘোরা • উচ্চ ঝুঁকি (RED) রেফারাল ডেমো',
    expectedBadge: 'RED',
    site: 'conjunctiva',
    useWhitePaper: true,
    roiBox: { x: 0.14, y: 0.28, w: 0.36, h: 0.38 },
    whiteBox: { x: 0.58, y: 0.25, w: 0.3, h: 0.45 },
    symptoms: {
      pregnant: 'yes',
      fatigueDizziness: true,
      darkUrine: false,
      ageGroup: '18_49',
    },
  },
  {
    id: 'jaundice_sclera_red',
    titleBn: 'হলুদ চোখের সাদা অংশ (জন্ডিস)',
    subtitleBn: 'গাঢ় প্রস্রাব + উচ্চ b* সূচক • জরুরি রেফারাল ডেমো',
    expectedBadge: 'RED',
    site: 'sclera',
    useWhitePaper: true,
    roiBox: { x: 0.14, y: 0.28, w: 0.36, h: 0.38 },
    whiteBox: { x: 0.58, y: 0.25, w: 0.3, h: 0.45 },
    symptoms: {
      pregnant: 'not_applicable',
      fatigueDizziness: false,
      darkUrine: true,
      ageGroup: '18_49',
    },
  },
  {
    id: 'glare_blur_retake',
    titleBn: 'ঝাপসা / ফ্ল্যাশ-গ্লেয়ার ছবি (Quality Gate)',
    subtitleBn: 'স্বয়ংক্রিয় বাতিল ও পুনরায় ছবি তোলার নির্দেশনা ডেমো',
    expectedBadge: 'RETAKE',
    site: 'conjunctiva',
    useWhitePaper: true,
    roiBox: { x: 0.14, y: 0.28, w: 0.36, h: 0.38 },
    whiteBox: { x: 0.58, y: 0.25, w: 0.3, h: 0.45 },
    symptoms: {
      pregnant: 'no',
      fatigueDizziness: false,
      darkUrine: false,
      ageGroup: '18_49',
    },
  },
];

function addFineTexture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  amplitude: number,
  seedStart: number
) {
  const img = ctx.getImageData(x, y, w, h);
  const d = img.data;
  let seed = seedStart;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const delta = ((seed & 0xff) / 255 - 0.5) * 2 * amplitude;
    d[i] = Math.min(255, Math.max(0, d[i] + delta));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + delta));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + delta));
  }
  ctx.putImageData(img, x, y);
}

export async function generateDemoPresetFile(presetId: string): Promise<File> {
  const width = 800;
  const height = 560;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = '#5c4a3a';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgb(238, 216, 176)';
  ctx.fillRect(435, 90, 300, 380);
  addFineTexture(ctx, 435, 90, 300, 380, 4, 42);

  if (presetId === 'normal_nailbed_warm') {
    ctx.fillStyle = 'rgb(198, 148, 102)';
    ctx.beginPath();
    ctx.roundRect(75, 85, 315, 395, 70);
    ctx.fill();

    ctx.fillStyle = 'rgb(212, 134, 108)';
    ctx.beginPath();
    ctx.roundRect(102, 128, 260, 275, 42);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 95, 75, 0.25)';
    ctx.lineWidth = 2;
    for (let lx = 125; lx < 345; lx += 14) {
      ctx.beginPath();
      ctx.moveTo(lx, 145);
      ctx.lineTo(lx, 385);
      ctx.stroke();
    }
    addFineTexture(ctx, 100, 125, 265, 280, 10, 101);
  } else if (presetId === 'anemia_conjunctiva_red') {
    ctx.fillStyle = 'rgb(185, 138, 96)';
    ctx.fillRect(70, 95, 330, 360);

    ctx.fillStyle = 'rgb(218, 178, 144)';
    ctx.beginPath();
    ctx.ellipse(240, 265, 155, 115, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(195, 130, 110, 0.35)';
    ctx.lineWidth = 1.5;
    for (let y = 200; y <= 330; y += 18) {
      ctx.beginPath();
      ctx.moveTo(115, y);
      ctx.quadraticCurveTo(240, y + 12, 365, y - 4);
      ctx.stroke();
    }
    addFineTexture(ctx, 90, 150, 300, 230, 9, 202);
  } else if (presetId === 'jaundice_sclera_red') {
    ctx.fillStyle = 'rgb(175, 130, 92)';
    ctx.fillRect(70, 95, 330, 360);

    ctx.fillStyle = 'rgb(225, 198, 114)';
    ctx.beginPath();
    ctx.ellipse(240, 265, 155, 110, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(190, 150, 75, 0.3)';
    ctx.lineWidth = 1.5;
    for (let y = 205; y <= 325; y += 22) {
      ctx.beginPath();
      ctx.moveTo(120, y);
      ctx.quadraticCurveTo(235, y - 10, 355, y + 5);
      ctx.stroke();
    }
    addFineTexture(ctx, 95, 155, 290, 220, 9, 303);
  } else {
    ctx.fillStyle = 'rgb(210, 175, 150)';
    ctx.fillRect(70, 95, 330, 360);
    const grad = ctx.createRadialGradient(240, 265, 25, 240, 265, 130);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.55, 'rgba(254, 253, 252, 0.98)');
    grad.addColorStop(1, 'rgba(210, 175, 150, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(70, 95, 330, 360);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('ডেমো ছবি তৈরি করা যায়নি।'));
          return;
        }
        resolve(new File([blob], `${presetId}.jpg`, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.92
    );
  });
}
