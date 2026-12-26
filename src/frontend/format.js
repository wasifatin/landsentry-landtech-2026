import { getLanguage } from '../i18n/translations.js';

// Helper: Format Numbers to Localized Digits
export function formatNumber(num) {
  if (num === null || num === undefined) return '0';
  if (getLanguage() === 'bn') {
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).replace(/[0-9]/g, d => bnDigits[d]);
  }
  return String(num);
}

// Helper: Format Dates
export function formatDate(isoStr) {
  if (!isoStr || isoStr === 'N/A') return 'N/A';
  try {
    const d = new Date(isoStr);
    const locale = getLanguage() === 'bn' ? 'bn-BD' : 'en-GB';
    return isNaN(d.getTime()) ? isoStr : d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return isoStr;
  }
}

// Helper: Format Severities
export function formatSeverity(sev) {
  if (getLanguage() === 'bn') {
    if (sev === 'HIGH') return 'উচ্চ ঝুঁকি';
    if (sev === 'MEDIUM') return 'মধ্যম ঝুঁকি';
    if (sev === 'LOW') return 'কম ঝুঁকি';
  }
  return sev;
}

// Helper: Format Statuses
export function formatStatus(status) {
  if (!status) return '';
  if (getLanguage() === 'bn') {
    switch (status) {
      case 'Unconfirmed': return 'নিশ্চিত নয়';
      case 'Disputed': return 'বিরোধপূর্ণ';
      case 'APPROVED': return 'অনুমোদিত';
      case 'New': return 'নতুন';
      case 'Under Review': return 'পর্যালোচনাধীন';
      case 'Resolved — No Issue Found':
      case 'Resolved - No Issue Found': return 'নিষ্পন্ন — কোনো ত্রুটি নেই';
      case 'Escalated for Authorized Review': return 'অনুমোদিত পর্যালোচনার জন্য প্রেরিত';
      case 'ACTIVE': return 'সক্রিয়';
      case 'FLAGGED_FOR_REVIEW': return 'পর্যালোচনার জন্য চিহ্নিত';
      case 'MUTATION_PENDING': return 'নামজারি অপেক্ষমাণ';
      case 'REGISTERED': return 'নিবন্ধিত';
      case 'COMPLETED': return 'সম্পন্ন';
      case 'MUTATION_APPROVED': return 'নামজারি অনুমোদিত';
      case 'OBJECTION_FILED': return 'আপত্তি দাখিলকৃত';
      case 'UNDER_INSPECTION': return 'তদন্তাধীন';
      case 'MUTATION_SANCTIONED': return 'নামজারি মঞ্জুরকৃত';
      case 'RECORD_MISSING': return 'রেকর্ড অনুপস্থিত';
      case 'MATCH': return 'হুবহু মিল রয়েছে';
      case 'MISMATCH': return 'অমিল শনাক্ত';
      case 'METADATA_INCONSISTENCY': return 'মেটাডাটা অসঙ্গতি';
      case 'NORMAL_TRANSFER': return 'স্বাভাবিক হস্তান্তর';
      case 'ACTIVE_TRANSFER_1': return 'সক্রিয় হস্তান্তর ১';
      case 'ACTIVE_TRANSFER_2_CONFLICT': return 'দ্বন্দ্বপূর্ণ হস্তান্তর ২';
      case 'DOCUMENT_TAMPER_FLAGGED': return 'পরিবর্তিত দলিল চিহ্নিত';
      case 'TRANSFER_LEG_1': return 'হস্তান্তর ধাপ ১';
      case 'TRANSFER_LEG_2': return 'হস্তান্তর ধাপ ২';
      case 'TRANSFER_LEG_3': return 'হস্তান্তর ধাপ ৩';
      case 'RECONCILIATION_MISMATCH': return 'সমন্বয়ে অমিল';
      case 'MISSING_MUTATION_RECORD': return 'নামজারি রেকর্ড অনুপস্থিত';
      default: return status;
    }
  }
  return status;
}

