import { lumaOf, round2 } from './colorScience';

export const QUALITY_LIMITS = {
  minBlurScore: 8,
  maxGlareRatio: 0.08,
  minRoiPixels: 400,
} as const;

export function laplacianVariance(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): number {
  if (width < 3 || height < 3) return 0;
  const gray = new Float64Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const o = i * 4;
    gray[i] = lumaOf(rgba[o], rgba[o + 1], rgba[o + 2]);
  }

  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const lap =
        gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      count += 1;
    }
  }
  const mean = sum / count;
  return round2(sumSq / count - mean * mean);
}

export function glareRatio(rgba: Uint8ClampedArray): number {
  const pixelCount = Math.floor(rgba.length / 4);
  if (pixelCount === 0) return 0;
  let glare = 0;
  for (let o = 0; o < rgba.length; o += 4) {
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    const mn = Math.min(r, g, b);
    const mx = Math.max(r, g, b);
    if (mn > 240 && mx - mn < 20) glare += 1;
  }
  return round2(glare / pixelCount);
}

export type QualityIssue = 'blurry' | 'glare' | 'roi_too_small';

export function evaluateQuality(q: {
  blurScore: number;
  glareRatio: number;
  roiPixelCount: number;
}): QualityIssue[] {
  const issues: QualityIssue[] = [];
  if (q.blurScore < QUALITY_LIMITS.minBlurScore) issues.push('blurry');
  if (q.glareRatio > QUALITY_LIMITS.maxGlareRatio) issues.push('glare');
  if (q.roiPixelCount < QUALITY_LIMITS.minRoiPixels) issues.push('roi_too_small');
  return issues;
}
