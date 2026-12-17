import type {
  CaptureInput,
  HematoAiAssessment,
  HematoSymptoms,
  RiskLevel,
  ScreeningSite,
  SignLevel,
  SiteAssessment,
} from '../schemas/hematoscan.schema';

interface SiteThreshold {
  condition: 'anemia' | 'jaundice';
  metric: 'a' | 'b';
  direction: 'lower_is_worse' | 'higher_is_worse';
  greenLimit: number;
  redLimit: number;
  min: number;
  max: number;
}

export const THRESHOLDS_V1: {
  version: string;
  sites: Record<ScreeningSite, SiteThreshold>;
} = {
  version: 'v1-provisional',
  sites: {
    conjunctiva: {
      condition: 'anemia',
      metric: 'a',
      direction: 'lower_is_worse',
      greenLimit: 20,
      redLimit: 14,
      min: 0,
      max: 40,
    },
    nailbed: {
      condition: 'anemia',
      metric: 'a',
      direction: 'lower_is_worse',
      greenLimit: 14,
      redLimit: 9,
      min: 0,
      max: 30,
    },
    sclera: {
      condition: 'jaundice',
      metric: 'b',
      direction: 'higher_is_worse',
      greenLimit: 10,
      redLimit: 18,
      min: -5,
      max: 40,
    },
  },
};

export const QUALITY_GATE = {
  minBlurScore: 8,
  maxGlareRatio: 0.08,
  minRoiPixels: 400,
  minValidPixelRatio: 0.4,
  white: {
    maxClippedRatio: 0.3,
    minLuminance: 90,
    maxStdDev: 22,
  },
} as const;

export const SITE_LABEL_BN: Record<ScreeningSite, string> = {
  conjunctiva: 'চোখের নিচের পাতার ভেতরের অংশ (কনজাংটিভা)',
  nailbed: 'নখের গোড়া (নেইল বেড)',
  sclera: 'চোখের সাদা অংশ (স্ক্লেরা)',
};

const METRIC_LABEL_BN = {
  a: 'a* লালচে ভাব সূচক (রক্তস্বল্পতা)',
  b: 'b* হলদে ভাব সূচক (জন্ডিস)',
} as const;

export const RISK_LABEL_BN: Record<RiskLevel, string> = {
  GREEN: 'স্বাভাবিক — প্রাথমিক ঝুঁকি কম',
  YELLOW: 'সতর্কতা — হালকা/মাঝারি লক্ষণ',
  RED: 'উচ্চ ঝুঁকি — জরুরি রেফারাল প্রয়োজন',
};

const SIGN_RANK: Record<SignLevel, number> = { normal: 0, moderate: 1, severe: 2 };
const TIER_RANK: Record<RiskLevel, number> = { GREEN: 0, YELLOW: 1, RED: 2 };

export function maxSign(a: SignLevel, b: SignLevel): SignLevel {
  return SIGN_RANK[a] >= SIGN_RANK[b] ? a : b;
}

export function maxTier(a: RiskLevel, b: RiskLevel): RiskLevel {
  return TIER_RANK[a] >= TIER_RANK[b] ? a : b;
}

export function metricValueFor(capture: CaptureInput): number {
  const cfg = THRESHOLDS_V1.sites[capture.site];
  return cfg.metric === 'a' ? capture.roiLab.medianA : capture.roiLab.medianB;
}

export function classifySign(value: number, cfg: SiteThreshold): SignLevel {
  if (cfg.direction === 'lower_is_worse') {
    if (value >= cfg.greenLimit) return 'normal';
    if (value < cfg.redLimit) return 'severe';
    return 'moderate';
  }
  if (value <= cfg.greenLimit) return 'normal';
  if (value > cfg.redLimit) return 'severe';
  return 'moderate';
}