// Helper: Format Rule Names & Descriptions
const RULE_I18N = {
  'Seller balance exceeded':{bnName:'বিক্রেতার অংশের চেয়ে বেশি জমি বিক্রয়',bnDesc:'বিক্রেতার অবশিষ্ট জমির সঙ্গে বিক্রীত পরিমাণ মিলিয়ে দেখুন।'},
  'Manual verification required':{bnName:'নথি হাতে যাচাই করুন',bnDesc:'নিবন্ধনের ক্রম বা বিক্রয়ক্ষমতার প্রমাণ যাচাই করুন।'},
  'Document discrepancy': {bnName:'নথিতে অমিল',bnDesc:'হ্যাশ, জমির পরিমাণ বা নথির আগের কপির সঙ্গে অমিল পাওয়া গেছে।'},
  'Possible Double-Selling Conflict': {
    bnName: 'সম্ভাব্য দ্বৈত-বিক্রয় সংক্রান্ত বিরোধ',
    bnDesc: 'একই দাগে একাধিক পৃথক ক্রেতার নামে সক্রিয় নিবন্ধিত দলিল শনাক্ত হয়েছে।'
  },
  'Document Cryptographic Integrity Mismatch': {
    bnName: 'দলিলের ক্রিপ্টোগ্রাফিক ইন্টিগ্রিটি অমিল',
    bnDesc: 'দলিলের বর্তমান পর্যবেক্ষণকৃত হ্যাশ সংরক্ষিত রেফারেন্স ফিঙ্গারপ্রিন্টের সাথে মিলছে না।'
  },
  'Rapid Succession Transfer Pattern': {
    bnName: 'দ্রুত হস্তান্তর বেগ ক্রম প্যাটার্ন',
    bnDesc: 'স্বল্প সময়ের ব্যবধানে একই দাগে একাধিক হস্তান্তর নথিভুক্ত হয়েছে।'
  },
  'Mutation Record Absent from Dataset': {
    bnName: 'নামজারি রেকর্ড অনুপস্থিত',
    bnDesc: 'সাব-রেজিস্ট্রি দলিলের বিপরীতে কোনো সংশ্লিষ্ট সহকারী কমিশনার (ভূমি) নামজারি পাওয়া যায়নি।'
  },
  'Registration vs Mutation Field Discrepancy': {
    bnName: 'নিবন্ধন ও নামজারি তথ্যের অমিল',
    bnDesc: 'সাব-রেজিস্ট্রি দলিল ও এসি ল্যান্ড নামজারি তথ্যের মাঝে অসঙ্গতি শনাক্ত হয়েছে।'
  },
  'Inconsistent / Missing Field Metrics': {
    bnName: 'অসামঞ্জস্যপূর্ণ বা অনুপস্থিত পরিমাপ',
    bnDesc: 'জরিপ প্রজন্মে জমির পরিমাণের পার্থক্য বা অসংযুক্ত খতিয়ান রেকর্ড।'
  },
  'Seller\u2013Owner Chain Break': {
    bnName: '\u09ac\u09bf\u0995\u09cd\u09b0\u09c7\u09a4\u09be\u2013\u09ae\u09be\u09b2\u09bf\u0995 \u09b6\u09c3\u0999\u09cd\u0996\u09b2 \u09ad\u09be\u0999\u09a8',
    bnDesc: '\u09ac\u09bf\u0995\u09cd\u09b0\u09c7\u09a4\u09be \u09aa\u09c2\u09b0\u09cd\u09ac\u09ac\u09b0\u09cd\u09a4\u09c0 \u0995\u09cd\u09b0\u09c7\u09a4\u09be\u09b0 \u09b8\u09be\u09a5\u09c7 \u09ae\u09bf\u09b2\u099b\u09c7 \u09a8\u09be, \u09af\u09be \u09ae\u09be\u09b2\u09bf\u0995\u09be\u09a8\u09be \u09b6\u09c3\u0999\u09cd\u0996\u09b2\u09c7 \u09ad\u09be\u0999\u09a8 \u09a8\u09bf\u09b0\u09cd\u09a6\u09c7\u09b6 \u0995\u09b0\u09c7\u0964'
  }
};

export function formatRuleName(name) {
  if (getLanguage() === 'bn' && name && RULE_I18N[name]) {
    return RULE_I18N[name].bnName;
  }
  return name || '';
}

export function formatRuleDesc(name, desc) {
  if (getLanguage() === 'bn' && name && RULE_I18N[name]) {
    return RULE_I18N[name].bnDesc;
  }
  return desc || '';
}

