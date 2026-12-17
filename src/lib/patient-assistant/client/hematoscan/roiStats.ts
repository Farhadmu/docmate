import { median, rgbToLab, round2 } from './colorScience';
import type { ScreeningSite } from '../types';

export interface RoiLabStats {
  L: number;
  a: number;
  b: number;
  medianA: number;
  medianB: number;
  validPixelRatio: number;
  sampledPixels: number;
}

const MAX_SAMPLES = 40000;

export function computeRoiLabStats(
  calibratedRgba: Uint8ClampedArray,
  site: ScreeningSite
): RoiLabStats {
  const pixelCount = Math.floor(calibratedRgba.length / 4);
  if (pixelCount === 0) {
    return { L: 0, a: 0, b: 0, medianA: 0, medianB: 0, validPixelRatio: 0, sampledPixels: 0 };
  }

  const stride = Math.max(1, Math.ceil(pixelCount / MAX_SAMPLES));
  const aValues: number[] = [];
  const bValues: number[] = [];
  let sumL = 0;
  let sumA = 0;
  let sumB = 0;
  let sampled = 0;

  for (let i = 0; i < pixelCount; i += stride) {
    const o = i * 4;
    const r = calibratedRgba[o];
    const g = calibratedRgba[o + 1];
    const b = calibratedRgba[o + 2];
    sampled += 1;

    if (r >= 250 && g >= 250 && b >= 250) continue;
    const lab = rgbToLab([r, g, b]);
    if (lab.L < 15) continue;
    if (site === 'sclera' && lab.a > 20) continue;

    aValues.push(lab.a);
    bValues.push(lab.b);
    sumL += lab.L;
    sumA += lab.a;
    sumB += lab.b;
  }

  const kept = aValues.length;
  if (kept === 0) {
    return { L: 0, a: 0, b: 0, medianA: 0, medianB: 0, validPixelRatio: 0, sampledPixels: sampled };
  }

  return {
    L: round2(sumL / kept),
    a: round2(sumA / kept),
    b: round2(sumB / kept),
    medianA: round2(median(aValues)),
    medianB: round2(median(bValues)),
    validPixelRatio: round2(kept / sampled),
    sampledPixels: sampled,
  };
}