export function evaluateQualityGate(captures: CaptureInput[]): {
  passed: boolean;
  reasonsBn: string[];
} {
  const reasons = new Set<string>();
  for (const c of captures) {
    if (c.quality.blurScore < QUALITY_GATE.minBlurScore) {
      reasons.add('ছবি ঝাপসা এসেছে — ফোন স্থির রেখে, ফোকাস করে আবার তুলুন।');
    }
    if (c.quality.glareRatio > QUALITY_GATE.maxGlareRatio) {
      reasons.add('ফ্ল্যাশ বা আলোর তীব্র প্রতিফলন দেখা যাচ্ছে — ফ্ল্যাশ বন্ধ করে প্রাকৃতিক আলোতে তুলুন।');
    }
    if (c.quality.roiPixelCount < QUALITY_GATE.minRoiPixels) {
      reasons.add('লক্ষ্য অংশের বক্সটি খুব ছোট — ক্যামেরা আরও কাছে নিয়ে বক্সটি বড় করুন।');
    }
    if (c.roiLab.validPixelRatio < QUALITY_GATE.minValidPixelRatio) {
      reasons.add('লক্ষ্য বক্সে টিস্যুর রং পরিষ্কার নয় — বক্সটি শুধু নির্দিষ্ট অংশের উপর রাখুন।');
    }
    if (c.referenceMode === 'white_paper') {
      if (c.whiteRef.clippedRatio > QUALITY_GATE.white.maxClippedRatio) {
        reasons.add('সাদা কাগজ অতিরিক্ত উজ্জ্বল এসেছে — কাগজটি সরাসরি আলো থেকে একটু সরিয়ে রাখুন।');
      }
      if (c.whiteRef.luminance < QUALITY_GATE.white.minLuminance) {
        reasons.add('সাদা কাগজ খুব অন্ধকার এসেছে — আরও উজ্জ্বল আলোতে ছবি তুলুন।');
      }
      if (c.whiteRef.stdDev > QUALITY_GATE.white.maxStdDev) {
        reasons.add('সাদা কাগজে ছায়া বা অসমান আলো পড়েছে — কাগজে সমান আলো রেখে তুলুন।');
      }
    }
  }
  return { passed: reasons.size === 0, reasonsBn: Array.from(reasons) };
}

export interface StratifyInput {
  captures: CaptureInput[];
  symptoms: HematoSymptoms;
  aiAssessment?: HematoAiAssessment;
}

export interface StratifyOutput {
  sites: SiteAssessment[];
  anemiaTier: RiskLevel | null;
  jaundiceTier: RiskLevel | null;
  overallTier: RiskLevel;
  reasonsBn: string[];
  lowConfidence: boolean;
  aiEscalated: boolean;
}

function signToTier(sign: SignLevel): RiskLevel {
  if (sign === 'severe') return 'RED';
  if (sign === 'moderate') return 'YELLOW';
  return 'GREEN';
}

