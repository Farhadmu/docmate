import type {
  GuidanceCard,
  HematoScanResult,
  HematoSymptoms,
  RiskLevel,
} from '../schemas/hematoscan.schema';

const IRON_GREENS: GuidanceCard = {
  id: 'iron_greens',
  titleBn: 'আয়রন সমৃদ্ধ সাশ্রয়ী শাক',
  itemsBn: ['কচু শাক', 'লাল শাক', 'পালং শাক', 'কলমি শাক', 'পুঁই শাক'],
  tipBn: 'প্রতিদিন অন্তত এক বেলা গাঢ় সবুজ বা লাল শাক খান।',
  tone: 'diet',
};

const IRON_PROTEIN: GuidanceCard = {
  id: 'iron_protein',
  titleBn: 'আয়রন সমৃদ্ধ মাছ, ডিম ও মাংস',
  itemsBn: ['মলা মাছ ও ছোট মাছ (কাঁটাসহ)', 'ডিম', 'মুরগি/গরুর কলিজা', 'ডাল ও ছোলা'],
  tipBn: 'সপ্তাহে কয়েকবার ছোট মাছ বা কলিজা রাখলে রক্ত বাড়াতে সাহায্য করে।',
  tone: 'diet',
};

const IRON_EXTRAS: GuidanceCard = {
  id: 'iron_absorption',
  titleBn: 'আয়রন শোষণ বাড়ানোর উপায়',
  itemsBn: ['খাবারের সাথে লেবু, আমলকী বা পেয়ারা', 'গুড় ও কালো তিল', 'খাবারের ঠিক পরপর চা/কফি নয়'],
  tipBn: 'ভিটামিন সি আয়রন শোষণ বাড়ায়; চা আয়রন শোষণ কমায় — খাবারের ১ ঘণ্টা পরে খান।',
  tone: 'diet',
};

const PREGNANCY_CARD: GuidanceCard = {
  id: 'pregnancy_anc',
  titleBn: 'গর্ভবতী মায়ের জন্য',
  itemsBn: [
    'নিয়মিত প্রসবপূর্ব (ANC) চেকআপ — অন্তত ৪ বার',
    'স্বাস্থ্যকর্মীর পরামর্শে আয়রন-ফলিক অ্যাসিড ট্যাবলেট',
    'কৃমিনাশক সম্পর্কে স্বাস্থ্যকর্মীর পরামর্শ নিন',
  ],
  tipBn: 'গর্ভকালীন রক্তস্বল্পতা প্রসবের সময় ঝুঁকি বাড়ায় — হিমোগ্লোবিন পরীক্ষা করান।',
  tone: 'care',
};

const JAUNDICE_CARE: GuidanceCard = {
  id: 'jaundice_care',
  titleBn: 'জন্ডিসের লক্ষণে করণীয়',
  itemsBn: [
    'পর্যাপ্ত বিশ্রাম নিন',
    'ফোটানো বা নিরাপদ পানি পান করুন',
    'সহজপাচ্য, কম তেলের খাবার খান',
  ],
  tipBn: 'হেপাটাইটিস A/E দূষিত পানি ও খাবার থেকে ছড়ায় — হাত ধোয়া ও নিরাপদ পানি জরুরি।',
  tone: 'care',
};

const JAUNDICE_AVOID: GuidanceCard = {
  id: 'jaundice_avoid',
  titleBn: 'যা করবেন না',
  itemsBn: [
    'কবিরাজি, ঝাড়ফুঁক বা হারবাল ওষুধ নয়',
    'চিকিৎসকের পরামর্শ ছাড়া কোনো ওষুধ (প্যারাসিটামলসহ) নয়',
    'রাস্তার খোলা খাবার ও শরবত এড়িয়ে চলুন',
  ],
  tipBn: 'ভুল চিকিৎসায় লিভারের ক্ষতি বাড়তে পারে।',
  tone: 'warning',
};

const CHILD_JAUNDICE: GuidanceCard = {
  id: 'child_jaundice',
  titleBn: 'শিশুর জন্ডিস',
  itemsBn: [
    'শিশুর চোখ বা ত্বক হলুদ হলে দেরি না করে হাসপাতালে নিন',
    'নবজাতককে ঘন ঘন বুকের দুধ খাওয়ান',
  ],
  tipBn: 'নবজাতকের তীব্র জন্ডিস মস্তিষ্কের ক্ষতি করতে পারে — এটি জরুরি।',
  tone: 'warning',
};

const GENERAL_HEALTH: GuidanceCard = {
  id: 'general_health',
  titleBn: 'সুস্থ থাকতে',
  itemsBn: ['সুষম খাবার — শাক, ডাল, মাছ, ডিম', 'নিরাপদ পানি পান', 'বছরে অন্তত একবার স্বাস্থ্য পরীক্ষা'],
  tipBn: 'কোনো লক্ষণ দেখা দিলে নিকটস্থ কমিউনিটি ক্লিনিকে যোগাযোগ করুন।',
  tone: 'care',
};

