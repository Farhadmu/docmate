import type {
  CaptureInput,
  NormalizedBox,
  ProcessedCapture,
  ReferenceMode,
  ScreeningSite,
} from '../types';
import { evaluateQuality, glareRatio, laplacianVariance } from './qualityMetrics';
import { computeRoiLabStats } from './roiStats';
import {
  applyWhiteBalance,
  estimateWhiteFromFrame,
  evaluateWhiteReference,
  sampleWhiteReference,
} from './whiteBalance';

const MAX_FRAME_DIM = 1600;
const MAX_PREVIEW_DIM = 512;
const BLUR_ANALYSIS_DIM = 256;

const WARNING_TEXT_BN: Record<string, string> = {
  overexposed: 'সাদা কাগজ অতিরিক্ত উজ্জ্বল — কাগজটি সরাসরি আলো থেকে একটু সরিয়ে রাখুন।',
  too_dark: 'সাদা কাগজ খুব অন্ধকার — আরও উজ্জ্বল আলোতে ছবি তুলুন।',
  uneven: 'সাদা কাগজে ছায়া পড়েছে — কাগজে সমান আলো রাখুন।',
  too_small: 'সাদা কাগজের বক্সটি খুব ছোট — বক্সটি বড় করে কাগজের উপর রাখুন।',
  not_neutral:
    'সাদা রেফারেন্স বক্সটি সাদা কাগজের ওপর নেই (ত্বক বা রঙিন অংশ দেখা যাচ্ছে) — নীল ড্যাশ বক্সটি সাদা কাগজের ওপর সরিয়ে নিন।',
  boxes_overlap:
    'দুটি বক্স একে অপরের ওপর পড়ে গেছে — নীল ড্যাশ বক্সটি সাদা কাগজের ওপর এবং সবুজ বক্সটি নখ/চোখের ওপর আলাদা করে রাখুন।',
  blurry: 'ছবি ঝাপসা মনে হচ্ছে — ফোন স্থির রেখে আবার তুলুন।',
  glare: 'ফ্ল্যাশ বা আলোর প্রতিফলন দেখা যাচ্ছে — ফ্ল্যাশ বন্ধ করে তুলুন।',
  roi_too_small: 'লক্ষ্য অংশের বক্সটি খুব ছোট — বক্সটি বড় করুন।',
  low_valid: 'লক্ষ্য বক্সে টিস্যুর রং পরিষ্কার নয় — বক্সটি শুধু চোখের পাতা/নখ/চোখের সাদা অংশে রাখুন।',
};

export async function loadImageSource(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = Math.min(1, MAX_FRAME_DIM / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(bitmap, 0, 0, width, height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

function rasterize(source: CanvasImageSource & { width: number; height: number }) {
  if (
    typeof HTMLCanvasElement !== 'undefined' &&
    source instanceof HTMLCanvasElement &&
    Math.max(source.width, source.height) <= MAX_FRAME_DIM
  ) {
    const ctx = source.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      return { canvas: source, ctx, width: source.width, height: source.height };
    }
  }
  const scale = Math.min(1, MAX_FRAME_DIM / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(source, 0, 0, width, height);
  return { canvas, ctx, width, height };
}

function boxToPixels(box: NormalizedBox, width: number, height: number) {
  const x = Math.max(0, Math.floor(box.x * width));
  const y = Math.max(0, Math.floor(box.y * height));
  const w = Math.max(1, Math.min(width - x, Math.round(box.w * width)));
  const h = Math.max(1, Math.min(height - y, Math.round(box.h * height)));
  return { x, y, w, h };
}

function imageDataToBlob(data: ImageData, maxDim: number): Promise<{ blob: Blob; url: string }> {
  const src = document.createElement('canvas');
  src.width = data.width;
  src.height = data.height;
  src.getContext('2d')!.putImageData(data, 0, 0);

  const scale = Math.min(1, maxDim / Math.max(data.width, data.height));
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(data.width * scale));
  out.height = Math.max(1, Math.round(data.height * scale));
  out.getContext('2d')!.drawImage(src, 0, 0, out.width, out.height);

  return new Promise((resolve, reject) => {
    out.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode preview image'));
          return;
        }
        resolve({ blob, url: URL.createObjectURL(blob) });
      },
      'image/jpeg',
      0.9
    );
  });
}