// Helper: Format Document Titles
export function formatDocTitle(title) {
  if (getLanguage() === 'bn' && title) {
    if (title.includes('2025-012')) return 'কৃত্রিম দলিল কপি ২০২৫-০১২ (যাচাইকৃত রেফারেন্স)';
    if (title.includes('2026-045')) return 'কৃত্রিম দলিল কপি ২০২৬-০৪৫ (পরিবর্তিত বিষয়বস্তু টেস্ট)';
    if (title.includes('2026-092')) return 'কৃত্রিম দলিল কপি ২০২৬-০৯২ (মেটাডাটা অসঙ্গতি টেস্ট)';
  }
  return title;
}

// Helper: Format Scenario Tags
function formatScenarioTag(tag) {
  if (getLanguage() === 'bn' && tag) {
    if (tag.includes('Scenario A')) return 'সিনারিও A: ত্রুটিহীন বেসলাইন রেকর্ড';
    if (tag.includes('Scenario B')) return 'সিনারিও B: সম্ভাব্য দ্বৈত-বিক্রয় বিরোধ';
    if (tag.includes('Scenario C')) return 'সিনারিও C: পরিবর্তিত দলিলের হ্যাশ অমিল';
    if (tag.includes('Scenario D')) return 'সিনারিও D: দ্রুত হস্তান্তর বেগ ক্রম';
    if (tag.includes('Scenario E')) return 'সিনারিও E: নিবন্ধন বনাম নামজারি অমিল';
    if (tag.includes('Scenario F')) return 'সিনারিও F: অনুপস্থিত / অসম্পূর্ণ গুরুত্বপূর্ণ রেকর্ড';
  }
  return tag;
}

// Helper: Format Survey Remarks
export function formatSurveyRemark(remark) {
  if (getLanguage() === 'bn' && remark) {
    if (remark.includes('Cadastral Survey baseline')) return 'ক্যাডাস্ট্রাল সার্ভে বেসলাইন রেকর্ড';
    if (remark.includes('State Acquisition settlement')) return 'স্টেট অ্যাকুইজিশন রেকর্ড';
    if (remark.includes('Revisional Survey matching parent tract')) return 'রিভিশনাল সার্ভে মূল দাগের সাথে মিল রয়েছে';
    if (remark.includes('City Survey digitized record')) return 'সিটি সার্ভে ডিজিটাইজড রেকর্ড';
    if (remark.includes('Cadastral Survey entry')) return 'ক্যাডাস্ট্রাল সার্ভে ভুক্তি';
    if (remark.includes('Recorded parent title')) return 'মূল মালিকানা রেকর্ড';
    if (remark.includes('Revisional Survey record')) return 'রিভিশনাল সার্ভে রেকর্ড';
    if (remark.includes('Pending reconciliation')) return 'সমন্বয় প্রক্রিয়াধীন';
    if (remark.includes('Original parent dag')) return 'মূল মূল-দাগ';
    if (remark.includes('Settlement record')) return 'সেটেলমেন্ট রেকর্ড';
    if (remark.includes('Revisional survey confirmed')) return 'রিভিশনাল সার্ভে নিশ্চিতকৃত';
    if (remark.includes('BS publication')) return 'বিএস চূড়ান্ত প্রকাশনা';
    if (remark.includes('Agricultural tract')) return 'কৃষি জমি জোত';
    if (remark.includes('Partition record')) return 'বণ্টননামা রেকর্ড';
    if (remark.includes('RS commercial boundary')) return 'আরএস বাণিজ্যিক সীমানা';
    if (remark.includes('BS verification pending')) return 'বিএস যাচাইকরণ প্রক্রিয়াধীন';
    if (remark.includes('Original holding')) return 'মূল জোত স্বত্ব';
    if (remark.includes('SA record')) return 'এসএ রেকর্ড ভুক্তি';
    if (remark.includes('RS holding')) return 'আরএস জোত রেকর্ড';
    if (remark.includes('contested acquisition')) return 'বিএস নোটে ৫.৫ ডেসিমি অধিগ্রহণ বিরোধ';
    if (remark.includes('Riverside embankment')) return 'নদীতীরবর্তী বাঁধ সীমানা';
    if (remark.includes('SA holding')) return 'এসএ জোত রেকর্ড';
    if (remark.includes('RS surveyed dag')) return 'আরএস জরিপকৃত দাগ';
    if (remark.includes('Unverified mutation link')) return 'অযাচাইকৃত নামজারি সূত্র';
  }
  return remark;
}