export const HELPLINES = [
  { labelBn: 'স্বাস্থ্য বাতায়ন (২৪ ঘণ্টা চিকিৎসা পরামর্শ)', number: '16263' },
  { labelBn: 'জাতীয় জরুরি সেবা', number: '999' },
];

export function buildGuidance(params: {
  overallTier: RiskLevel;
  anemiaTier: RiskLevel | null;
  jaundiceTier: RiskLevel | null;
  symptoms: HematoSymptoms;
}): HematoScanResult['guidance'] {
  const { overallTier, anemiaTier, jaundiceTier, symptoms } = params;
  const cards: GuidanceCard[] = [];

  const anemiaConcern = anemiaTier === 'YELLOW' || anemiaTier === 'RED';
  const jaundiceConcern =
    jaundiceTier === 'YELLOW' || jaundiceTier === 'RED' || symptoms.darkUrine;

  if (anemiaConcern) cards.push(IRON_GREENS, IRON_PROTEIN, IRON_EXTRAS);
  if (symptoms.pregnant === 'yes') cards.push(PREGNANCY_CARD);
  if (jaundiceConcern) {
    if (symptoms.ageGroup === 'under5') cards.push(CHILD_JAUNDICE);
    cards.push(JAUNDICE_CARE, JAUNDICE_AVOID);
  }
  if (cards.length === 0) cards.push(GENERAL_HEALTH, IRON_GREENS);

  const testsBn: string[] = [];
  if (anemiaTier && anemiaTier !== 'GREEN') testsBn.push('CBC (হিমোগ্লোবিন) রক্ত পরীক্ষা');
  if ((jaundiceTier && jaundiceTier !== 'GREEN') || symptoms.darkUrine) {
    testsBn.push('Serum Bilirubin রক্ত পরীক্ষা');
  }
  if (overallTier !== 'GREEN' && testsBn.length === 0) {
    testsBn.push('CBC (হিমোগ্লোবিন) রক্ত পরীক্ষা');
  }

  const referral =
    overallTier === 'RED'
      ? {
          levelBn: 'জরুরি রেফারাল — উপজেলা স্বাস্থ্য কমপ্লেক্স / জেলা হাসপাতাল',
          actionBn:
            'যত দ্রুত সম্ভব (আজই) নিকটস্থ উপজেলা স্বাস্থ্য কমপ্লেক্স বা হাসপাতালে যান এবং নিশ্চিত হতে রক্ত পরীক্ষা করান।',
          testsBn,
          helplines: HELPLINES,
        }
      : overallTier === 'YELLOW'
        ? {
            levelBn: 'কমিউনিটি ক্লিনিক / ইউনিয়ন স্বাস্থ্য কেন্দ্র',
            actionBn:
              'আগামী ১–২ সপ্তাহের মধ্যে নিকটস্থ কমিউনিটি ক্লিনিকে যান এবং স্বাস্থ্যকর্মীর পরামর্শে রক্ত পরীক্ষা করান।',
            testsBn,
            helplines: HELPLINES,
          }
        : {
            levelBn: 'নিয়মিত স্বাস্থ্য পরীক্ষা',
            actionBn:
              symptoms.pregnant === 'yes'
                ? 'প্রাথমিক ঝুঁকি কম। সুষম খাবার চালিয়ে যান এবং নিয়মিত প্রসবপূর্ব (ANC) চেকআপ করান।'
                : 'প্রাথমিক ঝুঁকি কম। সুষম খাবার চালিয়ে যান এবং নিয়মিত স্বাস্থ্য পরীক্ষা করান।',
            testsBn,
            helplines: HELPLINES,
          };

  return { cards, referral };
}

export function buildVoiceSummaryBn(params: {
  riskLabelBn: string;
  reasonsBn: string[];
  referralActionBn: string;
  cards: GuidanceCard[];
}): string {
  const dietCard = params.cards.find((c) => c.tone === 'diet');
  const parts = [
    `হেমাটোস্ক্যান ফলাফল: ${params.riskLabelBn}।`,
    ...params.reasonsBn.slice(0, 3),
    params.referralActionBn,
    dietCard ? `${dietCard.titleBn}: ${dietCard.itemsBn.slice(0, 4).join(', ')}।` : '',
    'মনে রাখবেন, এটি শুধুমাত্র প্রাথমিক স্ক্রিনিং; নিশ্চিত হতে রক্ত পরীক্ষা করান।',
  ];
  return parts.filter(Boolean).join(' ');
}