function downscaleForBlur(data: ImageData) {
  const scale = Math.min(1, BLUR_ANALYSIS_DIM / Math.max(data.width, data.height));
  const src = document.createElement('canvas');
  src.width = data.width;
  src.height = data.height;
  src.getContext('2d')!.putImageData(data, 0, 0);
  const out = document.createElement('canvas');
  out.width = Math.max(3, Math.round(data.width * scale));
  out.height = Math.max(3, Math.round(data.height * scale));
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return ctx.getImageData(0, 0, out.width, out.height);
}

export async function processCapture(params: {
  source: CanvasImageSource & { width: number; height: number };
  site: ScreeningSite;
  roiBox: NormalizedBox;
  whiteBox: NormalizedBox | null;
}): Promise<ProcessedCapture> {
  const { ctx, width, height } = rasterize(params.source);

  const roiPx = boxToPixels(params.roiBox, width, height);
  const roiData = ctx.getImageData(roiPx.x, roiPx.y, roiPx.w, roiPx.h);

  let referenceMode: ReferenceMode = 'white_paper';
  let whiteStats;
  if (params.whiteBox) {
    const wPx = boxToPixels(params.whiteBox, width, height);
    whiteStats = sampleWhiteReference(ctx.getImageData(wPx.x, wPx.y, wPx.w, wPx.h).data);
  } else {
    referenceMode = 'auto_estimate';
    whiteStats = estimateWhiteFromFrame(ctx.getImageData(0, 0, width, height).data);
  }

  const calibratedPixels = applyWhiteBalance(roiData.data, whiteStats.meanRgb);
  const calibratedData = new ImageData(calibratedPixels, roiData.width, roiData.height);

  const lab = computeRoiLabStats(calibratedPixels, params.site);
  const blurSample = downscaleForBlur(roiData);
  const blurScore = laplacianVariance(blurSample.data, blurSample.width, blurSample.height);
  const quality = {
    blurScore,
    glareRatio: glareRatio(roiData.data),
    roiPixelCount: roiPx.w * roiPx.h,
  };

  const warningKeys: string[] = [
    ...(referenceMode === 'white_paper' ? evaluateWhiteReference(whiteStats) : []),
    ...evaluateQuality(quality),
  ];
  if (params.whiteBox) {
    const ix = Math.max(
      0,
      Math.min(params.roiBox.x + params.roiBox.w, params.whiteBox.x + params.whiteBox.w) -
        Math.max(params.roiBox.x, params.whiteBox.x)
    );
    const iy = Math.max(
      0,
      Math.min(params.roiBox.y + params.roiBox.h, params.whiteBox.y + params.whiteBox.h) -
        Math.max(params.roiBox.y, params.whiteBox.y)
    );
    const inter = ix * iy;
    const minArea = Math.min(params.roiBox.w * params.roiBox.h, params.whiteBox.w * params.whiteBox.h);
    if (minArea > 0 && inter / minArea > 0.25) {
      warningKeys.push('boxes_overlap');
    }
  }
  if (lab.validPixelRatio < 0.4) warningKeys.push('low_valid');

  const [raw, calibrated] = await Promise.all([
    imageDataToBlob(roiData, MAX_PREVIEW_DIM),
    imageDataToBlob(calibratedData, MAX_PREVIEW_DIM),
  ]);

  const input: CaptureInput = {
    site: params.site,
    referenceMode,
    whiteRef: {
      meanRgb: whiteStats.meanRgb,
      luminance: whiteStats.luminance,
      stdDev: whiteStats.stdDev,
      clippedRatio: whiteStats.clippedRatio,
    },
    roiLab: {
      L: lab.L,
      a: lab.a,
      b: lab.b,
      medianA: lab.medianA,
      medianB: lab.medianB,
      validPixelRatio: lab.validPixelRatio,
    },
    quality,
  };

  const [wr, wg, wb] = whiteStats.meanRgb.map((v) => Math.round(v));
  return {
    input,
    rawRoiBlob: raw.blob,
    calibratedRoiBlob: calibrated.blob,
    rawRoiUrl: raw.url,
    calibratedRoiUrl: calibrated.url,
    whiteSwatchCss: `rgb(${wr}, ${wg}, ${wb})`,
    localWarningsBn: Array.from(new Set(warningKeys)).map((k) => WARNING_TEXT_BN[k] ?? k),
  };
}

export function revokeProcessedCapture(capture: ProcessedCapture | null): void {
  if (!capture) return;
  URL.revokeObjectURL(capture.rawRoiUrl);
  URL.revokeObjectURL(capture.calibratedRoiUrl);
}