export function stratifyRisk(input: StratifyInput): StratifyOutput {
  const { captures, symptoms, aiAssessment } = input;
  const reasons: string[] = [];
  let aiEscalated = false;

  const sites: SiteAssessment[] = captures.map((capture, index) => {
    const cfg = THRESHOLDS_V1.sites[capture.site];
    const value = metricValueFor(capture);
    const colorimetrySign = classifySign(value, cfg);
    const ai = aiAssessment?.captures.find((c) => c.captureIndex === index);

    let finalSign = colorimetrySign;
    let siteAiEscalated = false;
    if (ai) {
      const relevant = cfg.condition === 'anemia' ? ai.pallorObserved : ai.icterusObserved;
      if (relevant === 'marked' && SIGN_RANK[finalSign] < SIGN_RANK.moderate) {
        finalSign = 'moderate';
        siteAiEscalated = true;
        aiEscalated = true;
      }
    }

    return {
      site: capture.site,
      siteLabelBn: SITE_LABEL_BN[capture.site],
      condition: cfg.condition,
      metric: cfg.metric,
      metricLabelBn: METRIC_LABEL_BN[cfg.metric],
      value: Math.round(value * 10) / 10,
      gauge: {
        direction: cfg.direction,
        greenLimit: cfg.greenLimit,
        redLimit: cfg.redLimit,
        min: cfg.min,
        max: cfg.max,
      },
      colorimetrySign,
      finalSign,
      aiEscalated: siteAiEscalated,
      referenceMode: capture.referenceMode,
      lowConfidence: capture.referenceMode !== 'white_paper',
      ...(ai
        ? { aiObservation: { pallor: ai.pallorObserved, icterus: ai.icterusObserved } }
        : {}),
    };
  });

  const anemiaSites = sites.filter((s) => s.condition === 'anemia');
  const jaundiceSites = sites.filter((s) => s.condition === 'jaundice');

  let anemiaTier: RiskLevel | null = null;
  if (anemiaSites.length > 0) {
    const sign = anemiaSites.reduce<SignLevel>((acc, s) => maxSign(acc, s.finalSign), 'normal');
    anemiaTier = signToTier(sign);

    if (sign === 'severe') {
      const symptomNotes: string[] = [];
      if (symptoms.pregnant === 'yes') symptomNotes.push('গর্ভাবস্থা');
      if (symptoms.fatigueDizziness) symptomNotes.push('ক্লান্তি/মাথা ঘোরা');
      reasons.push(
        symptomNotes.length > 0
          ? `তীব্র ফ্যাকাশে ভাব (রক্তস্বল্পতার লক্ষণ) এবং সাথে ${symptomNotes.join(' ও ')} রয়েছে।`
          : 'তীব্র ফ্যাকাশে ভাব দেখা গেছে, যা মাঝারি থেকে তীব্র রক্তস্বল্পতার লক্ষণ হতে পারে।'
      );
    } else if (sign === 'moderate') {
      if (symptoms.pregnant === 'yes') {
        anemiaTier = 'RED';
        reasons.push(
          'গর্ভাবস্থায় ফ্যাকাশে ভাব দেখা গেছে — গর্ভকালীন রক্তস্বল্পতা মা ও শিশুর জন্য ঝুঁকিপূর্ণ।'
        );
      } else {
        reasons.push('হালকা থেকে মাঝারি ফ্যাকাশে ভাব দেখা গেছে — প্রাথমিক রক্তস্বল্পতার লক্ষণ হতে পারে।');
      }
    } else {
      reasons.push('চোখের পাতা/নখের লালচে ভাব স্বাভাবিক সীমার মধ্যে আছে।');
      if (symptoms.fatigueDizziness) {
        reasons.push('ক্লান্তি বা মাথা ঘোরা থাকলে তা চলতে থাকলে স্বাস্থ্যকর্মীর পরামর্শ নিন।');
      }
    }
  }

  let jaundiceTier: RiskLevel | null = null;
  if (jaundiceSites.length > 0) {
    const sign = jaundiceSites.reduce<SignLevel>((acc, s) => maxSign(acc, s.finalSign), 'normal');
    jaundiceTier = signToTier(sign);

    if (sign === 'severe') {
      reasons.push(
        symptoms.darkUrine
          ? 'চোখের সাদা অংশে স্পষ্ট হলুদ ভাব এবং গাঢ় রঙের প্রস্রাব — জন্ডিসের জোরালো লক্ষণ।'
          : 'চোখের সাদা অংশে স্পষ্ট হলুদ ভাব দেখা গেছে — জন্ডিসের জোরালো লক্ষণ।'
      );
    } else if (sign === 'moderate') {
      if (symptoms.darkUrine) {
        jaundiceTier = 'RED';
        reasons.push('চোখে হালকা হলুদ ভাবের সাথে গাঢ় রঙের প্রস্রাব — দ্রুত বিলিরুবিন পরীক্ষা প্রয়োজন।');
      } else if (symptoms.ageGroup === 'under5') {
        jaundiceTier = 'RED';
        reasons.push('৫ বছরের কম বয়সী শিশুর চোখে হলুদ ভাব — শিশুদের জন্ডিসে দ্রুত চিকিৎসা প্রয়োজন।');
      } else {
        reasons.push('চোখের সাদা অংশে হালকা হলুদ ভাব দেখা গেছে — প্রাথমিক জন্ডিসের লক্ষণ হতে পারে।');
      }
    } else {
      reasons.push('চোখের সাদা অংশে উল্লেখযোগ্য হলুদ ভাব পাওয়া যায়নি।');
    }
  }

  let overallTier: RiskLevel = [anemiaTier, jaundiceTier].reduce<RiskLevel>(
    (acc, t) => (t ? maxTier(acc, t) : acc),
    'GREEN'
  );

  if (symptoms.darkUrine && (jaundiceTier === null || jaundiceTier === 'GREEN')) {
    overallTier = maxTier(overallTier, 'YELLOW');
    reasons.push(
      jaundiceTier === null
        ? 'গাঢ় রঙের প্রস্রাব জন্ডিস বা লিভারের সমস্যার লক্ষণ হতে পারে — চোখের সাদা অংশও স্ক্যান করুন।'
        : 'চোখে হলুদ ভাব না থাকলেও গাঢ় রঙের প্রস্রাব হচ্ছে — কমিউনিটি ক্লিনিকে পরীক্ষা করান।'
    );
  }

  if (aiEscalated) {
    reasons.push('AI ছবি বিশ্লেষণে স্পষ্ট লক্ষণ দেখা যাওয়ায় সতর্কতার মাত্রা বাড়ানো হয়েছে।');
  }

  const lowConfidence = sites.some((s) => s.lowConfidence);
  if (lowConfidence) {
    overallTier = maxTier(overallTier, 'YELLOW');
    reasons.push(
      'সাদা কাগজ ছাড়া রং ক্যালিব্রেশন নির্ভরযোগ্য নয় — ফলাফল নিশ্চিত করতে ক্লিনিকে পরীক্ষা করান।'
    );
  }

  return {
    sites,
    anemiaTier,
    jaundiceTier,
    overallTier,
    reasonsBn: reasons,
    lowConfidence,
    aiEscalated,
  };
}
