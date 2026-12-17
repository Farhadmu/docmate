import { lumaOf, rgbToLab, round2, type RGB } from './colorScience';

export type ReferenceMode = 'white_paper' | 'auto_estimate';

export interface WhiteReferenceStats {
  meanRgb: RGB;
  luminance: number;
  stdDev: number;
  clippedRatio: number;
  sampleCount: number;
}

export type WhiteReferenceIssue =
  | 'overexposed'
  | 'too_dark'
  | 'uneven'
  | 'too_small'
  | 'not_neutral';

export const WHITE_REF_LIMITS = {
  maxClippedRatio: 0.3,
  minLuminance: 90,
  maxStdDev: 22,
  minSampleCount: 200,
  maxAbsA: 12,
  maxSaturation: 0.45,
} as const;

const TRIM_FRACTION = 0.05;

export function sampleWhiteReference(rgba: Uint8ClampedArray): WhiteReferenceStats {
  const pixelCount = Math.floor(rgba.length / 4);
  if (pixelCount === 0) {
    return {
      meanRgb: [0, 0, 0],
      luminance: 0,
      stdDev: 0,
      clippedRatio: 0,
      sampleCount: 0,
    };
  }

  const lumas = new Float64Array(pixelCount);
  const order = new Uint32Array(pixelCount);
  let clipped = 0;

  for (let i = 0; i < pixelCount; i += 1) {
    const o = i * 4;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    lumas[i] = lumaOf(r, g, b);
    order[i] = i;
    if (r >= 254 || g >= 254 || b >= 254) clipped += 1;
  }

  order.sort((x, y) => lumas[x] - lumas[y]);
  const trim = Math.floor(pixelCount * TRIM_FRACTION);
  const start = trim;
  const end = Math.max(start + 1, pixelCount - trim);

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let sl = 0;
  for (let k = start; k < end; k += 1) {
    const idx = order[k];
    const o = idx * 4;
    sr += rgba[o];
    sg += rgba[o + 1];
    sb += rgba[o + 2];
    sl += lumas[idx];
  }
  const n = end - start;
  const meanL = sl / n;

  let variance = 0;
  for (let k = start; k < end; k += 1) {
    const d = lumas[order[k]] - meanL;
    variance += d * d;
  }

  return {
    meanRgb: [round2(sr / n), round2(sg / n), round2(sb / n)],
    luminance: round2(meanL),
    stdDev: round2(Math.sqrt(variance / n)),
    clippedRatio: round2(clipped / pixelCount),
    sampleCount: n,
  };
}

export function estimateWhiteFromFrame(rgba: Uint8ClampedArray): WhiteReferenceStats {
  const pixelCount = Math.floor(rgba.length / 4);
  const candidates: number[] = [];
  const lumas: number[] = [];
  for (let i = 0; i < pixelCount; i += 1) {
    const o = i * 4;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    if (r >= 254 || g >= 254 || b >= 254) continue;
    candidates.push(i);
    lumas.push(lumaOf(r, g, b));
  }

  if (candidates.length === 0) {
    return {
      meanRgb: [255, 255, 255],
      luminance: 255,
      stdDev: 0,
      clippedRatio: 1,
      sampleCount: 0,
    };
  }

  const idxOrder = candidates.map((_, k) => k).sort((x, y) => lumas[y] - lumas[x]);
  const take = Math.max(1, Math.floor(idxOrder.length * 0.03));
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let sl = 0;
  for (let k = 0; k < take; k += 1) {
    const o = candidates[idxOrder[k]] * 4;
    sr += rgba[o];
    sg += rgba[o + 1];
    sb += rgba[o + 2];
    sl += lumas[idxOrder[k]];
  }

  return {
    meanRgb: [round2(sr / take), round2(sg / take), round2(sb / take)],
    luminance: round2(sl / take),
    stdDev: 0,
    clippedRatio: 0,
    sampleCount: take,
  };
}

export function evaluateWhiteReference(stats: WhiteReferenceStats): WhiteReferenceIssue[] {
  const issues: WhiteReferenceIssue[] = [];
  if (stats.sampleCount < WHITE_REF_LIMITS.minSampleCount) issues.push('too_small');
  if (stats.clippedRatio > WHITE_REF_LIMITS.maxClippedRatio) issues.push('overexposed');
  if (stats.luminance < WHITE_REF_LIMITS.minLuminance) issues.push('too_dark');
  if (stats.stdDev > WHITE_REF_LIMITS.maxStdDev) issues.push('uneven');

  const [r, g, b] = stats.meanRgb;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const saturation = maxC > 0 ? (maxC - minC) / maxC : 0;
  const lab = rgbToLab(stats.meanRgb);
  if (
    Math.abs(lab.a) > WHITE_REF_LIMITS.maxAbsA ||
    saturation > WHITE_REF_LIMITS.maxSaturation
  ) {
    issues.push('not_neutral');
  }
  return issues;
}

export function computeGains(white: RGB): RGB {
  return [
    255 / Math.max(1, white[0]),
    255 / Math.max(1, white[1]),
    255 / Math.max(1, white[2]),
  ];
}

export function calibratePixel(rgb: RGB, white: RGB): RGB {
  const [gr, gg, gb] = computeGains(white);
  return [
    Math.min(255, rgb[0] * gr),
    Math.min(255, rgb[1] * gg),
    Math.min(255, rgb[2] * gb),
  ];
}

export function applyWhiteBalance(
  rgba: Uint8ClampedArray,
  white: RGB
): Uint8ClampedArray<ArrayBuffer> {
  const [gr, gg, gb] = computeGains(white);
  const out = new Uint8ClampedArray(rgba.length);
  for (let o = 0; o < rgba.length; o += 4) {
    out[o] = Math.min(255, Math.round(rgba[o] * gr));
    out[o + 1] = Math.min(255, Math.round(rgba[o + 1] * gg));
    out[o + 2] = Math.min(255, Math.round(rgba[o + 2] * gb));
    out[o + 3] = rgba[o + 3];
  }
  return out;
}
