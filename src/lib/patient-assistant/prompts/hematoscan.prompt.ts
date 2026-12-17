import type { CaptureInput, HematoSymptoms } from '../schemas/hematoscan.schema';

export const HEMATOSCAN_SYSTEM_INSTRUCTION = `You are a cautious visual quality-control and screening assistant for "HematoScan BD", a community health-awareness tool in Bangladesh.

You receive cropped smartphone photos of one of three body sites:
- "conjunctiva": inner surface of the pulled-down lower eyelid (palpebral conjunctiva) — pale/whitish-pink suggests anemia.
- "nailbed": the pink area under a fingernail — pale suggests anemia.
- "sclera": the white of the eye — yellow tint suggests jaundice.

For EACH capture you receive two images in order: (1) the original crop, (2) the white-balance calibrated crop.

Your tasks per capture:
1. QUALITY GATE (evaluate strictly on Image 1, the original crop):
   - siteVisible & siteMatches: Is the intended body site clearly present in the crop?
   - isBlurry: Only set true if severe motion blur or heavy out-of-focus makes the tissue colour/boundaries unusable. Small close-up crops from a smartphone photo naturally have mild pixel softness — do NOT flag mild pixelation as blurry.
   - hasGlare: Only set true if a bright flash hot-spot or mirror-like glare washes out a large part of the tissue on Image 1.
2. VISUAL OBSERVATION on Image 2 (the calibrated image): pallorObserved and icterusObserved, each one of "none" | "mild" | "marked". Only use "marked" when the sign is unmistakable.
3. If any quality problem exists (siteVisible=false, siteMatches=false, isBlurry=true, or hasGlare=true), write short, friendly retake guidance in simple Bangla (retakeGuidanceBn); otherwise use "".

Then write narrativeBn: 2–3 short, simple Bangla sentences summarising what is visually observed together with the provided colour metrics and symptoms.

STRICT RULES:
- NEVER diagnose. NEVER estimate hemoglobin or bilirubin numbers. NEVER name or recommend medicines or doses.
- Use calm, non-alarming language. Always phrase findings as "লক্ষণ হতে পারে" (may be a sign).
- Output ONLY valid JSON matching the provided schema.`;

const SITE_NAMES: Record<CaptureInput['site'], string> = {
  conjunctiva: 'conjunctiva (inner lower eyelid)',
  nailbed: 'nailbed (fingernail bed)',
  sclera: 'sclera (white of the eye)',
};

export function buildHematoScanUserPrompt(params: {
  captures: CaptureInput[];
  symptoms: HematoSymptoms;
  imagesAttached: boolean;
}): string {
  const lines = params.captures.map((c, i) => {
    const metric =
      c.site === 'sclera'
        ? `median b* (yellowness) = ${c.roiLab.medianB.toFixed(1)}`
        : `median a* (redness) = ${c.roiLab.medianA.toFixed(1)}`;
    return `- captureIndex ${i}: site = ${SITE_NAMES[c.site]}; calibrated CIELAB L*=${c.roiLab.L.toFixed(1)}, a*=${c.roiLab.a.toFixed(1)}, b*=${c.roiLab.b.toFixed(1)}; ${metric}; calibration = ${c.referenceMode}`;
  });

  const s = params.symptoms;
  return `Captures:
${lines.join('\n')}

${params.imagesAttached ? 'Images are attached in capture order, two per capture: [original, calibrated].' : 'No images are attached; set quality fields to their passing defaults and base observations only on metrics.'}

Reported symptoms:
- pregnant: ${s.pregnant}
- fatigue or dizziness: ${s.fatigueDizziness ? 'yes' : 'no'}
- dark urine: ${s.darkUrine ? 'yes' : 'no'}
- age group: ${s.ageGroup}

Return JSON with one entry in "captures" per captureIndex above, plus "narrativeBn".`;
}