// Preserve names, dates and identifiers from source records when translating evidence.
export function evidenceText(value) {
  const text=String(value);
  if(getLanguage()!=='bn') return text;
  if(text.startsWith('Heirs, powers of attorney')) return 'উত্তরাধিকার, আমমোক্তারনামা বা আদালতের আদেশ প্রযোজ্য কি না যাচাই করুন।';
  return text.replace('Confirm registration order','নিবন্ধনের ক্রম যাচাই করুন')
    .replace('Confirm parties','ক্রেতা ও বিক্রেতার পরিচয় যাচাই করুন').replace('Confirm area','জমির পরিমাণ যাচাই করুন')
    .replace('Power of attorney','আমমোক্তারনামা যাচাই করুন').replace('Inheritance','ওয়ারিশের সনদ ও অংশ যাচাই করুন')
    .replace('Available ','অবশিষ্ট জমি ').replace('Sold ','বিক্রীত জমি ')
    .replace(/^Leg (\d+): (.+) \((.+) -> (.+), Deed: (.+)\)$/,'হস্তান্তর $1 · $2 · $3 → $4 · দলিল $5')
    .replace(/^Time Span: (\d+) days \(Configured Threshold: >= (\d+) transfers in (\d+) days\)$/,'ব্যবধান $1 দিন · নির্ধারিত সীমা $3 দিনে অন্তত $2টি হস্তান্তর')
    .replace('Mutation references ','নামজারিতে উল্লেখিত দলিল ')
    .replace('Buyer Alias Conflict: Registration lists','ক্রেতার নামে অমিল। নিবন্ধনে').replace('vs Mutation lists','ও নামজারিতে')
    .replace('Mutation Dispute: AC Land records show active objection/caveat filed','নামজারিতে আপত্তি রয়েছে।')
    .replace('Missing Cadastral Khatian linkage between Sub-Registry volume and AC Land mutation khatian.','নিবন্ধন ও নামজারি খতিয়ানের সংযোগ পাওয়া যায়নি।')
    .replace('Scanned copy area','স্ক্যান কপিতে জমির পরিমাণ').replace('vs registry volume area','রেজিস্টারে জমির পরিমাণ')
    .replace('Area Conflict: Registration recorded','জমির পরিমাণে অমিল। নিবন্ধনে').replace('vs Mutation recorded','ও নামজারিতে').replaceAll('Decimals','শতক')
    .replace('Cadastral Generation Variance:','জরিপের তথ্যে অমিল।').replaceAll(' recorded ',' অনুযায়ী ').replace('Delta:','পার্থক্য').replaceAll(' dec ',' শতক ')
    .replace('Consideration (BDT)','দলিলের মূল্য (টাকা)').replace('Boundaries','সীমানা')
    .replace('Area also differs: scanned copy','জমির পরিমাণেও অমিল। স্ক্যান কপিতে')
    .replace('vs registry volume','ও রেজিস্টারে').replace(/ dec\b/g,' শতক')
    .replace('No pair of printed hashes available. Authenticity unverified.','তুলনার জন্য দুটি হ্যাশ পাওয়া যায়নি। সত্যতা যাচাই হয়নি।')
    .replace('Both printed values match. No independent registry source was queried.','মুদ্রিত হ্যাশ দুটো মিলেছে। সরকারি রেজিস্টারে যাচাই হয়নি।')
    .replace('Scanned-copy SHA-256 printed in the file does not match the registry archive reference hash.','স্ক্যান কপির মুদ্রিত হ্যাশে অমিল।')
    .replace('Hash comparison checks against the stored reference only; it does not prove legal validity or ownership.','হ্যাশের তুলনা থেকে মালিকানা প্রমাণ হয় না।')
    .replace(/^Deed (.+): seller (.+), but the previous buyer was (.+)\.$/,'দলিল $1 · বিক্রেতা $2, আগের ক্রেতা ছিলেন $3।')
    .replace(/^Deed (.+): (.+) to (.+) on (.+)$/,'দলিল $1 · $2 → $3 · $4')
    .replace('Sub-Registry Deed:','নিবন্ধিত দলিল:').replace('Registered:','নিবন্ধনের তারিখ:')
    .replace('AC Land Record: Not found in demo dataset (Pending mutation or separate jurisdiction archive)','নামজারির তথ্য পাওয়া যায়নি।')
    .replace('Missing:','অনুপস্থিত তথ্য:').replace('changed since first upload','প্রথম কপির পর পরিবর্তিত হয়েছে')
    .replace('Generated automatically by LandSentry rule evaluation engine.','ঝুঁকির নিয়ম অনুযায়ী কেসটি তৈরি হয়েছে।');
}
