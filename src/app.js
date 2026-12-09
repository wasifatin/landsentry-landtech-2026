/**
 * LandSentry — Application Controller
 * LandTech 2026 Hackathon | Track: Digital Land Records
 * Industrial Enterprise Dark UI Architecture
 */

import { LandRepository, computeSha256 } from './repository/storage.js';
import { getLanguage, setLanguage, t } from './i18n/translations.js';
import { ADMIN_CREDENTIALS, authenticate } from './signin.js';
import { validateUploadedDocument, formatBytes } from './repository/fileValidator.js';
import { parseLandFilePdf } from './repository/pdfIngest.js';
import { Particles } from './components/Particles.js';

// Initialize repository
const repo = new LandRepository();

// Application State
let currentTab = 'overview';
let currentCaseFilter = 'ALL';
let searchQuery = '';
let selectedParcelId = null;
let selectedAlertId = null;
let activeDocId = 'doc-001';
let isSidebarCollapsed = false;
let currentTheme = 'dark';
let currentUser = null;

try {
  const savedUser = sessionStorage.getItem('landsentry_user');
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
  }
} catch (e) {}

// DOM Elements
const tabContainer = document.getElementById('tabContentContainer');
const pageTitle = document.getElementById('pageTitle');
const pageSubtitle = document.getElementById('pageSubtitle');
const sidebarNav = document.getElementById('sidebarNav');
const appSidebar = document.getElementById('appSidebar');
const appTopbar = document.getElementById('appTopbar');
const appMain = document.getElementById('appMain');
const navAlertCountBadge = document.getElementById('navAlertCountBadge');
const sidebarAlertBadge = document.getElementById('sidebarAlertBadge');
const btnSidebarCollapse = document.getElementById('btnSidebarCollapse');
const collapseToggleIcon = document.getElementById('collapseToggleIcon');
const collapseToggleLabel = document.getElementById('collapseToggleLabel');
const btnLanguageToggle = document.getElementById('btnLanguageToggle');
const currentLangLabel = document.getElementById('currentLangLabel');
const roleSelector = document.getElementById('roleSelector');
const globalSearchInput = document.getElementById('globalSearchInput');
const btnRunChecks = document.getElementById('btnRunChecks');
const btnLoadScenariosModal = document.getElementById('btnLoadScenariosModal');
const bannerResetBtn = document.getElementById('bannerResetBtn');
const modalContainer = document.getElementById('modalContainer');
const introSplash = document.getElementById('introSplash');
const btnSkipIntro = document.getElementById('btnSkipIntro');
const btnReplaySplash = document.getElementById('btnReplaySplash');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');

// Update alert badge count
function updateBadge() {
  const alerts = repo.getAlerts().filter(a => a.status === 'New' || a.status === 'Under Review');
  const countStr = alerts.length.toString();
  if (navAlertCountBadge) navAlertCountBadge.textContent = countStr;
  if (sidebarAlertBadge) sidebarAlertBadge.textContent = countStr;
}

// Navigation Tab Switcher — with Cadra-style animated transitions
function switchTab(tabId) {
  // Skip animation if same tab
  if (tabId === currentTab && tabContainer.innerHTML.trim() !== '') {
    return;
  }

  const prevTab = currentTab;
  currentTab = tabId;

  // Update sidebar active state
  if (sidebarNav) {
    const buttons = sidebarNav.querySelectorAll('.sidebar-btn');
    buttons.forEach(btn => {
      if (btn.getAttribute('data-tab') === tabId) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  // Close mobile drawer and overlay if open
  if (appSidebar) {
    appSidebar.classList.remove('mobile-open');
  }
  const overlay = document.getElementById('sidebarOverlay');
  if (overlay) {
    overlay.classList.remove('active');
  }

  // --- Animated transition ---
  const hasExistingContent = tabContainer && tabContainer.innerHTML.trim() !== '';

  if (hasExistingContent && prevTab !== tabId) {
    // Step 1: Play exit animation
    tabContainer.classList.remove('view-enter');
    tabContainer.classList.add('view-exit');

    // Step 2: After exit animation completes, render new view with enter animation
    setTimeout(() => {
      tabContainer.classList.remove('view-exit');
      renderView();
      // Trigger enter animation
      tabContainer.classList.add('view-enter');
      animatePageHeader();

      // Clean up enter class after animation
      setTimeout(() => {
        tabContainer.classList.remove('view-enter');
      }, 900);
    }, 280); // matches viewExit duration
  } else {
    // First render or same tab — just render with enter animation
    renderView();
    if (tabContainer) {
      tabContainer.classList.add('view-enter');
      animatePageHeader();
      setTimeout(() => {
        tabContainer.classList.remove('view-enter');
      }, 900);
    }
  }
}

// Animate page title, subtitle, and breadcrumb on tab switch
function animatePageHeader() {
  const title = document.getElementById('pageTitle');
  const subtitle = document.getElementById('pageSubtitle');
  const track = document.getElementById('headerTrackLabel');

  [title, subtitle, track].forEach(el => {
    if (el) {
      el.classList.remove('title-animate');
      // Force reflow to restart animation
      void el.offsetWidth;
      el.classList.add('title-animate');
      // Remove class after animation finishes
      setTimeout(() => el.classList.remove('title-animate'), 700);
    }
  });
}

// Universal Helper: Wraps any raw text node in buttons so it floats safely above ::before hover sweep
function wrapButtonTextNodes(root = document.body) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  const buttons = root.querySelectorAll('button:not(.alerts-bell-btn):not(#loginTogglePassword):not(.login-glass-eye-btn), .Btn, .btn-gold, .btn-secondary, .nav-btn, .btn-action-bold, .btn-remove-record, .btn-remove-doc, .btn-clear-docs, .sidebar-control-btn, .login-submit-btn, .language-toggle-btn');
  buttons.forEach(btn => {
    Array.from(btn.childNodes).forEach(node => {
      if (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim().length > 0) {
        const span = document.createElement('span');
        span.className = 'btn-text-node btn-label';
        span.textContent = node.textContent;
        btn.replaceChild(span, node);
      }
    });
  });
}

let isWrappingButtonText = false;
function setupButtonTextObserver() {
  if (typeof MutationObserver === 'undefined') return;
  const observer = new MutationObserver(mutations => {
    if (isWrappingButtonText) return;
    let needsWrap = false;
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length > 0) {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1) { // ELEMENT_NODE
            if (n.tagName === 'BUTTON' || (n.matches && n.matches('button, .Btn, .btn-gold, .btn-secondary')) || (n.querySelector && n.querySelector('button, .Btn'))) {
              needsWrap = true;
              break;
            }
          }
        }
      }
      if (needsWrap) break;
    }
    if (needsWrap) {
      isWrappingButtonText = true;
      try {
        wrapButtonTextNodes(document.body);
      } finally {
        isWrappingButtonText = false;
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// Global View Renderer
function renderView() {
  updateBadge();
  switch (currentTab) {
    case 'overview':
      renderOverviewDashboard();
      break;
    case 'parcels':
      renderParcelExplorer();
      break;
    case 'integrity':
      renderDocumentIntegrity();
      break;
    case 'double-selling':
      renderDoubleSelling();
      break;
    case 'rapid-transfers':
      renderRapidTransfers();
      break;
    case 'reconciliation':
      renderReconciliation();
      break;
    case 'cases':
      renderCaseManagement();
      break;
    case 'methodology':
      renderMethodologySettings();
      break;
    case 'about':
      renderAboutSection();
      break;
    default:
      renderOverviewDashboard();
  }
  attachUnitUploadHandler(currentTab);
  wrapButtonTextNodes(document.body);
}

// Helper: Format Numbers to Localized Digits
function formatNumber(num) {
  if (num === null || num === undefined) return '0';
  if (getLanguage() === 'bn') {
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).replace(/[0-9]/g, d => bnDigits[d]);
  }
  return String(num);
}

// Helper: Format Dates
function formatDate(isoStr) {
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
function formatSeverity(sev) {
  if (getLanguage() === 'bn') {
    if (sev === 'HIGH') return 'উচ্চ ঝুঁকি';
    if (sev === 'MEDIUM') return 'মধ্যম ঝুঁকি';
    if (sev === 'LOW') return 'কম ঝুঁকি';
  }
  return sev;
}

// Helper: Format Statuses
function formatStatus(status) {
  if (!status) return '';
  if (getLanguage() === 'bn') {
    switch (status) {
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

function formatRuleName(name) {
  if (getLanguage() === 'bn' && name && RULE_I18N[name]) {
    return RULE_I18N[name].bnName;
  }
  return name || '';
}

function formatRuleDesc(name, desc) {
  if (getLanguage() === 'bn' && name && RULE_I18N[name]) {
    return RULE_I18N[name].bnDesc;
  }
  return desc || '';
}

// Helper: Format Document Titles
function formatDocTitle(title) {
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
function formatSurveyRemark(remark) {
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

// ==========================================
// OFFICIAL DOCUMENT INTAKE & VALIDATION CONFIG
// ==========================================
const UNIT_REQUIRED_DOCUMENTS = {
  overview: {
    title: 'Central Intake & Verification Hub',
    titleBn: 'কেন্দ্রীয় দলিল গ্রহণ ও সত্যতা যাচাই হাব',
    docs: [
      'Sub-Registry Registered Deed (Saf-Kabala, Heba, Deed of Partition)',
      'Record-of-Rights / Porcha (CS / SA / RS / City Survey Khatian)',
      'AC Land Mutation Order Sheet & DCR (Duplicate Carbon Receipt)',
      'Non-Encumbrance Certificate (NEC / Form 52 Search)'
    ],
    docsBn: [
      'সাব-রেজিস্ট্রি নিবন্ধিত দলিল (সাফ-কবলা, হেবা, বণ্টননামা)',
      'খতিয়ান / পর্চা (সিএস / এসএ / আরএস / সিটি জরিপ খতিয়ান)',
      'এসি ল্যান্ড নামজারি প্রস্তাব ও ডিসিআর রসিদ',
      'নির্দোষ সনদ / তল্লাশি প্রত্যয়ন (NEC ফর্ম ৫২)'
    ]
  },
  parcels: {
    title: 'Parcel Lineage & Cadastral Survey Verification',
    titleBn: 'দাগের পূর্বসূত্র ও ক্যাডাস্ট্রাল জরিপ যাচাই',
    docs: [
      'Certified Cadastral Mouza Map / Naksha',
      'Record-of-Rights (CS/SA/RS/BS Khatian Extract)',
      'Official Land Demarcation & Field Survey Report'
    ],
    docsBn: [
      'সার্টিফাইড ক্যাডাস্ট্রাল মৌজা নকশা / ম্যাপ',
      'খতিয়ান রেকর্ড (সিএস / এসএ / আরএস / বিএস পর্চা)',
      'সরকারি জমি চিহ্নিতকরণ ও সরেজমিন জরিপ প্রতিবেদন'
    ]
  },
  integrity: {
    title: 'Deed Cryptographic Integrity & Tamper Audit',
    titleBn: 'দলিলের ক্রিপ্টোগ্রাফিক সত্যতা ও পরিবর্তন যাচাই',
    docs: [
      'Original Registered Deed (Certified Volume / Balam Extract)',
      'Scanned Deed Copy for Byte & SHA-256 Hash Matching',
      'Certified True Copy (Nakol) with Seal'
    ],
    docsBn: [
      'মূল নিবন্ধিত দলিলের বালাম কপি / সার্টিফাইড ভলিউম এক্সট্র্যাক্ট',
      'হ্যাশ ও বাইট মেলানোর জন্য স্ক্যানকৃত দলিল',
      'সিলমোহরযুক্ত নকল / সার্টিফাইড ট্রু কপি'
    ]
  },
  'double-selling': {
    title: 'Chain of Title & Parallel Conveyance Verification',
    titleBn: 'মালিকানা ধারাবাহিকতা ও সমান্তরাল হস্তান্তর যাচাই',
    docs: [
      'Consecutive Chain of Title Deeds (Baya Dalil)',
      'Non-Encumbrance Certificate (NEC Form 52) from Sub-Registry',
      'Seller Prior Ownership Title & Mutation Proof'
    ],
    docsBn: [
      'ধারাবাহিক বায়া দলিলসমূহের মূল কপি',
      'সাব-রেজিস্ট্রি হতে নির্দোষ সনদ (NEC ফর্ম ৫২)',
      'বিক্রেতার পূর্ববর্তী স্বত্ব ও নামজারি প্রমাণ'
    ]
  },
  'rapid-transfers': {
    title: 'Succession Velocity & Rapid Transfer Audit',
    titleBn: 'উত্তরাধিকার বেগ ও দ্রুত হস্তান্তর অডিট',
    docs: [
      'Immediate Prior Sales Deed (Transferred within Velocity Window)',
      'Registered Irrevocable Power of Attorney (Am-Moktarnama)',
      'Legal Heirship Certificate (Warisan Sanad) & Identity Dossier'
    ],
    docsBn: [
      'নিকটবর্তী পূর্ব হস্তান্তর দলিল (বেগ সময়সীমার অন্তর্ভুক্ত)',
      'রেজিস্ট্রিকৃত অপ্রত্যাহারযোগ্য আমমোক্তারনামা',
      'আইনি ওয়ারিশান সনদ ও জাতীয় পরিচয়পত্র ডসিয়ার'
    ]
  },
  reconciliation: {
    title: 'Dual-Registry Cross-Reconciliation Dossier',
    titleBn: 'দ্বৈত-রেজিস্ট্রি ক্রস-সমন্বয় ডসিয়ার',
    docs: [
      'Sub-Registry Registration Memo / Index-II Entry',
      'Upazila AC Land Mutation Proposal & Dakhila (Rent Receipt)',
      'Khatian Settlement & Revenue Clearance Record'
    ],
    docsBn: [
      'সাব-রেজিস্ট্রি নিবন্ধন মেমো / ইনডেক্স-২ এন্ট্রি',
      'উপজেলা এসি ল্যান্ড নামজারি প্রস্তাব ও দাখিলা (খাজনা রসিদ)',
      'খতিয়ান বন্দোবস্ত ও রাজস্ব ছাড়পত্র রেকর্ড'
    ]
  },
  cases: {
    title: 'Formal Investigation Dossier & Physical Hearing Intake',
    titleBn: 'আনুষ্ঠানিক তদন্ত ডসিয়ার ও সরাসরি শুনানি নথি',
    docs: [
      'Field Investigation Report by Kanungo / Union Land Assistant',
      'Hearing Summons Notice & Citizen Rejoinder Statement',
      'Statutory Recommendation Memo to AC Land / Sub-Registrar'
    ],
    docsBn: [
      'কানুনগো / ইউনিয়ন ভূমি কর্মকর্তার সরেজমিন তদন্ত প্রতিবেদন',
      'শুনানি নোটিশ ও নাগরিক জবাব / আপত্তি পত্র',
      'এসি ল্যান্ড / সাব-রেজিস্ট্রারের নিকট সংবিধিবদ্ধ সুপারিশ মেমো'
    ]
  },
  methodology: {
    title: 'Regulatory Policy & Statutory Benchmark Filing',
    titleBn: 'নিয়ন্ত্রক নীতি ও সংবিধিবদ্ধ মানদণ্ড নথিভুক্তকরণ',
    docs: [
      'Ministry of Land Gazette Notification & Policy Circular',
      'Statutory Risk Threshold Schedule & Compliance Charter'
    ],
    docsBn: [
      'ভূমি মন্ত্রণালয়ের গেজেট প্রজ্ঞাপন ও পরিপত্র',
      'সংবিধিবদ্ধ ঝুঁকি থ্রেশহোল্ড তফসিল ও সম্মতি সনদ'
    ]
  }
};

function renderUnitDocUploadSection(unitId) {
  return '';
}

function attachUnitUploadHandler(unitId) {
  const fileInput = document.getElementById(`fileInput_${unitId}`);
  const catSelect = document.getElementById(`docCategory_${unitId}`);
  const feedbackDiv = document.getElementById(`uploadFeedback_${unitId}`);
  if (!fileInput) return;

  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const category = catSelect ? catSelect.value : 'General Land Document';
    if (feedbackDiv) {
      feedbackDiv.innerHTML = `
        <div style="padding: 10px; font-size: 12px; color: var(--gold-primary); display: flex; align-items: center; gap: 8px;">
          <span class="status-pulse-dot pulse-gold"></span>
          <span>Analyzing binary magic bytes, verifying MIME signature, and calculating SHA-256 digest...</span>
        </div>
      `;
    }

    const result = await validateUploadedDocument(file, category);

    if (!result.isValid) {
      if (feedbackDiv) {
        feedbackDiv.innerHTML = `
          <div class="doc-upload-error-banner">
            <div style="display: flex; align-items: center; gap: 8px; font-weight: 700; margin-bottom: 4px;">
              <span><svg viewBox="0 0 24 24" fill="none" stroke="var(--red-accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></span>
              <span>Upload Rejected: File is Not Legitimate</span>
            </div>
            <div>${result.error}</div>
          </div>
        `;
      }
      fileInput.value = '';
      return;
    }

    const doc = {
      ...result.document,
      unitId: unitId,
      uploadedByRole: currentUser ? currentUser.role : repo.getSettings().currentReviewerRole,
    };

    // PDF → try to auto-detect a full land file and load it into the system
    if (doc.extension === '.pdf') {
      const outcome = await autoImportPdf(file, result.document);
      if (outcome && outcome.ok) {
        if (feedbackDiv) feedbackDiv.innerHTML = renderImportResultCard(outcome, true);
        fileInput.value = '';
        updateBadge();
        if (currentTab === 'overview') {
          refreshOverviewDashboard();
        }
        return; // import already archived the file; keep the summary visible
      }
    }

    repo.addUploadedDoc(doc);

    if (feedbackDiv) {
      feedbackDiv.innerHTML = `
        <div class="doc-upload-success-banner">
          <div style="display: flex; align-items: center; gap: 8px; font-weight: 700; margin-bottom: 4px;">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></span>
            <span>Document Verified & Legitimate — Successfully Uploaded</span>
          </div>
          <div><strong>File:</strong> ${doc.name} (${doc.sizeFormatted}) — Verified Signature: <em>${doc.detectedType}</em></div>
          <div><strong>Category:</strong> ${doc.category}</div>
          <div><strong>SHA-256 Digest:</strong> <span class="doc-hash-pill">${doc.sha256}</span></div>
          <div style="font-size: 11px; color: var(--emerald-accent); margin-top: 4px;">Verified and sealed into audit trail at ${new Date(doc.verifiedAt).toLocaleTimeString()}</div>
        </div>
      `;
    }

    setTimeout(() => {
      renderView();
    }, 1200);
  });
}

// ==========================================
// 1. OVERVIEW DASHBOARD
// ==========================================
// Helper: Render Dynamic KPI Bento Cards with Live Meters
function renderOverviewKpiCards(parcels, deeds, alerts, highRisk) {
  const lang = getLanguage();

  // 1. Mouzas & Districts calculation from active parcels
  const mouzaSet = new Set();
  parcels.forEach(p => {
    const m = p.demoMouza || p.mouza;
    if (m) mouzaSet.add(m);
  });
  const uniqueMouzas = Array.from(mouzaSet).filter(Boolean);

  const districtSet = new Set();
  parcels.forEach(p => {
    const d = p.demoDistrict || p.district;
    if (d) districtSet.add(d);
  });
  const uniqueDistricts = Array.from(districtSet).filter(Boolean);

  // 2. Clean vs Flagged Parcels
  const flaggedKeys = new Set(alerts.map(a => a.syntheticParcelKey));
  const cleanParcels = parcels.filter(p => !flaggedKeys.has(p.syntheticParcelKey));
  const flaggedParcels = parcels.filter(p => flaggedKeys.has(p.syntheticParcelKey));

  // 3. Card 1: Parcels & Clean Indexing Health Meter
  // When parcels = 0 -> 0%
  // When parcels > 0 -> % of parcels that are clean & risk-free
  const parcelCleanPct = parcels.length === 0 ? 0 : Math.round((cleanParcels.length / parcels.length) * 100);
  const parcelSubtext = parcels.length === 0
    ? t('kpiParcelsSubZero')
    : (lang === 'bn'
        ? `${formatNumber(uniqueMouzas.length)}টি মৌজা অন্তর্ভুক্ত (${uniqueMouzas.slice(0, 2).join(', ')}${uniqueMouzas.length > 2 ? ' +' + formatNumber(uniqueMouzas.length - 2) : ''})`
        : `${uniqueMouzas.length} Mouza${uniqueMouzas.length === 1 ? '' : 's'} mapped (${uniqueMouzas.slice(0, 2).join(', ')}${uniqueMouzas.length > 2 ? ' +' + (uniqueMouzas.length - 2) : ''})`);
  const parcelBottomLabel = parcels.length === 0
    ? (lang === 'bn' ? '০ সক্রিয় মৌজা' : '0 Active Mouzas')
    : (lang === 'bn' ? `${formatNumber(uniqueMouzas.length)}টি সক্রিয় মৌজা` : `${uniqueMouzas.length} Active Mouza${uniqueMouzas.length === 1 ? '' : 's'}`);

  // 4. Card 2: Registered Deeds & Dual-Registry Reconciliation Meter
  // Reconciled deeds count: deeds whose parcels don't have mismatch alerts
  const reconciledDeeds = deeds.filter(d => {
    const alert = alerts.find(a => a.parcelId === d.parcelId || a.syntheticParcelKey === d.syntheticParcelKey);
    if (!alert) return true;
    const hasReconMismatch = alert.rulesTriggered.some(r =>
      r.ruleId === 'REG_MUTATION_DISCREPANCY' ||
      r.ruleId === 'MUTATION_ABSENT' ||
      r.ruleId === 'SELLER_NOT_OWNER'
    );
    return !hasReconMismatch;
  });
  const deedReconciledPct = deeds.length === 0 ? 0 : Math.round((reconciledDeeds.length / deeds.length) * 100);
  const deedSubtext = deeds.length === 0
    ? t('kpiDeedsSubZero')
    : (lang === 'bn'
        ? `সাব-রেজিস্ট্রি আর্কাইভে ${formatNumber(deeds.length)}টি নথিভুক্ত দলিল`
        : `${deeds.length} registered deed${deeds.length === 1 ? '' : 's'} across Sub-Registry archives`);
  const deedBottomLabel = deeds.length === 0
    ? t('subRegistryVolume')
    : (lang === 'bn' ? `${formatNumber(deeds.length)}টি ভলিউম রেকর্ড` : `${deeds.length} Volume Record${deeds.length === 1 ? '' : 's'}`);

  // 5. Card 3: Open Alerts & Discrepancy Rate Meter
  // What percentage of parcels have alerts flagged?
  const alertPct = parcels.length === 0 ? 0 : Math.min(100, Math.round((flaggedParcels.length / parcels.length) * 100));
  const alertSubtext = alerts.length === 0
    ? t('kpiAlertsSubZero')
    : (lang === 'bn'
        ? `বাছাই ও পর্যালোচনার জন্য ${formatNumber(alerts.length)}টি কেস চিহ্নিত`
        : `${alerts.length} case${alerts.length === 1 ? '' : 's'} flagged for review requiring triage`);
  const alertBottomLabel = alerts.length === 0
    ? (lang === 'bn' ? '০ সক্রিয় সংকেত' : '0 Active Flags')
    : (lang === 'bn' ? `${formatNumber(alerts.length)}টি সক্রিয় সংকেত` : `${alerts.length} Active Flag${alerts.length === 1 ? '' : 's'}`);

  // 6. Card 4: High Risk & Escalation Meter
  // What percentage of alerts are HIGH RISK (score >= 60)?
  const highRiskPct = alerts.length === 0 ? 0 : Math.round((highRisk.length / alerts.length) * 100);
  const highRiskSubtext = highRisk.length === 0
    ? t('kpiHighRiskSubZero')
    : (lang === 'bn'
        ? `অবিলম্বে শুনানির জন্য ${formatNumber(highRisk.length)}টি কেস চিহ্নিত`
        : `${highRisk.length} critical case${highRisk.length === 1 ? '' : 's'} escalated for immediate review`);
  const highRiskBottomLabel = highRisk.length === 0
    ? t('scoreThresholdLabel')
    : (lang === 'bn' ? `${formatNumber(highRisk.length)}টি জটিল (স্কোর ≥ ৬০)` : `${highRisk.length} Critical (Score ≥ 60)`);

  return `
    <!-- Card 1: Parcels -->
    <div class="glass-panel kpi-bento-card" onclick="window.appSwitchTab('parcels')" role="button" tabindex="0" title="${t('btnExplorePlots')}" style="padding: 20px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
        <div class="icon-box" style="background: rgba(127, 140, 106, 0.15); color: var(--emerald-accent);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg></div>
        <span class="font-mono" style="font-size: 11px; color: var(--zinc-400); font-weight: 700;">${t('kpiParcelsTitle')}</span>
      </div>
      <div style="font-size: 26px; font-weight: 800; color: var(--text-primary);">${formatNumber(parcels.length)} ${t('indexed')}</div>
      <div style="font-size: 12px; color: var(--zinc-400); margin: 4px 0 10px 0; min-height: 18px; line-height: 1.4;">${parcelSubtext}</div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 500;">${t('meterCleanLabel')}</span>
        <span class="font-mono" style="color: var(--emerald-accent); font-weight: 700;">${formatNumber(parcelCleanPct)}%</span>
      </div>
      <div class="tech-progress-container" title="${parcelCleanPct}% clean">
        <div class="tech-progress-fill fill-emerald" style="width: ${parcelCleanPct}%;"></div>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 600;">${parcelBottomLabel}</span>
        <button class="nav-btn" onclick="event.stopPropagation(); window.appSwitchTab('parcels')" title="${t('btnExplorePlots')}">
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg></span>
          <span>${t('btnExplorePlots')}</span>
        </button>
      </div>
    </div>

    <!-- Card 2: Deeds -->
    <div class="glass-panel kpi-bento-card" onclick="window.appSwitchTab('reconciliation')" role="button" tabindex="0" title="${t('btnReconciliation')}" style="padding: 20px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
        <div class="icon-box" style="background: rgba(200, 180, 138, 0.18); color: var(--gold-primary);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div>
        <span class="font-mono" style="font-size: 11px; color: var(--zinc-400); font-weight: 700;">${t('kpiDeedsTitle')}</span>
      </div>
      <div style="font-size: 26px; font-weight: 800; color: var(--text-primary);">${formatNumber(deeds.length)} ${t('registered')}</div>
      <div style="font-size: 12px; color: var(--zinc-400); margin: 4px 0 10px 0; min-height: 18px; line-height: 1.4;">${deedSubtext}</div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 500;">${t('meterReconciledLabel')}</span>
        <span class="font-mono" style="color: var(--gold-primary); font-weight: 700;">${formatNumber(deedReconciledPct)}%</span>
      </div>
      <div class="tech-progress-container" title="${deedReconciledPct}% reconciled">
        <div class="tech-progress-fill fill-gold" style="width: ${deedReconciledPct}%;"></div>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 600;">${deedBottomLabel}</span>
        <button class="nav-btn" onclick="event.stopPropagation(); window.appSwitchTab('reconciliation')" title="${t('btnReconciliation')}">
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg></span>
          <span>${t('btnReconciliation')}</span>
        </button>
      </div>
    </div>

    <!-- Card 3: Open Alerts -->
    <div class="glass-panel kpi-bento-card" onclick="window.appSwitchTab('cases')" role="button" tabindex="0" title="${t('btnViewCases')}" style="padding: 20px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
        <div class="icon-box" style="background: rgba(200, 180, 138, 0.18); color: var(--gold-primary);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
        <span class="font-mono" style="font-size: 11px; color: var(--zinc-400); font-weight: 700;">${t('kpiAlertsTitle')}</span>
      </div>
      <div style="font-size: 26px; font-weight: 800; color: var(--text-primary);">${formatNumber(alerts.length)} ${t('flaggedForReview')}</div>
      <div style="font-size: 12px; color: var(--zinc-400); margin: 4px 0 10px 0; min-height: 18px; line-height: 1.4;">${alertSubtext}</div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 500;">${t('meterFlaggedLabel')}</span>
        <span class="font-mono" style="color: var(--gold-primary); font-weight: 700;">${formatNumber(alertPct)}%</span>
      </div>
      <div class="tech-progress-container" title="${alertPct}% flagged">
        <div class="tech-progress-fill fill-gold" style="width: ${alertPct}%;"></div>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 600;">${alertBottomLabel}</span>
        <button class="nav-btn" onclick="event.stopPropagation(); window.appSwitchTab('cases')" title="${t('btnViewCases')}">
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg></span>
          <span>${t('btnViewCases')}</span>
        </button>
      </div>
    </div>

    <!-- Card 4: High Severity -->
    <div class="glass-panel kpi-bento-card" onclick="window.appOpenHighRisk()" role="button" tabindex="0" title="${t('btnPrioritize')}" style="padding: 20px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
        <div class="icon-box" style="background: rgba(200, 180, 138, 0.18); color: var(--gold-primary);"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
        <span class="font-mono" style="font-size: 11px; color: var(--zinc-400); font-weight: 700;">${t('kpiHighRiskTitle')}</span>
      </div>
      <div style="font-size: 26px; font-weight: 800; color: var(--text-primary);">${formatNumber(highRisk.length)} ${t('highRisk')}</div>
      <div style="font-size: 12px; color: var(--zinc-400); margin: 4px 0 10px 0; min-height: 18px; line-height: 1.4;">${highRiskSubtext}</div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 500;">${t('meterCriticalLabel')}</span>
        <span class="font-mono" style="color: var(--gold-primary); font-weight: 700;">${formatNumber(highRiskPct)}%</span>
      </div>
      <div class="tech-progress-container" title="${highRiskPct}% critical priority">
        <div class="tech-progress-fill fill-gold" style="width: ${highRiskPct}%;"></div>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: 11px;">
        <span style="color: var(--zinc-400); font-weight: 600;">${highRiskBottomLabel}</span>
        <button class="nav-btn" onclick="event.stopPropagation(); window.appOpenHighRisk()" title="${t('btnPrioritize')}">
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>
          <span>${t('btnPrioritize')}</span>
        </button>
      </div>
    </div>
  `;
}

// Helper: Render Dynamic Overview Alerts Table
function renderOverviewAlertsTable(alerts) {
  const lang = getLanguage();
  return `
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
      <div>
        <h2 style="font-size: 18px; font-weight: 700; color: var(--text-primary);">${t('priorityTriageTitle')}</h2>
        <p style="font-size: 12px; color: var(--zinc-400);">${t('priorityTriageDesc')}</p>
      </div>
      <div style="display: flex; gap: 8px;">
        <button class="nav-btn" onclick="window.appSwitchTab('cases')">
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg></span>
          <span>${t('btnViewCases')}</span>
        </button>
      </div>
    </div>

    <div style="overflow-x: auto;">
      <table class="enterprise-table">
        <thead>
          <tr>
            <th>${t('alertId')}</th>
            <th>${t('parcelKey')}</th>
            <th>${t('primaryRuleFired')}</th>
            <th>${t('triageScore')}</th>
            <th>${t('severity')}</th>
            <th>${t('status')}</th>
            <th>${t('action')}</th>
          </tr>
        </thead>
        <tbody>
          ${alerts.length === 0 ? `
            <tr>
              <td colspan="7" style="text-align: center; padding: 36px 16px; color: var(--zinc-400);">
                <div style="display:flex;align-items:center;justify-content:center;margin-bottom:10px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:32px;height:32px;opacity:0.5;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
                </div>
                <div style="font-weight: 700; color: var(--text-primary); font-size: 14px;">${lang === 'bn' ? 'কোনো সক্রিয় অসঙ্গতি সংকেত নেই' : 'No Active Discrepancy Alerts'}</div>
                <div style="font-size: 12px; margin-top: 4px; color: var(--zinc-500);">${lang === 'bn' ? 'সমস্ত রেকর্ড সমন্বিত ও ত্রুটিমুক্ত, অথবা উপরে পিডিএফ ফাইল ড্রপ করে বিশ্লেষণ শুরু করুন।' : 'All land records are verified clean. Drop a land-file PDF above to begin automated triage.'}</div>
              </td>
            </tr>
          ` : alerts.map(a => `
            <tr>
              <td class="font-mono" style="color: var(--gold-primary); font-weight: 600;">${a.id}</td>
              <td class="font-mono" style="font-weight: 600;">
                <a href="javascript:void(0)" onclick="window.appOpenParcel('${a.parcelId}')" style="color: var(--gold-primary); text-decoration: none;">
                  ${a.syntheticParcelKey}
                </a>
              </td>
              <td>
                <div style="font-weight: 600; color: var(--text-primary);">${formatRuleName(a.rulesTriggered[0]?.name) || t('discrepancySignal')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${a.rulesTriggered.length > 1 ? `+${a.rulesTriggered.length - 1} ${t('additionalRules')}` : t('singleFactor')}</div>
              </td>
              <td>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="font-mono" style="font-weight: 700; font-size: 14px;">${a.score}</span>
                  <div class="tech-progress-container" style="width: 50px;">
                    <div class="tech-progress-fill ${a.severity === 'HIGH' ? 'fill-red' : a.severity === 'MEDIUM' ? 'fill-gold' : 'fill-emerald'}" style="width: ${a.score}%;"></div>
                  </div>
                </div>
              </td>
              <td>
                <span class="badge ${a.severity === 'HIGH' ? 'badge-high' : a.severity === 'MEDIUM' ? 'badge-medium' : 'badge-low'}">
                  <span class="status-pulse-dot ${a.severity === 'HIGH' ? 'pulse-red' : a.severity === 'MEDIUM' ? 'pulse-gold' : 'pulse-emerald'}"></span>
                  ${formatSeverity(a.severity)}
                </span>
              </td>
              <td>
                <span style="font-size: 12px; color: var(--zinc-300);">${formatStatus(a.status)}</span>
              </td>
              <td>
                <div style="display: flex; gap: 6px; align-items: center;">
                  <button class="btn-secondary" style="padding: 4px 8px; font-size: 11px;" onclick="window.appOpenCaseModal('${a.id}')">
                    <span class="btn-label">${t('reviewCase')}</span>
                  </button>
                  <button class="btn-remove-doc" style="padding: 4px 8px; font-size: 11px;" onclick="window.appRemoveParcelRecord('${a.parcelId || a.syntheticParcelKey}')" title="${lang === 'bn' ? 'রেকর্ড মুছুন' : 'Delete Record'}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:13px;height:13px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                  </button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div style="margin-top: 16px; padding: 12px; background: var(--surface-0); border-radius: 8px; border: 1px solid var(--border-subtle); display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--zinc-400);">
      <div>
        <span style="display:inline-flex;align-items:center;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><line x1="9" y1="18" x2="15" y2="18"/><line x1="10" y1="22" x2="14" y2="22"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg><strong>${t('triageTransparency')}</strong> ${t('triageTransparencyDesc')}</span>
      </div>
      <button class="btn-secondary" style="font-size: 11px;" onclick="window.appRunRecheck()"><span class="btn-label">${t('reEvaluateRules')}</span></button>
    </div>
  `;
}

// Function to refresh overview cards and alerts table without resetting feedback
function refreshOverviewDashboard() {
  const parcels = repo.getParcels();
  const deeds = repo.getDeeds();
  const alerts = repo.getAlerts();
  const highRisk = alerts.filter(a => a.score >= 60);

  const bentoGrid = document.getElementById('overviewBentoGrid');
  if (bentoGrid) {
    bentoGrid.innerHTML = renderOverviewKpiCards(parcels, deeds, alerts, highRisk);
  }

  const alertsPanel = document.getElementById('overviewAlertsPanel');
  if (alertsPanel) {
    alertsPanel.innerHTML = renderOverviewAlertsTable(alerts);
  }
}
window.refreshOverviewDashboard = refreshOverviewDashboard;

// ==========================================
// 1. OVERVIEW DASHBOARD
// ==========================================
function renderOverviewDashboard() {
  pageTitle.textContent = t('mainTitle', 'Land Fraud & Double-Selling Detection System');
  pageSubtitle.textContent = t('mainSubtitle', 'Multi-registry reconciliation, document cryptographic fingerprinting, and rapid transfer velocity analysis');

  const parcels = repo.getParcels();
  const deeds = repo.getDeeds();
  const alerts = repo.getAlerts();
  const highRisk = alerts.filter(a => a.score >= 60);
  const auditLogs = repo.getAuditLogs().slice(0, 6);

  tabContainer.innerHTML = `
    <!-- BENTO ENTITY GRID -->
    <div class="bento-grid" id="overviewBentoGrid">
      ${renderOverviewKpiCards(parcels, deeds, alerts, highRisk)}
    </div>

    <!-- UNIT DOCUMENT INTAKE & VALIDATION (FULL WIDTH OUTSIDE BENTO GRID) -->
    ${renderUnitDocUploadSection('overview')}

    <!-- MANAGEMENT WORKSPACE -->
    <div class="workspace-split">
      <!-- Left Column: Recent Alerts Table -->
      <div class="glass-panel-static" style="padding: 24px;" id="overviewAlertsPanel">
        ${renderOverviewAlertsTable(alerts)}
      </div>

      <!-- Right Column: Stacked Widgets (Policy & Audit) -->
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Widget 1: Policy Toggles -->
        <div class="glass-panel-static" style="padding: 20px;">
          <h3 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--zinc-400); margin-bottom: 14px;">
            ${t('activeDetectionPolicies')}
          </h3>
          <div style="display: flex; flex-direction: column; gap: 14px;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('doubleSellingRule')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${t('doubleSellingRuleDesc')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('webCryptoSha256')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${t('webCryptoSha256Desc')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('regVsMutationCrossCheck')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${t('regVsMutationCrossCheckDesc')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('rapidTransferVelocity')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${t('rapidTransferVelocityDesc')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('sellerOwnerChainBreak')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${t('sellerOwnerChainBreakDesc')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>
          </div>
          <div style="margin-top: 14px; border-top: 1px solid var(--border-subtle); padding-top: 12px; text-align: right;">
            <button class="nav-btn" onclick="window.appSwitchTab('methodology')">
              <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg></span>
              <span>${t('btnConfigureWeights')}</span>
            </button>
          </div>
        </div>

        <!-- Widget 2: Audit Trail Timeline -->
        <div class="glass-panel-static" style="padding: 20px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <h3 style="font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--zinc-400);">
                ${t('auditTrailTitle')}
              </h3>
              <span class="badge badge-gold" style="font-size: 9px;">${t('immutableSim')}</span>
            </div>
            <button class="btn-clear-docs" onclick="window.appClearHistory()" title="Clear Audit History Logs">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:3px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg> <span class="btn-label">${getLanguage() === 'bn' ? 'ইতিহাস মুছুন' : 'Clear History'}</span>
            </button>
          </div>

          <div style="display: flex; flex-direction: column; gap: 12px;">
            ${auditLogs.map(l => `
              <div style="display: flex; gap: 10px; font-size: 12px; border-left: 2px solid var(--zinc-800); padding-left: 10px;">
                <div>
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span class="font-mono" style="font-size: 10px; color: var(--gold-primary); font-weight: 600;">${l.actorAlias}</span>
                    <span style="font-size: 10px; color: var(--zinc-500);">${new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div style="color: var(--text-secondary); margin-top: 2px; font-size: 11px;">${l.details}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 2. PARCEL & RECORD EXPLORER
// ==========================================
function renderParcelExplorer() {
  pageTitle.textContent = t('parcelExplorerTitle');
  pageSubtitle.textContent = t('parcelExplorerSubtitle');

  const parcels = repo.getParcels();
  const deeds = repo.getDeeds();
  const alerts = repo.getAlerts();

  // Filter based on search query
  const filtered = parcels.filter(p => {
    const q = searchQuery.toLowerCase();
    return p.syntheticParcelKey.toLowerCase().includes(q) ||
      p.demoDistrict.toLowerCase().includes(q) ||
      p.demoMouza.toLowerCase().includes(q) ||
      p.plotDagNo.toLowerCase().includes(q) ||
      p.currentOwnerAlias.toLowerCase().includes(q);
  });

  if (parcels.length === 0) {
    tabContainer.innerHTML = `
      ${renderUnitDocUploadSection('parcels')}
      <div class="glass-panel-static" style="padding: 40px; text-align: center;">
        <div style="display:flex;justify-content:center;margin-bottom:16px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:48px;height:48px;opacity:0.35;"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg></div>
        <h3 style="font-size: 20px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
          ${getLanguage() === 'bn' ? 'কোনো জমির রেকর্ড ভুক্তি নেই' : 'No Land Records Found'}
        </h3>
        <p style="font-size: 13px; color: var(--zinc-400); max-width: 500px; margin: 0 auto 20px auto;">
          ${getLanguage() === 'bn' ? 'জমির নতুন রেকর্ড ও দলিল আপলোড করতে উপরের "জমির রেকর্ড ইনপুট" বোতামে ক্লিক করুন।' : 'No land records currently registered. Use the "Input Land Record" button to manually add plots, deeds, and official documents.'}
        </p>
        <button class="btn-gold" onclick="window.appOpenManualIntake()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg><span class="btn-label">${getLanguage() === 'bn' ? 'জমির রেকর্ড ইনপুট করুন' : 'Input Land Record'}</span></button>
      </div>
    `;
    return;
  }

  tabContainer.innerHTML = `
    ${renderUnitDocUploadSection('parcels')}

    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
      <div style="display: flex; align-items: center; gap: 10px;">
        <span style="font-size: 13px; color: var(--zinc-400);">${t('showingOf')} <strong>${filtered.length}</strong> ${t('ofParcels')} ${parcels.length} ${t('demoParcels')}</span>
        ${searchQuery ? `<span class="badge badge-gold">${t('filter')}: "${searchQuery}" <button onclick="window.appClearSearch()" style="background:none;border:none;color:currentColor;cursor:pointer;margin-left:4px;display:inline-flex;align-items:center;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:12px;height:12px;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></span>` : ''}
      </div>
      <div style="font-size: 12px; color: var(--zinc-500); display:flex;align-items:center;gap:4px;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:12px;height:12px;flex-shrink:0;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        ${t('aliasesOnly')}
      </div>
    </div>

    <div class="parcels-card-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 20px;">
      ${filtered.map(p => {
        const parcelAlert = alerts.find(a => a.syntheticParcelKey === p.syntheticParcelKey);
        const parcelDeeds = deeds.filter(d => d.syntheticParcelKey === p.syntheticParcelKey);
        const score = parcelAlert?.score || 0;

        return `
          <div class="glass-panel" style="padding: 22px;">
            <div style="display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
              <div>
                <span class="font-mono" style="font-size: 11px; color: var(--gold-primary); font-weight: 700;">${p.syntheticParcelKey}</span>
                <h3 style="font-size: 18px; font-weight: 700; color: var(--text-primary); margin-top: 2px;">${t('plotDagNo')} ${p.plotDagNo}</h3>
                <div style="font-size: 12px; color: var(--zinc-400);">${p.demoMouza}</div>
              </div>
              <span class="badge ${score >= 60 ? 'badge-high' : score >= 30 ? 'badge-medium' : 'badge-low'}">
                ${score > 0 ? `${t('riskLabel')} ${score}/100` : t('cleanRecord')}
              </span>
            </div>

            <!-- Survey Generation Badges -->
            <div style="background: var(--surface-0); padding: 10px; border-radius: 8px; margin-bottom: 14px; border: 1px solid var(--border-subtle);">
              <div style="font-size: 11px; text-transform: uppercase; color: var(--zinc-500); font-weight: 700; margin-bottom: 6px;">
                ${t('surveyGenerations')}
              </div>
              <div class="survey-gen-grid" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; text-align: center; font-size: 11px;">
                ${p.surveyGenerations.map(s => `
                  <div style="background: var(--surface-1); padding: 4px; border-radius: 4px; border: 1px solid var(--border-subtle);">
                    <div style="font-weight: 700; color: var(--gold-primary);">${s.surveyType}</div>
                    <div class="font-mono" style="font-size: 10px; color: var(--text-primary);">${t('dag')} ${s.dagNo}</div>
                    <div style="font-size: 9px; color: var(--zinc-400);">${s.recordedAreaDecimal} ${t('dec')}</div>
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- Property Attributes -->
            <div class="parcel-props-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px; margin-bottom: 14px;">
              <div>
                <span style="color: var(--zinc-500);">${t('declaredArea')}</span>
                <span style="font-weight: 600; color: var(--text-primary); margin-left: 4px;">${p.declaredArea} ${p.areaUnit}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('primaryKhatian')}</span>
                <span class="font-mono" style="color: var(--gold-primary); margin-left: 4px;">${p.primaryKhatianRef}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('currentOwner')}</span>
                <span class="font-mono" style="color: var(--gold-primary); margin-left: 4px;">${p.currentOwnerAlias}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('associatedDeeds')}</span>
                <span style="font-weight: 600; color: var(--text-primary); margin-left: 4px;">${parcelDeeds.length} ${t('registeredCount')}</span>
              </div>
            </div>

            <!-- Action buttons -->
            <div class="parcel-card-actions" style="display: flex; gap: 8px; border-top: 1px solid var(--border-subtle); padding-top: 14px; flex-wrap: wrap;">
              <button class="btn-gold" style="flex: 1; justify-content: center; min-width: 140px;" onclick="window.appOpenParcel('${p.id}')">
                <span class="btn-label">${t('inspectLineageDeeds')}</span>
              </button>
              ${parcelAlert ? `
                <button class="btn-secondary" style="padding: 6px 12px; min-width: 90px;" onclick="window.appOpenCaseModal('${parcelAlert.id}')">
                  <span class="btn-label">${t('viewAlert')}</span>
                </button>
              ` : ''}
              <button class="btn-remove-record" style="padding: 6px 12px;" onclick="window.appRemoveParcelRecord('${p.id}')" title="${getLanguage() === 'bn' ? 'রেকর্ডটি মুছে ফেলুন' : 'Delete this record'}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:3px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg> <span class="btn-label">${getLanguage() === 'bn' ? 'মুছুন' : 'Delete'}</span>
              </button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// Modal: Detailed Parcel Inspection Drawer
window.appOpenParcel = function(parcelId) {
  const parcel = repo.getParcels().find(p => p.id === parcelId);
  if (!parcel) return;

  const deeds = repo.getDeeds().filter(d => d.syntheticParcelKey === parcel.syntheticParcelKey);
  const registrations = repo.getRegistrations().filter(r => r.syntheticParcelKey === parcel.syntheticParcelKey);
  const mutations = repo.getMutations().filter(m => m.syntheticParcelKey === parcel.syntheticParcelKey);
  const transfers = repo.getTransfers().filter(t => t.syntheticParcelKey === parcel.syntheticParcelKey);
  const alert = repo.getAlerts().find(a => a.syntheticParcelKey === parcel.syntheticParcelKey);

  modalContainer.style.display = 'flex';
  modalContainer.className = 'modal-overlay';
  modalContainer.innerHTML = `
    <div class="modal-content" style="padding: 28px;">
      <div style="display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 16px; border-bottom: 1px solid var(--border-subtle); padding-bottom: 14px;">
        <div>
          <span class="font-mono" style="font-size: 12px; color: var(--gold-primary); font-weight: 700;">${parcel.syntheticParcelKey}</span>
          <h2 style="font-size: 22px; font-weight: 800; color: var(--text-primary); margin-top: 2px;">
            ${t('plot')} / ${t('dag')} ${parcel.plotDagNo} • ${parcel.demoMouza}
          </h2>
          <div style="font-size: 13px; color: var(--zinc-400);">${parcel.demoDistrict}</div>
        </div>
        <button onclick="window.appCloseModal()" style="background:none;border:none;color:var(--zinc-400);cursor:pointer;display:flex;align-items:center;padding:4px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
      </div>

      <!-- Survey Generations Reconciliation Panel -->
      <div style="margin-bottom: 20px;">
        <h4 style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--zinc-400); margin-bottom: 8px;">
          ${t('cadastralSurveyLineage')}
        </h4>
        <div style="overflow-x: auto;">
          <table class="enterprise-table" style="font-size: 12px;">
            <thead>
              <tr>
                <th>${t('surveyEra')}</th>
                <th>${t('surveyYear')}</th>
                <th>${t('plotDagNoHeader')}</th>
                <th>${t('khatianReference')}</th>
                <th>${t('recordedArea')}</th>
                <th>${t('surveyRemarks')}</th>
              </tr>
            </thead>
            <tbody>
              ${parcel.surveyGenerations.map(s => `
                <tr>
                  <td style="font-weight: 700; color: var(--gold-primary);">${s.surveyType} ${t('survey')}</td>
                  <td class="font-mono">${s.surveyYear}</td>
                  <td class="font-mono">${t('dag')} ${s.dagNo}</td>
                  <td class="font-mono">${s.khatianNo}</td>
                  <td style="font-weight: 600;">${s.recordedAreaDecimal} ${t('decimals')}</td>
                  <td style="color: var(--zinc-400);">${formatSurveyRemark(s.remarks)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div style="font-size: 11px; color: var(--zinc-500); margin-top: 6px;">
          ℹ️ ${t('surveyNotice')}
        </div>
      </div>

      <!-- Associated Registered Deeds -->
      <div style="margin-bottom: 20px;">
        <h4 style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--zinc-400); margin-bottom: 8px;">
          ${t('associatedSubRegistryDeeds')} (${deeds.length})
        </h4>
        <div class="table-responsive" style="overflow-x: auto;">
          <table class="enterprise-table" style="font-size: 12px; min-width: 580px;">
            <thead>
              <tr>
                <th>${t('deedNo')}</th>
                <th>${t('sellerAlias')}</th>
                <th>${t('buyerAlias')}</th>
                <th>${t('date')}</th>
                <th>${t('area')}</th>
                <th>${t('registryOffice')}</th>
                <th>${t('status')}</th>
                <th>${t('action')}</th>
              </tr>
            </thead>
            <tbody>
              ${deeds.map(d => `
                <tr>
                  <td class="font-mono" style="color: var(--gold-primary);">${d.deedNo}</td>
                  <td class="font-mono" style="color: var(--zinc-400);">${d.sellerAlias}</td>
                  <td class="font-mono" style="color: var(--gold-primary); font-weight: 600;">${d.buyerAlias}</td>
                  <td class="font-mono">${formatDate(d.deedDate)}</td>
                  <td>${d.declaredArea} ${t('dec')}</td>
                  <td style="font-size: 11px; color: var(--zinc-400);">${d.sourceRegistryOffice}</td>
                  <td><span class="badge ${d.saleStatus === 'REGISTERED' ? 'badge-low' : 'badge-high'}">${formatStatus(d.saleStatus)}</span></td>
                  <td>
                    <button class="btn-remove-doc" style="padding: 2px 6px; font-size: 11px;" onclick="window.appRemoveDeed('${d.id || d.deedNo}')" title="${getLanguage() === 'bn' ? 'দলিল মুছুন' : 'Delete Deed'}">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:13px;height:13px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Registration vs Mutation Status -->
      <div class="dual-reg-compare-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="font-size: 12px; font-weight: 700; color: var(--gold-primary); margin-bottom: 6px;">${t('subRegistryRecord')}</div>
          ${registrations.length > 0 ? `
            <div style="font-size: 12px; color: var(--text-primary);">${t('deed')} <span class="font-mono">${registrations[0].deedRef}</span></div>
            <div style="font-size: 12px; color: var(--zinc-400);">${t('buyer')} <span class="font-mono">${registrations[0].buyerAlias}</span></div>
            <div style="font-size: 12px; color: var(--zinc-400);">${t('areaLabel')} ${registrations[0].area} ${registrations[0].areaUnit}</div>
            <div style="font-size: 11px; color: var(--emerald-accent); margin-top: 4px;">${t('statusLabel')} ${formatStatus(registrations[0].registrationStatus)}</div>
          ` : `<div style="color: var(--zinc-500); font-size: 12px;">${t('noRegFile')}</div>`}
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="font-size: 12px; font-weight: 700; color: var(--gold-primary); margin-bottom: 6px;">${t('acLandMutationRecord')}</div>
          ${mutations.length > 0 && mutations[0].isRecordPresent ? `
            <div style="font-size: 12px; color: var(--text-primary);">${t('deedRef')} <span class="font-mono">${mutations[0].deedRef}</span></div>
            <div style="font-size: 12px; color: var(--zinc-400);">${t('buyer')} <span class="font-mono">${mutations[0].buyerAlias}</span></div>
            <div style="font-size: 12px; color: var(--zinc-400);">${t('areaLabel')} ${mutations[0].area} ${mutations[0].areaUnit}</div>
            <div style="font-size: 11px; color: ${mutations[0].mutationStatus === 'OBJECTION_FILED' ? 'var(--red-accent)' : 'var(--emerald-accent)'}; margin-top: 4px;">${t('statusLabel')} ${formatStatus(mutations[0].mutationStatus)}</div>
          ` : `
            <div style="color: var(--red-accent); font-size: 12px; font-weight: 600;">${t('mutationRecordAbsent')}</div>
            <div style="font-size: 11px; color: var(--zinc-500); margin-top: 4px;">${t('mutationRecordAbsentDesc')}</div>
          `}
        </div>
      </div>

      <!-- Modal Footer -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-subtle); padding-top: 16px; flex-wrap: wrap; gap: 10px;">
        <div style="font-size: 12px; color: var(--zinc-400);">
          ${alert ? `${t('activeCase')} <strong style="color: var(--gold-primary);">${alert.id}</strong> (${t('score')} ${alert.score}/100)` : t('noActiveAlerts')}
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <button class="btn-remove-record" onclick="window.appRemoveParcelRecord('${parcel.id}')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:3px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg> <span class="btn-label">${getLanguage() === 'bn' ? 'রেকর্ডটি মুছুন' : 'Delete Record'}</span>
          </button>
          ${alert ? `
            <button class="btn-gold" onclick="window.appOpenCaseModal('${alert.id}')"><span class="btn-label">${t('openCaseDetail')}</span></button>
          ` : ''}
          <button class="btn-secondary" onclick="window.appCloseModal()"><span class="btn-label">${t('close')}</span></button>
        </div>
      </div>
    </div>
  `;
};

// ==========================================
// 3. DOCUMENT INTEGRITY CHECK
// ==========================================
function renderDocumentIntegrity() {
  pageTitle.textContent = t('docIntegrityTitle');
  pageSubtitle.textContent = t('docIntegritySubtitle');

  const fingerprints = repo.getFingerprints();
  if (fingerprints.length === 0) {
    tabContainer.innerHTML = `
      ${renderUnitDocUploadSection('integrity')}
      <div class="glass-panel-static" style="padding: 40px; text-align: center;">
        <div style="display:flex;justify-content:center;margin-bottom:16px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:48px;height:48px;opacity:0.35;"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
        <h3 style="font-size: 20px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
          ${getLanguage() === 'bn' ? 'কোনো দলিলের ফিঙ্গারপ্রিন্ট নেই' : 'No Document Fingerprints Yet'}
        </h3>
        <p style="font-size: 13px; color: var(--zinc-400); max-width: 500px; margin: 0 auto;">
          ${getLanguage() === 'bn' ? 'দলিল যাচাইয়ের জন্য প্রথমে জমির রেকর্ড ও দলিল ইনপুট করুন।' : 'Input land records with documents to see integrity verification. Use the "Input Land Record" button above.'}
        </p>
      </div>
    `;
    return;
  }
  const currentDoc = fingerprints.find(f => f.id === activeDocId) || fingerprints[0];
  const isMatch = currentDoc.referenceSha256 === currentDoc.observedSha256 && currentDoc.integrityStatus !== 'MISMATCH';

  tabContainer.innerHTML = `
    <!-- Top Selector -->
    <div style="display: flex; gap: 12px; margin-bottom: 24px; flex-wrap: wrap;">
      ${fingerprints.map(doc => `
        <button type="button" class="doc-selector-card ${doc.id === currentDoc.id ? 'active' : ''}" 
          onclick="window.appSelectDoc('${doc.id}')">
          <span class="doc-card-icon">${doc.integrityStatus === 'MATCH' ? '<svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>' : doc.integrityStatus === 'MISMATCH' ? '<svg viewBox="0 0 24 24" fill="none" stroke="var(--red-accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="var(--gold-primary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'}</span>
          <div style="text-align: left;">
            <div class="doc-card-title">${formatDocTitle(doc.documentTitle)}</div>
            <div class="doc-card-id font-mono">${doc.id.toUpperCase()}</div>
          </div>
        </button>
      `).join('')}
    </div>

    <div class="workspace-split">
      <!-- Left Column: SHA-256 Comparison & Content Inspector -->
      <div class="glass-panel-static" style="padding: 24px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
          <div>
            <h3 style="font-size: 18px; font-weight: 700; color: var(--text-primary);">${formatDocTitle(currentDoc.documentTitle)}</h3>
            <div style="font-size: 12px; color: var(--zinc-400);">${t('simulatedDeedArchive')}</div>
          </div>
          <span class="badge ${isMatch ? 'badge-low' : 'badge-high'}" style="font-size: 12px; padding: 6px 12px;">
            <span class="status-pulse-dot ${isMatch ? 'pulse-emerald' : 'pulse-red'}"></span>
            ${isMatch ? t('integrityVerified') : t('integrityMismatchDetected')}
          </span>
        </div>

        <!-- Fingerprint comparison blocks -->
        <div style="display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px;">
          <!-- Reference Hash -->
          <div style="background: var(--surface-0); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--zinc-400);">
                ${t('authorizedRefSha256')}
              </span>
              <span class="badge badge-low" style="font-size: 9px;">${t('authorizedAnchor')}</span>
            </div>
            <div class="font-mono" style="font-size: 12px; color: var(--emerald-accent); word-break: break-all; background: var(--code-bg); padding: 8px 12px; border-radius: 6px; border: 1px solid var(--border-subtle);">
              ${currentDoc.referenceSha256}
            </div>
          </div>

          <!-- Observed Hash -->
          <div style="background: var(--surface-0); padding: 14px; border-radius: 8px; border: 1px solid ${isMatch ? 'var(--border-subtle)' : 'rgba(185, 28, 28, 0.35)'};">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--zinc-400);">
                ${t('observedLiveSha256')}
              </span>
              <span class="badge ${isMatch ? 'badge-low' : 'badge-high'}" style="font-size: 9px;">
                ${isMatch ? t('exactMatch') : t('hashDivergence')}
              </span>
            </div>
            <div class="font-mono" style="font-size: 12px; color: ${isMatch ? 'var(--emerald-accent)' : 'var(--red-accent)'}; word-break: break-all; background: var(--code-bg); padding: 8px 12px; border-radius: 6px; border: 1px solid ${isMatch ? 'var(--border-subtle)' : 'rgba(185, 28, 28, 0.35)'};">
              ${currentDoc.observedSha256}
            </div>
          </div>
        </div>

        <!-- Raw Synthetic Deed Content -->
        <div style="margin-bottom: 20px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase;">
              ${t('syntheticDocContent')}
            </label>
            <span class="font-mono" style="font-size: 10px; color: var(--zinc-500);">${currentDoc.syntheticContent.length} ${t('bytes')}</span>
          </div>
          <textarea id="syntheticDocText" class="font-mono" rows="4" style="width: 100%; background: var(--code-bg); border: 1px solid var(--border-subtle); color: var(--text-secondary); border-radius: 8px; padding: 12px; font-size: 12px; outline: none; resize: vertical;">${currentDoc.syntheticContent}</textarea>
        </div>

        <!-- Action Controls -->
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="btn-gold" onclick="window.appRecalculateLiveHash()">
            <span class="btn-label">${t('recalculateSha256')}</span>
          </button>
          <button class="btn-secondary btn-tamper-action" onclick="window.appSimulateTamper('${currentDoc.id}')">
            <span class="btn-label">${t('simulateAlteredCopy')}</span>
          </button>
          <button class="btn-secondary btn-restore-action" onclick="window.appResetDocument('${currentDoc.id}')">
            <span class="btn-label">${t('restoreReferenceCopy')}</span>
          </button>
        </div>
      </div>

      <!-- Right Column: Verification Notes & File Warning -->
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Registry Variance Analysis Panel -->
        ${(() => {
          const fpContent = currentDoc.syntheticContent || '';
          const parcelMatch = fpContent.match(/PARCEL:([A-Za-z0-9._-]+)/);
          if (parcelMatch) {
            const linkedParcel = repo.getParcels().find(p => p.syntheticParcelKey === parcelMatch[1]);
            if (linkedParcel) return renderTamperDiffPanel(linkedParcel);
          }
          return '';
        })()}
        <div class="glass-panel-static" style="padding: 22px;">
          <h4 style="font-size: 14px; font-weight: 700; text-transform: uppercase; color: var(--gold-primary); margin-bottom: 12px;">
            ${t('cryptoIntegrityExplanation')}
          </h4>
          <p style="font-size: 13px; color: var(--zinc-300); line-height: 1.6; margin-bottom: 12px;">
            ${currentDoc.notes}
          </p>
          <div style="background: rgba(200, 180, 138, 0.1); border: 1px solid rgba(200, 180, 138, 0.25); border-radius: 8px; padding: 12px; font-size: 12px; color: var(--gold-primary); line-height: 1.5;">
            <strong>${t('securityDisclaimer')}</strong>
            <br>${t('securityDisclaimerBody')}
          </div>
        </div>

        <!-- Real Document Intake & Validation -->
        ${renderUnitDocUploadSection('integrity')}
      </div>
    </div>
  `;
}

window.appSelectDoc = function(docId) {
  activeDocId = docId;
  renderDocumentIntegrity();
};

window.appRecalculateLiveHash = async function() {
  const textarea = document.getElementById('syntheticDocText');
  if (!textarea) return;
  const liveText = textarea.value;
  const hash = await computeSha256(liveText);

  const doc = repo.getFingerprints().find(f => f.id === activeDocId);
  if (doc) {
    doc.syntheticContent = liveText;
    doc.observedSha256 = hash;
    doc.integrityStatus = hash === doc.referenceSha256 ? 'MATCH' : 'MISMATCH';
    repo.recalculateAllAlerts();
    renderDocumentIntegrity();
  }
};

window.appSimulateTamper = function(docId) {
  repo.simulateTamperDocument(docId);
  renderDocumentIntegrity();
};

window.appResetDocument = function(docId) {
  repo.resetDocument(docId);
  renderDocumentIntegrity();
};

// ==========================================
// 4. DOUBLE-SELLING DETECTION
// ==========================================
function renderDoubleSelling() {
  pageTitle.textContent = t('doubleSellingTitle');
  pageSubtitle.textContent = t('doubleSellingSubtitle');

  const deeds = repo.getDeeds();
  const parcels = repo.getParcels();

  // Find parcels with potential double-selling
  const doubleSellingCases = parcels.filter(p => {
    const pDeeds = deeds.filter(d => d.syntheticParcelKey === p.syntheticParcelKey && d.saleStatus === 'REGISTERED');
    const buyers = new Set(pDeeds.map(d => d.buyerAlias));
    return pDeeds.length > 1 && buyers.size > 1;
  });

  const conflictParcel = doubleSellingCases[0] || (parcels.length > 1 ? parcels[1] : parcels[0]);
  if (!conflictParcel) {
    tabContainer.innerHTML = `
      ${renderUnitDocUploadSection('double-selling')}
      <div class="glass-panel-static" style="padding: 40px; text-align: center;">
        <div style="display:flex;justify-content:center;margin-bottom:16px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:48px;height:48px;opacity:0.35;"><line x1="12" y1="3" x2="12" y2="20"/><line x1="8" y1="20" x2="16" y2="20"/><path d="M5 9l-2 5a4 4 0 0 0 8 0L9 9"/><path d="M19 9l-2 5a4 4 0 0 0 8 0l-2-5"/><line x1="5" y1="9" x2="19" y2="9"/></svg></div>
        <h3 style="font-size: 20px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
          ${getLanguage() === 'bn' ? 'কোনো রেকর্ড নেই' : 'No Records Found'}
        </h3>
        <p style="font-size: 13px; color: var(--zinc-400); max-width: 500px; margin: 0 auto;">
          ${getLanguage() === 'bn' ? 'দ্বৈত-বিক্রয় বিশ্লেষণের জন্য প্রথমে জমির রেকর্ড ইনপুট করুন।' : 'Input land records first to run double-selling detection analysis. Use the "Input Land Record" button above.'}
        </p>
      </div>
    `;
    return;
  }
  const conflictingDeeds = deeds.filter(d => d.syntheticParcelKey === conflictParcel.syntheticParcelKey);

  tabContainer.innerHTML = `
    <!-- Top summary card -->
    <div class="glass-panel-static" style="padding: 24px; margin-bottom: 24px; border-left: 4px solid var(--gold-primary);">
      <div style="display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="badge badge-high">${t('doubleSellingDetected')}</span>
            <span class="font-mono" style="font-size: 13px; color: var(--gold-primary); font-weight: 700;">${conflictParcel.syntheticParcelKey}</span>
          </div>
          <h2 style="font-size: 22px; font-weight: 800; color: var(--text-primary); margin: 6px 0;">
            ${t('plot')} ${conflictParcel.plotDagNo} • ${conflictParcel.demoMouza}
          </h2>
          <p style="font-size: 13px; color: var(--zinc-300); max-width: 800px;">
            ${t('twoDistinctDeeds')} ${conflictParcel.currentOwnerAlias} ${t('executedMultipleSales')}
          </p>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 12px; color: var(--zinc-400);">${t('rulesEngineWeight')}</div>
          <div class="font-mono" style="font-size: 28px; font-weight: 800; color: var(--gold-primary);">+40 ${t('pts')}</div>
          <button class="btn-gold" style="margin-top: 8px;" onclick="window.appRunDoubleSellingScan()"><span class="btn-label">${t('reRunDetection')}</span></button>
        </div>
      </div>
    </div>

    <!-- Real Document Intake & Validation for Double-Selling -->
    ${renderUnitDocUploadSection('double-selling')}

    <!-- Side-by-side Conflicting Deeds Evidence Table -->
    <div class="glass-panel-static" style="padding: 24px; margin-bottom: 24px;">
      <h3 style="font-size: 16px; font-weight: 700; color: var(--text-primary); margin-bottom: 14px;">
        ${t('conflictingTransferInstruments')}
      </h3>

      <div class="conflicting-deeds-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; margin-bottom: 20px;">
        ${conflictingDeeds.map((d, idx) => `
          <div class="conflicting-deed-card" style="background: var(--surface-1); border: 1px solid ${idx === 1 ? 'rgba(185, 28, 28, 0.35)' : 'var(--border-subtle)'}; border-radius: 12px; padding: 18px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <span class="badge ${idx === 1 ? 'badge-high' : 'badge-gold'}">${t('instrument')} #${idx + 1}</span>
              <span class="font-mono" style="font-size: 12px; color: var(--gold-primary); font-weight: 700;">${d.deedNo}</span>
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px;">
              <div>
                <span style="color: var(--zinc-500);">${getLanguage() === 'bn' ? 'দলিলের ধরন' : 'Deed Type'}</span>
                <span class="font-mono" style="color: var(--gold-primary); font-weight: 700; margin-left: 6px;">${d.deedType || (idx === 0 ? 'Saf-Kabala (Primary Deed)' : 'Saf-Kabala (Conflicting Deed)')}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('registrationDate')}</span>
                <span class="font-mono" style="color: var(--text-primary); font-weight: 600; margin-left: 6px;">${formatDate(d.deedDate)}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('sellerAliasLabel')}</span>
                <span class="font-mono" style="color: var(--red-accent); font-weight: 700; margin-left: 6px;">${d.sellerAlias}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('buyerAliasLabel')}</span>
                <span class="font-mono" style="color: var(--gold-primary); font-weight: 700; margin-left: 6px;">${d.buyerAlias}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('declaredAreaLabel')}</span>
                <span style="color: var(--text-primary); font-weight: 600; margin-left: 6px;">${d.declaredArea} ${t('decimals')}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('subRegistryOffice')}</span>
                <span style="color: var(--zinc-300); margin-left: 6px;">${d.sourceRegistryOffice}</span>
              </div>
              <div>
                <span style="color: var(--zinc-500);">${t('statusFieldLabel')}</span>
                <span class="badge badge-low" style="margin-left: 6px;">${formatStatus(d.saleStatus)}</span>
              </div>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Critical Notice on False Positives -->
      <div style="background: var(--surface-0); border: 1px solid var(--border-subtle); padding: 16px; border-radius: 8px; font-size: 12px; color: var(--zinc-300); line-height: 1.6;">
        <strong style="color: var(--gold-primary); display:inline-flex; align-items:center;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><line x1="12" y1="3" x2="12" y2="20"/><line x1="8" y1="20" x2="16" y2="20"/><path d="M5 9l-2 5a4 4 0 0 0 8 0L9 9"/><path d="M19 9l-2 5a4 4 0 0 0 8 0l-2-5"/><line x1="5" y1="9" x2="19" y2="9"/></svg>${t('falsePositiveTitle')}</strong>
        <br>${t('falsePositiveBody')}
        <br>${t('falsePositiveAction')}
      </div>
    </div>
  `;
}

window.appRunDoubleSellingScan = function() {
  repo.recalculateAllAlerts();
  renderDoubleSelling();
};

// ==========================================
// 5. RAPID TRANSFER DETECTION
// ==========================================
function renderRapidTransfers() {
  pageTitle.textContent = t('rapidTransfersTitle');
  pageSubtitle.textContent = t('rapidTransfersSubtitle');

  const settings = repo.getSettings();
  const transfers = repo.getTransfers();
  const parcels = repo.getParcels();

  // Check which parcels trigger
  const rapidParcel = parcels.find(p => {
    const pTransfers = transfers.filter(tr => tr.syntheticParcelKey === p.syntheticParcelKey);
    return pTransfers.length >= settings.rapidTransferCountThreshold;
  }) || parcels[0];
  if (!rapidParcel) {
    tabContainer.innerHTML = `
      ${renderUnitDocUploadSection('rapid-transfers')}
      <div class="glass-panel-static" style="padding: 40px; text-align: center;">
        <div style="display:flex;justify-content:center;margin-bottom:16px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:48px;height:48px;opacity:0.35;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></div>
        <h3 style="font-size: 20px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
          ${getLanguage() === 'bn' ? 'কোনো রেকর্ড নেই' : 'No Records Found'}
        </h3>
        <p style="font-size: 13px; color: var(--zinc-400); max-width: 500px; margin: 0 auto;">
          ${getLanguage() === 'bn' ? 'দ্রুত হস্তান্তর বিশ্লেষণের জন্য প্রথমে জমির রেকর্ড ইনপুট করুন।' : 'Input land records first to run rapid transfer detection. Use the "Input Land Record" button above.'}
        </p>
      </div>
    `;
    return;
  }
  const parcelTransfers = transfers
    .filter(tr => tr.syntheticParcelKey === rapidParcel.syntheticParcelKey)
    .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());

  // Determine if threshold is met
  const isTriggered = parcelTransfers.length >= settings.rapidTransferCountThreshold;

  tabContainer.innerHTML = `
    <!-- Real Document Intake & Validation for Rapid Transfers -->
    ${renderUnitDocUploadSection('rapid-transfers')}

    <!-- Rapid Sequence Timeline -->
    <div class="glass-panel-static" style="padding: 24px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
        <div>
          <span class="font-mono" style="font-size: 11px; color: var(--gold-primary); font-weight: 700;">${rapidParcel.syntheticParcelKey}</span>
          <h3 style="font-size: 18px; font-weight: 700; color: var(--text-primary);">
            ${t('plot')} ${rapidParcel.plotDagNo} • ${rapidParcel.demoMouza}
          </h3>
          <div style="font-size: 12px; color: var(--zinc-400);">${t('chainOfConveyances')}</div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 12px; color: var(--zinc-400);">${t('velocityWeight')}</div>
          <div class="font-mono" style="font-size: 22px; font-weight: 800; color: var(--gold-primary);">
            ${isTriggered ? '+15 PTS' : '0 PTS'}
          </div>
        </div>
      </div>

      <!-- Timeline visual -->
      <div style="display: flex; flex-direction: column; gap: 16px; margin-bottom: 24px;">
        ${parcelTransfers.map((tItem, index) => `
          <div class="transfer-chain-step-card" style="display: flex; gap: 16px; align-items: center; background: var(--surface-1); padding: 16px; border-radius: 8px; border: 1px solid var(--border-subtle);">
            <div style="background: var(--gold-primary); color: var(--surface-1); width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px;">
              ${index + 1}
            </div>
            <div style="flex: 1;">
              <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 4px;">
                <span class="font-mono" style="font-weight: 700; color: var(--text-primary); font-size: 13px;">${formatDate(tItem.eventDate)}</span>
                <span class="badge badge-gold" style="font-size: 10px;">${tItem.deedId}</span>
              </div>
              <div style="font-size: 13px; color: var(--zinc-300);">
                ${t('fromSeller')} <strong class="font-mono" style="color: var(--red-accent);">${tItem.sellerAlias}</strong> ${t('transferredToBuyer')} <strong class="font-mono" style="color: var(--emerald-accent);">${tItem.buyerAlias}</strong>
              </div>
            </div>
            <div style="text-align: right; font-size: 12px; color: var(--zinc-400);">
              <div>${t('areaLabel')} ${tItem.area} ${t('dec')}</div>
              <div class="font-mono" style="font-size: 10px; color: var(--zinc-500);">${formatStatus(tItem.status)}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Summary metrics box -->
      <div style="background: var(--surface-0); padding: 16px; border-radius: 8px; border: 1px solid var(--border-subtle); font-size: 13px; color: var(--zinc-300); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
        <div>
          <strong>${t('observedSequenceSpan')}</strong> ${t('recordedTransfersOver')} <strong>42 ${t('calendarDays')}</strong> ${t('averageFrequency')}
        </div>
        <button class="btn-secondary" onclick="window.appOpenCaseModal('alt-003')">
          <span class="btn-label">${t('inspectCaseFile')} alt-003</span>
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// 6. REGISTRATION VS MUTATION RECONCILIATION
// ==========================================
function renderReconciliation() {
  pageTitle.textContent = t('reconciliationTitle');
  pageSubtitle.textContent = t('reconciliationSubtitle');

  const parcels = repo.getParcels();
  const registrations = repo.getRegistrations();
  const mutations = repo.getMutations();

  if (parcels.length === 0) {
    tabContainer.innerHTML = `
      ${renderUnitDocUploadSection('reconciliation')}
      <div class="glass-panel-static" style="padding: 40px; text-align: center;">
        <div style="display:flex;justify-content:center;margin-bottom:16px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:48px;height:48px;opacity:0.35;"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg></div>
        <h3 style="font-size: 20px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
          ${getLanguage() === 'bn' ? 'কোনো রেকর্ড পাওয়া যায়নি' : 'No Records Found'}
        </h3>
        <p style="font-size: 13px; color: var(--zinc-400); max-width: 500px; margin: 0 auto 20px auto;">
          ${getLanguage() === 'bn' ? 'দ্বৈত-রেজিস্ট্রি ক্রস-সমন্বয় বিশ্লেষণের জন্য প্রথমে জমির রেকর্ড ইনপুট করুন।' : 'Input land records first to run dual-registry cross-reconciliation. Use the "Input Land Record" button.'}
        </p>
        <button class="btn-gold" onclick="window.appOpenManualIntake()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg><span class="btn-label">${getLanguage() === 'bn' ? 'জমির রেকর্ড ইনপুট করুন' : 'Input Land Record'}</span></button>
      </div>
    `;
    return;
  }

  tabContainer.innerHTML = `
    <!-- Real Document Intake & Validation for Dual-Registry Reconciliation -->
    ${renderUnitDocUploadSection('reconciliation')}

    <!-- Context Banner -->
    <div class="glass-panel-static" style="padding: 20px; margin-bottom: 24px; border-left: 4px solid var(--gold-primary);">
      <h3 style="font-size: 15px; font-weight: 700; color: var(--text-primary); margin-bottom: 6px;">
        ${t('institutionalGapTitle')}
      </h3>
      <p style="font-size: 13px; color: var(--zinc-300); line-height: 1.5;">
        ${t('institutionalGapBody')}
      </p>
    </div>

    <!-- Comparative Cases Cards -->
    <div style="display: flex; flex-direction: column; gap: 24px;">
      ${parcels.map(parcel => {
        const reg = registrations.find(r => r.syntheticParcelKey === parcel.syntheticParcelKey);
        const mut = mutations.find(m => m.syntheticParcelKey === parcel.syntheticParcelKey);

        const buyerMatch = reg && mut && reg.buyerAlias === mut.buyerAlias;
        const areaMatch = reg && mut && Math.abs(reg.area - mut.area) < 0.01;
        const recordPresent = mut && mut.isRecordPresent;

        let statusBadge = '';
        if (!recordPresent) {
          statusBadge = `<span class="badge badge-high">${t('mutationRecordAbsentBadge')}</span>`;
        } else if (!buyerMatch || !areaMatch) {
          statusBadge = `<span class="badge badge-high">${t('fieldDiscrepancyDetected')}</span>`;
        } else {
          statusBadge = `<span class="badge badge-low">${t('reconciledInDemo')}</span>`;
        }

        return `
          <div class="glass-panel-static" style="padding: 22px;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
              <div>
                <span class="font-mono" style="font-size: 11px; color: var(--gold-primary); font-weight: 700;">${parcel.syntheticParcelKey}</span>
                <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary);">
                  ${t('plot')} ${parcel.plotDagNo} • ${parcel.demoMouza}
                </h3>
              </div>
              <div style="display: flex; align-items: center; gap: 10px;">
                ${statusBadge}
                <button class="btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="window.appOpenParcel('${parcel.id}')">
                  <span class="btn-label">${t('viewPlot')}</span>
                </button>
              </div>
            </div>

            <!-- Field-by-field Comparison Table -->
            <div style="overflow-x: auto;">
              <table class="enterprise-table" style="font-size: 12px;">
                <thead>
                  <tr>
                    <th>${t('verificationField')}</th>
                    <th>${t('subRegistryDeedValue')}</th>
                    <th>${t('acLandMutationValue')}</th>
                    <th>${t('reconciliationResult')}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="font-weight: 600; color: var(--text-primary);">${t('deedCaseReference')}</td>
                    <td class="font-mono">${reg ? reg.deedRef : 'N/A'}</td>
                    <td class="font-mono">${mut ? mut.deedRef : 'N/A'}</td>
                    <td>
                      <span class="badge ${reg && mut && reg.deedRef === mut.deedRef ? 'badge-low' : 'badge-high'}">
                        ${reg && mut && reg.deedRef === mut.deedRef ? t('match') : t('mismatch')}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600; color: var(--text-primary);">${t('buyerTransfereeAlias')}</td>
                    <td class="font-mono" style="color: var(--gold-primary);">${reg ? reg.buyerAlias : 'N/A'}</td>
                    <td class="font-mono" style="color: ${buyerMatch ? 'var(--gold-primary)' : 'var(--red-accent)'}; font-weight: 700;">
                      ${mut ? mut.buyerAlias : 'N/A'}
                    </td>
                    <td>
                      <span class="badge ${buyerMatch ? 'badge-low' : 'badge-high'}">
                        ${buyerMatch ? t('match') : t('mismatchAlert')}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600; color: var(--text-primary);">${t('conveyedAreaDimension')}</td>
                    <td>${reg ? `${reg.area} ${reg.areaUnit}` : 'N/A'}</td>
                    <td style="font-weight: 700; color: ${areaMatch ? 'var(--text-primary)' : 'var(--red-accent)'};">
                      ${mut ? `${mut.area} ${mut.areaUnit}` : 'N/A'}
                    </td>
                    <td>
                      <span class="badge ${areaMatch ? 'badge-low' : 'badge-high'}">
                        ${areaMatch ? t('match') : t('areaDriftAlert')}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600; color: var(--text-primary);">${t('transactionSanctionDate')}</td>
                    <td class="font-mono">${reg ? formatDate(reg.transferDate) : 'N/A'}</td>
                    <td class="font-mono">${mut ? formatDate(mut.mutationDate) : 'N/A'}</td>
                    <td><span class="badge badge-low">${t('chronologyOk')}</span></td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600; color: var(--text-primary);">${t('administrativeStatus')}</td>
                    <td><span class="badge badge-low">${reg ? formatStatus(reg.registrationStatus) : 'N/A'}</span></td>
                    <td>
                      <span class="badge ${mut && mut.mutationStatus === 'OBJECTION_FILED' ? 'badge-high' : 'badge-low'}">
                        ${mut ? formatStatus(mut.mutationStatus) : 'N/A'}
                      </span>
                    </td>
                    <td>
                      <span class="badge ${mut && mut.mutationStatus === 'OBJECTION_FILED' ? 'badge-high' : 'badge-low'}">
                        ${mut && mut.mutationStatus === 'OBJECTION_FILED' ? t('caveatActive') : t('satisfactory')}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            ${!recordPresent ? `
              <div style="margin-top: 10px; font-size: 11px; color: var(--zinc-400); font-style: italic;">
                ℹ️ ${t('missingRecordNote')}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ==========================================
// 7. REVIEW CASES & ALERT MANAGEMENT
// ==========================================
// ==========================================
// 7. REVIEW CASES & ALERT MANAGEMENT
// ==========================================
function renderCaseManagement() {
  pageTitle.textContent = t('caseManagementTitle');
  pageSubtitle.textContent = t('caseManagementSubtitle');

  const allAlerts = repo.getAlerts();
  const settings = repo.getSettings();
  const lang = getLanguage();

  const highRiskAlerts = allAlerts.filter(a => a.score >= 60 || a.severity === 'HIGH');
  const medRiskAlerts = allAlerts.filter(a => (a.score >= 30 && a.score < 60) || a.severity === 'MEDIUM');
  const lowRiskAlerts = allAlerts.filter(a => a.score < 30 || a.severity === 'LOW');

  let alerts = allAlerts;
  if (currentCaseFilter === 'HIGH') alerts = highRiskAlerts;
  else if (currentCaseFilter === 'MEDIUM') alerts = medRiskAlerts;
  else if (currentCaseFilter === 'LOW') alerts = lowRiskAlerts;

  if (allAlerts.length === 0) {
    tabContainer.innerHTML = `
      ${renderUnitDocUploadSection('cases')}
      <div class="glass-panel-static" style="padding: 40px; text-align: center;">
        <div style="display:flex;justify-content:center;margin-bottom:16px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:48px;height:48px;opacity:0.35;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg></div>
        <h3 style="font-size: 20px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
          ${lang === 'bn' ? 'কোনো সক্রিয় ঝুঁকি কেস নেই' : 'No Active Alert Cases'}
        </h3>
        <p style="font-size: 13px; color: var(--zinc-400); max-width: 500px; margin: 0 auto;">
          ${lang === 'bn' ? 'সমস্ত রেকর্ড সমন্বিত রয়েছে অথবা কোনো অমিল পাওয়া যায়নি।' : 'All land records are reconciled or no discrepancy alerts have been triggered.'}
        </p>
      </div>
    `;
    return;
  }

  tabContainer.innerHTML = `
    <!-- Reviewer role banner -->
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; background: var(--surface-1); padding: 14px 20px; border-radius: 8px; border: 1px solid var(--border-subtle); flex-wrap: wrap; gap: 10px;">
      <div style="display: flex; align-items: center; gap: 10px;">
        <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></span>
        <div>
          <div style="font-size: 13px; font-weight: 700; color: var(--text-primary);">${t('activeSimulatedReviewer')} ${settings.reviewerAlias}</div>
          <div style="font-size: 11px; color: var(--zinc-400);">${t('simulatedRole')} <strong style="color: var(--gold-primary);">${settings.currentReviewerRole}</strong> ${t('uiSimulation')}</div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 12px; color: var(--zinc-400);">${t('switchPersona')}</span>
        <select onchange="window.appChangeRole(this.value)" style="background: var(--code-bg); border: 1px solid var(--border-subtle); color: var(--text-primary); padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 600;">
          <option value="Sub-Registrar" ${settings.currentReviewerRole === 'Sub-Registrar' ? 'selected' : ''}>${t('roleSubRegistrar')}</option>
          <option value="AC Land Officer" ${settings.currentReviewerRole === 'AC Land Officer' ? 'selected' : ''}>${t('roleAcLand')}</option>
          <option value="Land Auditor" ${settings.currentReviewerRole === 'Land Auditor' ? 'selected' : ''}>${t('roleAuditor')}</option>
        </select>
      </div>
    </div>

    <!-- Real Document Intake & Validation for Case Review -->
    ${renderUnitDocUploadSection('cases')}

    <!-- Cases Table -->
    <div class="glass-panel-static" style="padding: 24px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h3 style="font-size: 18px; font-weight: 700; color: var(--text-primary);">
            ${t('allDiscrepancyAlerts')} (${formatNumber(alerts.length)}${currentCaseFilter !== 'ALL' ? ` / ${formatNumber(allAlerts.length)}` : ''})
          </h3>
          <span style="font-size: 12px; color: var(--zinc-400);">${t('clickReviewCase')}</span>
        </div>
        <!-- Priority Filter Buttons -->
        <div class="case-filter-buttons-row" style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-secondary ${currentCaseFilter === 'ALL' ? 'active-filter' : ''}" onclick="window.appSetCaseFilter('ALL')" style="font-size: 11px; padding: 5px 12px;">
            <span class="btn-label">${t('allCases')} (${formatNumber(allAlerts.length)})</span>
          </button>
          <button class="btn-secondary ${currentCaseFilter === 'HIGH' ? 'active-filter active-high' : ''}" onclick="window.appSetCaseFilter('HIGH')" style="font-size: 11px; padding: 5px 12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> <span class="btn-label">${t('highRiskFilter')} (${formatNumber(highRiskAlerts.length)})</span>
          </button>
          <button class="btn-secondary ${currentCaseFilter === 'MEDIUM' ? 'active-filter active-med' : ''}" onclick="window.appSetCaseFilter('MEDIUM')" style="font-size: 11px; padding: 5px 12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> <span class="btn-label">${t('medRiskFilter')} (${formatNumber(medRiskAlerts.length)})</span>
          </button>
          <button class="btn-secondary ${currentCaseFilter === 'LOW' ? 'active-filter active-low' : ''}" onclick="window.appSetCaseFilter('LOW')" style="font-size: 11px; padding: 5px 12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> <span class="btn-label">${t('lowRiskFilter')} (${formatNumber(lowRiskAlerts.length)})</span>
          </button>
        </div>
      </div>

      <div style="overflow-x: auto;">
        <table class="enterprise-table">
          <thead>
            <tr>
              <th>${t('caseId')}</th>
              <th>${t('parcelKey')}</th>
              <th>${t('triggeredRulesBreakdown')}</th>
              <th>${t('triageScore')}</th>
              <th>${t('severity')}</th>
              <th>${t('currentStatus')}</th>
              <th>${t('assignedReviewer')}</th>
              <th>${t('action')}</th>
            </tr>
          </thead>
          <tbody>
            ${alerts.length === 0 ? `
              <tr>
                <td colspan="8" style="text-align: center; padding: 36px 16px; color: var(--zinc-400);">
                  <div style="display:flex;justify-content:center;margin-bottom:8px;"><svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>
                  <div style="font-weight: 700; color: var(--text-primary); font-size: 14px;">${lang === 'bn' ? 'এই ফিল্টারে কোনো কেস নেই' : 'No Cases Found Under This Filter'}</div>
                  <div style="font-size: 12px; margin-top: 4px; color: var(--zinc-500);">${lang === 'bn' ? 'অন্যান্য কেস দেখতে "সকল কেস" বোতামে চাপুন।' : 'Click "All Cases" to inspect records in other risk bands.'}</div>
                </td>
              </tr>
            ` : alerts.map(a => `
              <tr>
                <td class="font-mono" style="color: var(--gold-primary); font-weight: 700;">${a.id}</td>
                <td class="font-mono" style="font-weight: 600; color: var(--gold-primary);">${a.syntheticParcelKey}</td>
                <td>
                  <div style="display: flex; flex-direction: column; gap: 2px;">
                    ${a.rulesTriggered.map(r => `
                      <div style="font-size: 11px; color: var(--text-primary);">
                        • <strong>${formatRuleName(r.name)}</strong> <span class="font-mono" style="color: var(--gold-primary);">(+${r.weight})</span>
                      </div>
                    `).join('')}
                  </div>
                </td>
                <td>
                  <div class="font-mono" style="font-weight: 800; font-size: 15px; color: var(--gold-primary);">
                    ${formatNumber(a.score)} ${t('of100')}
                  </div>
                </td>
                <td>
                  <span class="badge ${a.severity === 'HIGH' ? 'badge-high' : a.severity === 'MEDIUM' ? 'badge-medium' : 'badge-low'}">
                    ${formatSeverity(a.severity)}
                  </span>
                </td>
                <td>
                  <span style="font-size: 12px; font-weight: 600; color: var(--text-secondary);">${formatStatus(a.status)}</span>
                </td>
                <td class="font-mono" style="font-size: 11px; color: var(--zinc-400);">
                  ${a.assignedReviewerAlias}
                </td>
                <td>
                  <button class="btn-gold" style="padding: 5px 10px; font-size: 11px;" onclick="window.appOpenCaseModal('${a.id}')">
                    <span class="btn-label">${t('reviewCase')}</span>
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// Case Detail Modal
window.appOpenCaseModal = function(caseId) {
  const alert = repo.getAlerts().find(a => a.id === caseId);
  if (!alert) return;

  const parcel = repo.getParcels().find(p => p.syntheticParcelKey === alert.syntheticParcelKey);
  const auditLogs = repo.getAuditLogs().filter(l => l.caseId === caseId);
  const settings = repo.getSettings();

  modalContainer.style.display = 'flex';
  modalContainer.className = 'modal-overlay';
  modalContainer.innerHTML = `
    <div class="modal-content" style="padding: 28px;">
      <!-- Header -->
      <div style="display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 1px solid var(--border-subtle); padding-bottom: 16px; margin-bottom: 20px;">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="badge ${alert.severity === 'HIGH' ? 'badge-high' : alert.severity === 'MEDIUM' ? 'badge-medium' : 'badge-low'}">${formatSeverity(alert.severity)} ${t('severityLabel')}</span>
            <span class="font-mono" style="font-size: 13px; color: var(--gold-primary); font-weight: 700;">${t('caseLabel')} ${alert.id}</span>
          </div>
          <h2 style="font-size: 22px; font-weight: 800; color: var(--text-primary); margin-top: 4px;">
            ${t('parcelLabel')} ${alert.syntheticParcelKey}
          </h2>
          <div style="font-size: 12px; color: var(--zinc-400);">${parcel ? `${parcel.demoMouza} • ${t('dag')} ${parcel.plotDagNo}` : ''}</div>
        </div>
        <button onclick="window.appCloseModal()" style="background:none;border:none;color:var(--zinc-400);cursor:pointer;display:flex;align-items:center;padding:4px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
      </div>

      <!-- Transparent Score Breakdown -->
      <div style="background: var(--surface-0); border: 1px solid var(--border-subtle); border-radius: 12px; padding: 18px; margin-bottom: 20px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
          <h4 style="font-size: 13px; text-transform: uppercase; font-weight: 700; color: var(--zinc-300);">
            ${t('deterministicScoreBreakdown')}
          </h4>
          <span class="font-mono" style="font-size: 22px; font-weight: 800; color: ${alert.score >= 60 ? 'var(--red-accent)' : 'var(--gold-primary)'};">
            ${alert.score} ${t('of100')}
          </span>
        </div>

        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${alert.rulesTriggered.map(r => `
            <div style="background: var(--code-bg); padding: 10px 14px; border-radius: 6px; border: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items: center;">
              <div>
                <div style="font-weight: 700; color: var(--text-primary); font-size: 13px;">${formatRuleName(r.name)}</div>
                <div style="font-size: 11px; color: var(--zinc-400);">${formatRuleDesc(r.name, r.description)}</div>
              </div>
              <span class="font-mono" style="font-weight: 800; color: var(--gold-primary); font-size: 14px;">+${r.weight} ${t('pts')}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Registry Variance Analysis -->
      ${parcel ? renderTamperDiffPanel(parcel) : ''}

      <!-- Supporting Evidence Refs -->
      <div style="margin-bottom: 20px;">
        <h4 style="font-size: 13px; text-transform: uppercase; font-weight: 700; color: var(--zinc-400); margin-bottom: 8px;">
          ${t('supportingEvidenceItems')}
        </h4>
        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
          ${alert.evidenceRefs.map(ref => `
            <span class="font-mono" style="background: var(--surface-1); border: 1px solid var(--border-subtle); padding: 4px 10px; border-radius: 6px; font-size: 12px; color: var(--gold-primary);">
              ${ref}
            </span>
          `).join('')}
        </div>
      </div>

      <!-- Recommended Next Action -->
      <div style="background: var(--surface-0); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 14px; margin-bottom: 20px; font-size: 12px; color: var(--gold-primary); line-height: 1.5;">
        <strong>${t('recommendedAction')}</strong>
        <br>${t('recommendedActionBody')}
      </div>

      <!-- Reviewer Note & Status Form -->
      <div style="background: var(--surface-1); border: 1px solid var(--border-subtle); border-radius: 12px; padding: 18px; margin-bottom: 20px;">
        <h4 style="font-size: 13px; text-transform: uppercase; font-weight: 700; color: var(--text-primary); margin-bottom: 12px;">
          ${t('reviewerTriageAction')}
        </h4>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 12px; color: var(--zinc-400); display: block; margin-bottom: 4px;">${t('transitionCaseStatus')}</label>
            <select id="caseStatusSelect" style="width: 100%; background: var(--code-bg); border: 1px solid var(--border-subtle); color: var(--text-primary); padding: 8px 12px; border-radius: 6px; font-size: 12px; outline: none;">
              <option value="New" ${alert.status === 'New' ? 'selected' : ''}>${t('statusNew')}</option>
              <option value="Under Review" ${alert.status === 'Under Review' ? 'selected' : ''}>${t('statusUnderReview')}</option>
              <option value="Resolved — No Issue Found" ${alert.status === 'Resolved — No Issue Found' ? 'selected' : ''}>${t('statusResolved')}</option>
              <option value="Escalated for Authorized Review" ${alert.status === 'Escalated for Authorized Review' ? 'selected' : ''}>${t('statusEscalated')}</option>
            </select>
          </div>

          <div>
            <label style="font-size: 12px; color: var(--zinc-400); display: block; margin-bottom: 4px;">${t('assignedReviewerAlias')}</label>
            <input type="text" id="caseReviewerInput" value="${alert.assignedReviewerAlias || settings.reviewerAlias}" class="font-mono" style="width: 100%; background: var(--code-bg); border: 1px solid var(--border-subtle); color: var(--text-primary); padding: 8px 12px; border-radius: 6px; font-size: 12px; outline: none;">
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: var(--zinc-400); display: block; margin-bottom: 4px;">${t('addReviewerNote')}</label>
          <textarea id="caseNoteInput" rows="2" placeholder="${t('reviewerNotePlaceholder')}" style="width: 100%; background: var(--code-bg); border: 1px solid var(--border-subtle); color: var(--text-primary); padding: 8px 12px; border-radius: 6px; font-size: 12px; outline: none; resize: vertical;"></textarea>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button class="btn-gold" onclick="window.appSaveCaseUpdates('${alert.id}')">
            <span class="btn-label">${t('saveStatusAddNote')}</span>
          </button>
        </div>
      </div>

      <!-- Case Note History -->
      ${alert.notes ? `
        <div style="margin-bottom: 20px;">
          <h4 style="font-size: 12px; text-transform: uppercase; font-weight: 700; color: var(--zinc-400); margin-bottom: 6px;">
            ${t('caseNotesLog')}
          </h4>
          <pre class="font-mono" style="background: var(--code-bg); padding: 12px; border-radius: 8px; border: 1px solid var(--border-subtle); color: var(--text-secondary); font-size: 11px; white-space: pre-wrap;">${alert.notes}</pre>
        </div>
      ` : ''}

      <!-- Modal Close Button & Record Removal -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-subtle); padding-top: 14px; flex-wrap: wrap; gap: 8px;">
        <button class="btn-remove-record" onclick="window.appRemoveParcelRecord('${parcel ? parcel.id : alert.syntheticParcelKey}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:3px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg> <span class="btn-label">${getLanguage() === 'bn' ? 'সম্পূর্ণ রেকর্ড মুছে ফেলুন' : 'Delete Associated Record'}</span>
        </button>
        <button class="btn-secondary" onclick="window.appCloseModal()"><span class="btn-label">${t('close')}</span></button>
      </div>
    </div>
  `;
};

window.appSaveCaseUpdates = function(caseId) {
  const statusSelect = document.getElementById('caseStatusSelect');
  const reviewerInput = document.getElementById('caseReviewerInput');
  const noteInput = document.getElementById('caseNoteInput');

  if (!statusSelect) return;

  const newStatus = statusSelect.value;
  const reviewer = reviewerInput ? reviewerInput.value : undefined;
  const note = noteInput ? noteInput.value : undefined;

  repo.updateAlertStatus(caseId, newStatus, note, reviewer);
  window.appCloseModal();
  renderView();
};

// ==========================================
// 8. METHODOLOGY, DEMO DATA & SETTINGS
// ==========================================
function renderMethodologySettings() {
  pageTitle.textContent = t('methodologyTitle');
  pageSubtitle.textContent = t('methodologySubtitle');

  const settings = repo.getSettings();

  tabContainer.innerHTML = `
    <!-- Real Document Intake & Validation for Methodology -->
    ${renderUnitDocUploadSection('methodology')}

    <!-- MANUAL LAND RECORD & FILE INTAKE HUB -->
    <div class="glass-panel-static" style="padding: 24px; margin-bottom: 24px; border-left: 4px solid var(--gold-primary);">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary);">
            ${getLanguage() === 'bn' ? 'ম্যানুয়াল ভূমি রেকর্ড ও দলিল ফাইল গ্রহণ হাব' : 'Manual Land Record & File Intake Hub'}
          </h3>
          <p style="font-size: 12px; color: var(--zinc-400);">
            ${getLanguage() === 'bn' 
              ? 'কোনো পূর্বনির্ধারিত প্রোটোটাইপ ছাড়া সরাসরি নিজস্ব দাগ, খতিয়ান, সাফ-কবলা দলিল ও স্ক্যান ফাইল ইনপুট দিন।' 
              : 'Directly input real/custom plots, khatians, registered deeds, and upload documents for instant fraud triage.'}
          </p>
        </div>
        <div style="display: flex; gap: 10px;">
          <button class="btn-gold" onclick="window.appOpenManualIntake()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:13px;height:13px;vertical-align:middle;margin-right:3px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
            <span class="btn-label">${getLanguage() === 'bn' ? 'নতুন রেকর্ড ইনপুট' : 'Input Land Record'}</span>
          </button>
          <button class="btn-secondary" style="color: var(--red-accent); border-color: rgba(185, 28, 28, 0.35);" onclick="window.appResetSeedData()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:13px;height:13px;vertical-align:middle;margin-right:3px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            <span class="btn-label">${getLanguage() === 'bn' ? 'সমস্ত রেকর্ড মুছুন' : 'Clear All Records'}</span>
          </button>
        </div>
      </div>
      <div style="background: var(--surface-2); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle); font-size: 12px; color: var(--zinc-300); line-height: 1.6;">
        ${getLanguage() === 'bn'
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;flex-shrink:0;margin-top:1px;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> <strong>স্বয়ংক্রিয় যাচাইকরণ:</strong> প্রতিটি ম্যানুয়াল এন্ট্রি করার সাথে সাথে সিস্টেম স্বতঃস্ফূর্তভাবে ক্রিপ্টোগ্রাফিক SHA-256 হ্যাশ গণনা করবে, ম্যাজিক বাইট ফরম্যাট যাচাই করবে এবং দ্বৈত-বিক্রয়, দ্রুত হস্তান্তর ও নামজারি সমন্বয় টেস্ট রান করবে।'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;flex-shrink:0;margin-top:1px;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> <strong>Automated Verification:</strong> Upon manual submission, LandSentry executes real-time Web Crypto SHA-256 hash calculation, magic-byte document structure inspection, and deterministic double-selling & rapid-transfer verification.'}
      </div>
    </div>

    <!-- CONFIGURABLE HEURISTIC WEIGHTS & THRESHOLDS (PRD Section 7) -->
    <div class="glass-panel-static" style="padding: 24px; margin-bottom: 24px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 16px;">
        <div>
          <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary);">${t('configurableWeightsTitle')}</h3>
          <p style="font-size: 12px; color: var(--zinc-400);">${t('configurableWeightsDesc')}</p>
        </div>
        <span class="badge badge-gold font-mono">${t('deterministicEngine')}</span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px;">
        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${t('possibleDoubleSellingWeight')}</label>
            <span class="font-mono font-bold" style="color: var(--gold-primary);">+${settings.weightDoubleSelling}</span>
          </div>
          <input type="range" min="10" max="60" step="5" value="${settings.weightDoubleSelling}" 
                 onchange="window.appUpdateWeight('weightDoubleSelling', this.value)" style="width: 100%;">
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">${t('prdBaseline')} +40</div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${t('docHashMismatchWeight')}</label>
            <span class="font-mono font-bold" style="color: var(--gold-primary);">+${settings.weightDocumentIntegrity}</span>
          </div>
          <input type="range" min="10" max="50" step="5" value="${settings.weightDocumentIntegrity}" 
                 onchange="window.appUpdateWeight('weightDocumentIntegrity', this.value)" style="width: 100%;">
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">${t('prdBaseline')} +25</div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${t('regMutationMismatchWeight')}</label>
            <span class="font-mono font-bold" style="color: var(--gold-primary);">+${settings.weightRegMutationMismatch}</span>
          </div>
          <input type="range" min="10" max="40" step="5" value="${settings.weightRegMutationMismatch}" 
                 onchange="window.appUpdateWeight('weightRegMutationMismatch', this.value)" style="width: 100%;">
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">${t('prdBaseline')} +20</div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${t('rapidTransferPatternWeight')}</label>
            <span class="font-mono font-bold" style="color: var(--emerald-accent);">+${settings.weightRapidTransfer}</span>
          </div>
          <input type="range" min="5" max="30" step="5" value="${settings.weightRapidTransfer}" 
                 onchange="window.appUpdateWeight('weightRapidTransfer', this.value)" style="width: 100%;">
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">${t('prdBaseline')} +15</div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${t('rapidTransferThreshold')}</label>
            <span class="font-mono font-bold" style="color: var(--gold-primary);">${settings.rapidTransferCountThreshold} ${t('transfers')}</span>
          </div>
          <input type="range" min="2" max="6" step="1" value="${settings.rapidTransferCountThreshold}" 
                 onchange="window.appUpdateWeight('rapidTransferCountThreshold', this.value)" style="width: 100%;">
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">${t('defaultTransfers')} 3 ${t('transfersInDays')} ${settings.rapidTransferWindowDays} ${t('days')}</div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${t('missingFieldWeight')}</label>
            <span class="font-mono font-bold" style="color: var(--emerald-accent);">+${settings.weightMissingFields}</span>
          </div>
          <input type="range" min="5" max="25" step="5" value="${settings.weightMissingFields}" 
                 onchange="window.appUpdateWeight('weightMissingFields', this.value)" style="width: 100%;">
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">${t('prdBaseline')} +10</div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
          <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${t('sellerOwnerWeight')}</label>
            <span class="font-mono font-bold" style="color: var(--gold-primary);">+${settings.weightSellerNotOwner ?? 30}</span>
          </div>
          <input type="range" min="10" max="50" step="5" value="${settings.weightSellerNotOwner ?? 30}" 
                 onchange="window.appUpdateWeight('weightSellerNotOwner', this.value)" style="width: 100%;">
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">${t('prdBaseline')} +30</div>
        </div>
      </div>
    </div>

    <!-- PRD ETHICAL SAFEGUARDS: Methodology & Non-Goals — all advisory signals flagged for review -->
    <div class="glass-panel-static" style="padding: 24px; margin-bottom: 24px;">
      <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
        ${t('methodologyNonGoals')} <!-- Methodology & Non-Goals -->
      </h3>
      <p style="font-size: 12px; color: var(--zinc-400); margin-bottom: 16px;">
        ${t('methodologyNonGoalsDesc')}
      </p>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px;">
        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border-left: 3px solid var(--gold-primary);">
          <div style="font-size: 12px; font-weight: 800; color: var(--gold-primary);">${t('noLegalAdjudication')}</div>
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">
            ${t('noLegalAdjudicationDesc')}
          </div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border-left: 3px solid var(--gold-primary);">
          <div style="font-size: 12px; font-weight: 800; color: var(--gold-primary);">${t('noBlackBoxLLM')}</div>
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">
            ${t('noBlackBoxLLMDesc')}
          </div>
        </div>

        <div style="background: var(--surface-1); padding: 14px; border-radius: 8px; border-left: 3px solid var(--emerald-accent);">
          <div style="font-size: 12px; font-weight: 800; color: var(--emerald-accent);">${t('noLiveGovtScraping')}</div>
          <div style="font-size: 11px; color: var(--zinc-400); margin-top: 4px;">
            ${t('noLiveGovtScrapingDesc')}
          </div>
        </div>
      </div>
    </div>

    <!-- Export & Data Management -->
    <div class="glass-panel-static" style="padding: 24px;">
      <h3 style="font-size: 17px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
        ${t('syntheticDataExport')}
      </h3>
      <p style="font-size: 12px; color: var(--zinc-400); margin-bottom: 16px;">
        ${t('syntheticDataExportDesc')}
      </p>

      <div style="display: flex; gap: 12px; flex-wrap: wrap;">
        <button class="btn-gold" onclick="window.appExportJson()">
          <span class="btn-label">${t('exportJson')}</span>
        </button>
        <button class="btn-secondary" onclick="window.appExportCsv()">
          <span class="btn-label">${t('exportCsv')}</span>
        </button>
        <button class="btn-secondary" style="color: var(--red-accent); border-color: rgba(185, 28, 28, 0.35);" onclick="window.appResetSeedData()">
          <span class="btn-label">${t('resetDemoData')}</span>
        </button>
      </div>
    </div>
  `;
}

window.appUpdateWeight = function(key, val) {
  const updateObj = {};
  updateObj[key] = parseInt(val, 10);
  repo.updateSettings(updateObj);
  repo.recalculateAllAlerts();
  renderMethodologySettings();
};



window.appOpenHighRisk = function() {
  currentCaseFilter = 'HIGH';
  switchTab('cases');
};

window.appSetCaseFilter = function(filter) {
  currentCaseFilter = filter;
  renderCaseManagement();
};

window.appClearSearch = function() {
  searchQuery = '';
  if (globalSearchInput) globalSearchInput.value = '';
  renderView();
};

window.appRunRecheck = function() {
  repo.recalculateAllAlerts();
  renderView();
};

window.appResetSeedData = function() {
  if (confirm(t('confirmReset'))) {
    repo.resetToSeed();
    renderView();
  }
};

window.appRemoveUploadedDoc = function(sha256) {
  const lang = getLanguage();
  const msg = lang === 'bn' ? 'আপনি কি নিশ্চিত যে আপনি এই নথিটি মুছে ফেলতে চান?' : 'Are you sure you want to remove this document?';
  if (confirm(msg)) {
    repo.removeUploadedDoc(sha256);
    renderView();
  }
};

window.appClearUploadedDocs = function(unitId) {
  const lang = getLanguage();
  const msg = lang === 'bn' ? 'আপনি কি নিশ্চিত যে আপনি সব আপলোডকৃত নথি মুছে ফেলতে চান?' : 'Are you sure you want to remove all uploaded documents?';
  if (confirm(msg)) {
    repo.clearUploadedDocs(unitId);
    renderView();
  }
};

window.appClearAllPdfs = function() {
  repo.clearUploadedPdfs();
  renderView();
};

window.appRemoveParcelRecord = function(parcelId) {
  if (!parcelId) return;
  const lang = getLanguage();
  const msg = lang === 'bn' 
    ? 'আপনি কি নিশ্চিত যে আপনি এই জমির রেকর্ডটি সম্পূর্ণভাবে মুছে ফেলতে চান?' 
    : 'Are you sure you want to permanently remove this land record and its associated lineage?';
  if (confirm(msg)) {
    repo.removeParcel(parcelId);
    window.appCloseModal();
    renderView();
  }
};

window.appRemoveDeed = function(deedId) {
  if (!deedId) return;
  const lang = getLanguage();
  const msg = lang === 'bn' 
    ? 'আপনি কি নিশ্চিত যে আপনি এই দলিলটি মুছে ফেলতে চান?' 
    : 'Are you sure you want to remove this deed?';
  if (confirm(msg)) {
    repo.removeDeed(deedId);
    window.appCloseModal();
    renderView();
  }
};

window.appClearHistory = function() {
  const lang = getLanguage();
  const msg = lang === 'bn'
    ? 'আপনি কি প্রোগ্রাম হিস্ট্রি এবং সমস্ত অডিট লগ মুছে ফেলতে চান?'
    : 'Are you sure you want to clear the audit history and activity logs?';
  if (confirm(msg)) {
    repo.clearHistory();
    renderView();
  }
};

window.appChangeRole = function(newRole) {
  repo.updateSettings({ currentReviewerRole: newRole });
  if (roleSelector) roleSelector.value = newRole;
  renderView();
};

// Export Handlers
window.appExportJson = function() {
  const jsonStr = repo.exportSyntheticDataJson();
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `landsentry_synthetic_records_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

window.appExportCsv = function() {
  const csvStr = repo.exportSyntheticAlertsCsv();
  const blob = new Blob([csvStr], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `landsentry_synthetic_alerts_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

window.appCloseModal = function() {
  modalContainer.style.display = 'none';
  renderView();
};

// =====================================================================
// ABOUT LANDSENTRY & CORE DEVELOPERS SECTION
// =====================================================================
function renderAboutSection() {
  const pageTitle = document.getElementById('pageTitle');
  const pageSubtitle = document.getElementById('pageSubtitle');
  const trackLabel = document.getElementById('headerTrackLabel');
  
  if (pageTitle) {
    pageTitle.textContent = getLanguage() === 'bn' ? 'ল্যান্ডসেন্ট্রি ও ডেভেলপার পরিচিতি' : 'About LandSentry & Core Developers';
  }
  if (pageSubtitle) {
    pageSubtitle.textContent = getLanguage() === 'bn'
      ? 'সিস্টেমের রূপকল্প, প্রাতিষ্ঠানিক লক্ষ্য এবং প্ল্যাটফর্মটির প্রকৌশলী দল'
      : 'Institutional verification vision, core objectives, and platform engineering team';
  }
  if (trackLabel) {
    trackLabel.textContent = 'Platform Architecture / System Integrity & Developers';
  }

  const fatinMail = ['fatinsharhadofficial2005', 'gmail.com'].join(String.fromCharCode(64));
  const tanvirMail = ['tanvir088033', 'gmail.com'].join(String.fromCharCode(64));

  tabContainer.innerHTML = `
    <!-- 1. ABOUT SUBSECTION: PLATFORM MISSION & VISION -->
    <div class="about-hero-panel">
      <div class="about-hero-badge">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span>About LandSentry</span>
      </div>

      <h2 class="about-hero-title">
        Intelligent Land Record Verification & Fraud Detection System
      </h2>

      <div class="about-paragraphs-wrapper">
        <p class="about-paragraph">
          <strong>LandSentry</strong> is an intelligent land record verification and fraud detection platform designed to strengthen transparency, integrity, and trust in land administration.
        </p>
        <p class="about-paragraph">
          Developed as a solution for modern land management challenges, LandSentry focuses on identifying suspicious land transactions, detecting potential double-selling, verifying document integrity, monitoring rapid ownership transfers, and reconciling discrepancies across multiple land registries.
        </p>
        <p class="about-paragraph">
          By combining structured data analysis, automated verification mechanisms, and human-assisted review, the platform helps authorized officials identify potential irregularities more efficiently and make informed decisions.
        </p>
        <p class="about-paragraph">
          Our vision is to contribute to a more secure, transparent, and accountable land management ecosystem where every record matters and every transfer deserves verification.
        </p>
      </div>

      <!-- Core Architectural Pillars -->
      <div class="about-pillars-grid">
        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Balance Scale (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="3" x2="12" y2="20" />
              <line x1="8" y1="20" x2="16" y2="20" />
              <path d="M5 9l-2 5a4 4 0 0 0 8 0L9 9" />
              <path d="M19 9l-2 5a4 4 0 0 0 8 0l-2-5" />
              <line x1="5" y1="9" x2="19" y2="9" />
            </svg>
          </div>
          <div class="about-pillar-title">Transparency & Trust</div>
          <div class="about-pillar-desc">Strengthening institutional governance with deterministic rule engines and statutory advisory triage signals.</div>
        </div>

        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Refresh / Sync (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
          </div>
          <div class="about-pillar-title">Multi-Registry Reconciliation</div>
          <div class="about-pillar-desc">Reconciling Sub-Registry registered deeds directly against AC Land Upazila mutation dockets in real-time.</div>
        </div>

        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Shield Lock (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <rect x="9" y="11" width="6" height="5" rx="1" />
              <path d="M10 11V9a2 2 0 0 1 4 0v2" />
            </svg>
          </div>
          <div class="about-pillar-title">Cryptographic Integrity</div>
          <div class="about-pillar-desc">Web Crypto SHA-256 digital fingerprinting detecting altered deed copies, doctored seals, and hash mismatches.</div>
        </div>

        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Zap / Lightning (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
          </div>
          <div class="about-pillar-title">Velocity & Conflict Radar</div>
          <div class="about-pillar-desc">Identifying rapid-succession sales within 90 days and detecting forked ownership chains before registration.</div>
        </div>
      </div>
    </div>

    <!-- 2. DEVELOPERS SUBSECTION: INTERACTIVE 3D FLIP CARDS -->
    <div class="developers-section-container">
      <div class="developers-section-header">
        <h2 class="developers-section-title">Developers</h2>
        <p class="developers-section-subtitle">
          Engineers and system architects behind the design and implementation of LandSentry
        </p>
      </div>

      <div class="developers-cards-grid">
        <!-- DEVELOPER 1: FATIN SHARHAD (LEAD DEVELOPER) -->
        <div class="dev-flip-card" tabindex="0">
          <div class="dev-flip-card-inner">
            <!-- Front Face: Photo, Name in bold and visible, Roleplay -->
            <div class="dev-flip-card-front">
              <div class="dev-photo-wrapper">
                <img src="./assets/fatin_sharhad.jpg" alt="Fatin Sharhad" class="dev-card-photo" onerror="this.onerror=null;this.src='./public/assets/fatin_sharhad.jpg'" />
                <div class="dev-photo-gradient"></div>
                <div class="dev-card-chip">Lead Developer</div>
              </div>
              <div class="dev-front-info">
                <h3 class="dev-name">Fatin Sharhad</h3>
                <div class="dev-role">Developer</div>
                <div class="dev-focus-track">Software Development · System Design</div>
                <a href="mailto:${fatinMail}" class="dev-front-email" data-email="${fatinMail}" title="Email: ${fatinMail}">
                  <!-- Dazzle Line: Mail Alt 533194 -->
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span>${fatinMail}</span>
                </a>
                <div class="dev-flip-prompt">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"/>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                  </svg>
                  <span>Hover to flip for bio & contact</span>
                </div>
              </div>
            </div>

            <!-- Back Face: Flipped on hover, shows About Us quote & Clickable Contact Icons -->
            <div class="dev-flip-card-back">
              <div class="dev-back-header">
                <div class="dev-back-avatar-ring">
                  <img src="./assets/fatin_sharhad.jpg" alt="Fatin Sharhad" class="dev-back-avatar" onerror="this.onerror=null;this.src='./public/assets/fatin_sharhad.jpg'" />
                </div>
                <h3 class="dev-back-name">Fatin Sharhad</h3>
                <div class="dev-back-role">Developer</div>
                <div class="dev-back-track">Software Development · System Design</div>
              </div>

              <div class="dev-back-divider"></div>

              <div class="dev-quote-box">
                <svg class="dev-quote-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/>
                </svg>
                <p class="dev-quote-text">
                  "Passionate about software engineering, problem-solving, and intelligent technologies, contributing to the development and implementation"
                </p>
              </div>

              <div class="dev-social-section">
                <div class="dev-social-label">Connect Directly</div>
                <div class="dev-social-icons">
                  <!-- Facebook -->
                  <a href="https://www.facebook.com/wasi.fatin" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-fb" title="Facebook Profile">
                    <svg viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  </a>
                  <!-- LinkedIn -->
                  <a href="https://www.linkedin.com/in/fatinsharhad/" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-li" title="LinkedIn Profile">
                    <svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
                  </a>
                  <!-- GitHub -->
                  <a href="https://github.com/wasifatin" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-gh" title="GitHub Profile">
                    <svg viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
                  </a>
                  <!-- Mail (Dazzle Line: Mail Alt 533194) -->
                  <a href="mailto:${fatinMail}" class="dev-social-btn dev-btn-mail" data-email="${fatinMail}" title="Email: ${fatinMail}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                      <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                    </svg>
                  </a>
                </div>

                <!-- Direct Email Link Badge -->
                <a href="mailto:${fatinMail}" class="dev-email-badge" data-email="${fatinMail}" title="Send email to ${fatinMail}">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span class="dev-email-text">${fatinMail}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <!-- DEVELOPER 2: MD. TANVIR HOSSAIN (TECHNICAL DEVELOPER) -->
        <div class="dev-flip-card" tabindex="0">
          <div class="dev-flip-card-inner">
            <!-- Front Face: Photo, Name in bold and visible, Roleplay -->
            <div class="dev-flip-card-front">
              <div class="dev-photo-wrapper">
                <img src="./assets/tanvir_hossain.jpg" alt="Md. Tanvir Hossain" class="dev-card-photo" onerror="this.onerror=null;this.src='./public/assets/tanvir_hossain.jpg'" />
                <div class="dev-photo-gradient"></div>
                <div class="dev-card-chip">Technical Developer</div>
              </div>
              <div class="dev-front-info">
                <h3 class="dev-name">Md. Tanvir Hossain</h3>
                <div class="dev-role">Developer</div>
                <div class="dev-focus-track">Software Development · Technical Implementation</div>
                <a href="mailto:${tanvirMail}" class="dev-front-email" data-email="${tanvirMail}" title="Email: ${tanvirMail}">
                  <!-- Dazzle Line: Mail Alt 533194 -->
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span>${tanvirMail}</span>
                </a>
                <div class="dev-flip-prompt">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"/>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                  </svg>
                  <span>Hover to flip for bio & contact</span>
                </div>
              </div>
            </div>

            <!-- Back Face: Flipped on hover, shows About Us quote & Clickable Contact Icons -->
            <div class="dev-flip-card-back">
              <div class="dev-back-header">
                <div class="dev-back-avatar-ring">
                  <img src="./assets/tanvir_hossain.jpg" alt="Md. Tanvir Hossain" class="dev-back-avatar" onerror="this.onerror=null;this.src='./public/assets/tanvir_hossain.jpg'" />
                </div>
                <h3 class="dev-back-name">Md. Tanvir Hossain</h3>
                <div class="dev-back-role">Developer</div>
                <div class="dev-back-track">Software Development · Technical Implementation</div>
              </div>

              <div class="dev-back-divider"></div>

              <div class="dev-quote-box">
                <svg class="dev-quote-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/>
                </svg>
                <p class="dev-quote-text">
                  "Contributing to the technical development of LandSentry, working toward building a practical and reliable solution for land record verification and fraud detection."
                </p>
              </div>

              <div class="dev-social-section">
                <div class="dev-social-label">Connect Directly</div>
                <div class="dev-social-icons">
                  <!-- Facebook -->
                  <a href="https://www.facebook.com/profile.php?id=100056908245917" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-fb" title="Facebook Profile">
                    <svg viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  </a>
                  <!-- Instagram -->
                  <a href="https://www.instagram.com/tan.vir_uke" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-ig" title="Instagram Profile">
                    <svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                  </a>
                  <!-- LinkedIn -->
                  <a href="https://www.linkedin.com/in/md-tanvir-hossain-48554b298/" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-li" title="LinkedIn Profile">
                    <svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
                  </a>
                  <!-- Mail (Dazzle Line: Mail Alt 533194) -->
                  <a href="mailto:${tanvirMail}" class="dev-social-btn dev-btn-mail" data-email="${tanvirMail}" title="Email: ${tanvirMail}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                      <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                    </svg>
                  </a>
                </div>

                <!-- Direct Email Link Badge -->
                <a href="mailto:${tanvirMail}" class="dev-email-badge" data-email="${tanvirMail}" title="Send email to ${tanvirMail}">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span class="dev-email-text">${tanvirMail}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Attach touch/click flip toggle behavior for mobile
  document.querySelectorAll('.dev-flip-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      card.classList.toggle('flipped');
    });
  });

  // Attach clipboard copy helper for mail links
  document.querySelectorAll('.dev-email-badge, .dev-front-email, .dev-btn-mail').forEach(el => {
    el.addEventListener('click', () => {
      const email = el.getAttribute('data-email') || el.getAttribute('href').replace('mailto:', '');
      if (email && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(() => {});
      }
    });
  });
}

// Modal for Manual Land Record & File Intake
function openManualIntakeModal() {
  modalContainer.style.display = 'flex';
  modalContainer.className = 'modal-overlay';
  const lang = getLanguage();

  modalContainer.innerHTML = `
    <div class="modal-content" style="padding: 28px; max-width: 680px;">
      <div style="display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 1px solid var(--border-subtle); padding-bottom: 16px; margin-bottom: 20px;">
        <div>
          <span class="badge badge-gold" style="font-size: 10px; margin-bottom: 6px;">${lang === 'bn' ? 'ম্যানুয়াল রেকর্ড ও দলিল ভুক্তি' : 'MANUAL RECORD & FILE INTAKE'}</span>
          <h2 style="font-size: 20px; font-weight: 800; color: var(--text-primary); margin-top: 4px;">
            ${lang === 'bn' ? 'জমির নতুন রেকর্ড ও দলিল ফাইল ইনপুট' : 'Input Land Record & Deed File'}
          </h2>
          <div style="font-size: 12px; color: var(--zinc-400);">
            ${lang === 'bn' ? 'ম্যানুয়াল তথ্যাদি ও দলিল সংযোজন করুন; সিস্টেম স্বয়ংক্রিয়ভাবে ক্রিপ্টোগ্রাফিক হ্যাশ তৈরি ও অনিয়ম বিশ্লেষণ করবে।' : 'Enter land details and attach deed documents. Real-time deterministic risk assessment will run automatically.'}
          </div>
        </div>
        <button onclick="window.appCloseModal()" style="background:none;border:none;color:var(--zinc-400);cursor:pointer;display:flex;align-items:center;padding:4px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
      </div>

      <form id="manualIntakeForm" onsubmit="event.preventDefault(); window.appSubmitManualIntake();">
        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'দাগ নম্বর (Plot / Dag No.) *' : 'Plot / Dag No. *'}
            </label>
            <input type="text" id="intakePlotDag" required class="login-input font-mono" placeholder="e.g. 104" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'মৌজা (Mouza) *' : 'Mouza *'}
            </label>
            <input type="text" id="intakeMouza" required class="login-input" placeholder="e.g. Tejgaon, Gulshan, Savar" style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'জেলা (District)' : 'District'}
            </label>
            <input type="text" id="intakeDistrict" class="login-input" value="Dhaka" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'খতিয়ান নম্বর (Khatian Ref)' : 'Khatian Reference'}
            </label>
            <input type="text" id="intakeKhatian" class="login-input font-mono" placeholder="e.g. K-104 / RS-512" style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'দলিল নম্বর (Deed No.) *' : 'Deed No. *'}
            </label>
            <input type="text" id="intakeDeedNo" required class="login-input font-mono" placeholder="e.g. DEED-2026-9812" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'দলিলের তারিখ (Deed Date)' : 'Deed Date'}
            </label>
            <input type="date" id="intakeDeedDate" class="login-input font-mono" value="${new Date().toISOString().split('T')[0]}" style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'বিক্রেতার নাম / এলিয়াস (Seller) *' : 'Seller Alias / Name *'}
            </label>
            <input type="text" id="intakeSeller" required class="login-input" placeholder="e.g. Rafiqul Islam" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'গ্রহীতা / ক্রেতার নাম (Buyer) *' : 'Buyer / Transferee Alias *'}
            </label>
            <input type="text" id="intakeBuyer" required class="login-input" placeholder="e.g. Anisur Rahman" style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'জমির পরিমাণ (ডেসিমেল / শতাংশ) *' : 'Conveyed Area (Decimals) *'}
            </label>
            <input type="number" step="0.01" min="0.01" id="intakeArea" required class="login-input font-mono" placeholder="e.g. 10.50" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'এসি ল্যান্ড নামজারি স্ট্যাটাস' : 'AC Land Mutation Status'}
            </label>
            <select id="intakeMutationStatus" class="login-input" style="padding: 10px 12px; font-size: 13px;">
              <option value="MUTATION_APPROVED">${lang === 'bn' ? 'নামজারি অনুমোদিত (Approved)' : 'Approved (MUTATION_APPROVED)'}</option>
              <option value="MUTATION_PENDING">${lang === 'bn' ? 'নামজারি অপেক্ষমাণ (Pending)' : 'Pending (MUTATION_PENDING)'}</option>
              <option value="RECORD_MISSING">${lang === 'bn' ? 'রেকর্ড অনুপস্থিত (Record Missing)' : 'Record Missing (RECORD_MISSING)'}</option>
            </select>
          </div>
        </div>

        <!-- Document File Upload & Byte Validation -->
        <div style="background: var(--surface-0); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 14px; margin-bottom: 18px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
            <label style="font-size: 11px; font-weight: 700; color: var(--gold-primary); text-transform: uppercase;">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:12px;height:12px;vertical-align:middle;margin-right:3px;"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg> ${lang === 'bn' ? 'দলিল ফাইল আপলোড ও ক্রিপ্টো হ্যাশিং' : 'Deed File Attachment (PDF / DOC / DOCX)'}
            </label>
            <span style="font-size: 10px; color: var(--zinc-400);">${lang === 'bn' ? 'ম্যাজিক বাইট ও SHA-256 স্বয়ংক্রিয়ভাবে বের হবে' : 'Web Crypto SHA-256 fingerprinting'}</span>
          </div>
          <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <div>
              <label style="font-size: 10px; color: var(--zinc-400); margin-bottom: 4px; display: block;">
                ${lang === 'bn' ? 'দলিলের শ্রেণি' : 'Document Category'}
              </label>
              <select id="intakeDocCategory" class="login-input" style="padding: 8px 10px; font-size: 12px;">
                <option value="Registered Sale Deed">Registered Sale Deed (সাফ-কবলা দলিল)</option>
                <option value="Khatian Extract">Khatian Extract / Porcha (খতিয়ান পর্চা)</option>
                <option value="Mutation Order Sheet">AC Land Mutation Order (নামজারি আদেশ)</option>
                <option value="Non-Encumbrance Certificate">NEC Search Certificate (নির্দোষ সনদ)</option>
              </select>
            </div>
            <div>
              <label style="font-size: 10px; color: var(--zinc-400); margin-bottom: 4px; display: block;">
                ${lang === 'bn' ? 'ফাইল বাছাই করুন' : 'Select File'}
              </label>
              <input type="file" id="intakeFileInput" accept=".pdf,.doc,.docx" class="login-input" style="padding: 6px 10px; font-size: 11px;">
            </div>
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 12px; border-top: 1px solid var(--border-subtle); padding-top: 16px;">
          <button type="button" class="btn-secondary" onclick="window.appCloseModal()"><span class="btn-label">${t('close')}</span></button>
          <button type="submit" id="btnSubmitManualIntake" class="btn-gold">
            ${lang === 'bn' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> <span class="btn-label">রেকর্ড সংরক্ষণ ও ফ্রড টেস্ট রান</span>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> <span class="btn-label">Register Record &amp; Run Analysis</span>'}
          </button>
        </div>
      </form>
    </div>
  `;
}

window.appOpenManualIntake = openManualIntakeModal;

window.appSubmitManualIntake = async function() {
  const dag = document.getElementById('intakePlotDag')?.value?.trim();
  const mouza = document.getElementById('intakeMouza')?.value?.trim();
  const district = document.getElementById('intakeDistrict')?.value?.trim() || 'Dhaka';
  const khatian = document.getElementById('intakeKhatian')?.value?.trim() || `K-${dag}`;
  const deedNo = document.getElementById('intakeDeedNo')?.value?.trim();
  const deedDate = document.getElementById('intakeDeedDate')?.value || new Date().toISOString().split('T')[0];
  const seller = document.getElementById('intakeSeller')?.value?.trim();
  const buyer = document.getElementById('intakeBuyer')?.value?.trim();
  const area = parseFloat(document.getElementById('intakeArea')?.value) || 10.0;
  const mutationStatus = document.getElementById('intakeMutationStatus')?.value || 'MUTATION_APPROVED';
  const docCategory = document.getElementById('intakeDocCategory')?.value || 'Registered Sale Deed';
  const fileInput = document.getElementById('intakeFileInput');

  if (!dag || !mouza || !deedNo || !seller || !buyer) {
    alert(getLanguage() === 'bn' ? 'অনুগ্রহ করে আবশ্যকীয় ঘরগুলো পূরণ করুন।' : 'Please fill all required fields.');
    return;
  }

  let docFile = null;
  if (fileInput && fileInput.files && fileInput.files[0]) {
    const file = fileInput.files[0];
    const validation = await validateUploadedDocument(file, docCategory);
    if (!validation.isValid) {
      alert((getLanguage() === 'bn' ? 'ফাইল প্রত্যাখ্যাত: ' : 'File Rejected: ') + validation.error);
      return;
    }
    docFile = {
      ...validation.document,
      timestamp: new Date().toISOString()
    };
  }

  repo.registerManualRecord({
    plotDagNo: dag,
    mouza: mouza,
    district: district,
    khatianNo: khatian,
    deedNo: deedNo,
    deedDate: deedDate,
    seller: seller,
    buyer: buyer,
    area: area,
    mutationStatus: mutationStatus,
    docFile: docFile,
    docCategory: docCategory
  });

  window.appCloseModal();
  switchTab('parcels');
  alert(getLanguage() === 'bn' 
    ? `দাগ নং ${dag} (${mouza}) এর জন্য দলিল ${deedNo} সফলভাবে যুক্ত হয়েছে এবং বিশ্লেষণ সম্পন্ন হয়েছে!` 
    : `Deed ${deedNo} for Dag ${dag} (${mouza}) recorded successfully! Deterministic fraud analysis executed.`
  );
};

// ==========================================
// PDF AUTO-INTAKE — detect every field in a land-file PDF and add it to the system
// ==========================================
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Render the "Registry Variance Analysis" panel for a parcel with tamperDiff data.
 * Shows field-level before/after comparison between baseline and presented copies.
 */
function renderTamperDiffPanel(parcel) {
  if (!parcel || !parcel.tamperDiff) return '';
  const diff = parcel.tamperDiff;
  const hasDiffs = diff.changes && diff.changes.length > 0;
  const isBn = getLanguage() === 'bn';
  const headerText = hasDiffs
    ? (isBn ? `${diff.changes.length}টি ক্ষেত্রে রেজিস্ট্রি কপি থেকে ভিন্নতা রয়েছে` : `${diff.changes.length} field(s) differ from the registry copy`)
    : (isBn ? 'রেজিস্ট্রি কপি থেকে কোনো ভিন্নতা নেই' : 'No differences from the registry copy');
  const headerColor = hasDiffs ? 'var(--red-accent)' : 'var(--emerald-accent)';
  const borderColor = hasDiffs ? 'rgba(185, 28, 28, 0.35)' : 'rgba(16, 185, 129, 0.3)';
  const bgColor = hasDiffs ? 'rgba(239, 68, 68, 0.06)' : 'rgba(16, 185, 129, 0.06)';
  const panelTitle = isBn ? 'রেজিস্ট্রি ভ্যারিয়েন্স বিশ্লেষণ' : 'Registry Variance Analysis';
  const noteText = isBn
    ? 'ফিঙ্গারপ্রিন্ট অমিল বলে কপিগুলো ভিন্ন; এই প্যানেল দেখায় কোথায় ভিন্নতা।'
    : 'A fingerprint mismatch says the copies differ; this panel shows how.';

  let tableRows = '';
  if (hasDiffs) {
    const fieldLabel = isBn ? 'ক্ষেত্র' : 'Field';
    const regLabel = isBn ? 'রেজিস্ট্রি কপি' : 'Registry Copy';
    const presLabel = isBn ? 'প্রদত্ত কপি' : 'Presented Copy';
    tableRows = `
      <div class="table-responsive" style="overflow-x: auto; width: 100%;">
        <table style="width:100%;min-width:380px;border-collapse:collapse;font-size:12px;margin-top:8px;">
          <thead><tr style="border-bottom:1px solid var(--border-subtle);">
            <th style="text-align:left;padding:6px 8px;color:var(--zinc-400);font-weight:700;">${fieldLabel}</th>
            <th style="text-align:left;padding:6px 8px;color:var(--zinc-400);font-weight:700;">${regLabel}</th>
            <th style="text-align:left;padding:6px 8px;color:var(--zinc-400);font-weight:700;">${presLabel}</th>
          </tr></thead>
          <tbody>${diff.changes.map(c => `
            <tr style="border-bottom:1px solid var(--border-subtle);">
              <td style="padding:6px 8px;color: var(--text-primary);font-weight:600;">${escHtml(c.label)}</td>
              <td style="padding:6px 8px;color:var(--zinc-300);" class="font-mono">${escHtml(c.before || '—')}</td>
              <td style="padding:6px 8px;color:var(--red-accent);font-weight:700;background:rgba(239,68,68,0.08);" class="font-mono">${escHtml(c.after || '—')}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  return `
    <div style="background:${bgColor};border:1px solid ${borderColor};border-radius:10px;padding:16px;margin-top:14px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
        <span style="font-size:15px;display:flex;align-items:center;">${hasDiffs ? '<svg viewBox="0 0 24 24" fill="none" stroke="var(--red-accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'}</span>
        <span style="font-size:13px;font-weight:800;color: var(--text-primary);">${panelTitle}</span>
        <span class="badge ${hasDiffs ? 'badge-high' : 'badge-low'}" style="font-size:10px;">${headerText}</span>
      </div>
      <div style="font-size:11px;color:var(--zinc-400);margin-bottom:6px;">
        ${isBn ? 'বেসলাইন' : 'Baseline'}: <span class="font-mono" style="color:var(--zinc-300);">${escHtml(diff.baselineFile)}</span>
        &nbsp;→&nbsp;${isBn ? 'তুলনাকৃত' : 'Compared'}: <span class="font-mono" style="color:var(--zinc-300);">${escHtml(diff.suspectFile)}</span>
      </div>
      ${tableRows}
      <div style="font-size:11px;color:var(--zinc-500);margin-top:8px;font-style:italic;display:flex;align-items:center;gap:4px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><line x1="9" y1="18" x2="15" y2="18"/><line x1="10" y1="22" x2="14" y2="22"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg> ${noteText}</div>
    </div>`;
}

/** Validate → parse → import one PDF. Returns { ok, file, parsed, alert, error }. Call repo.recalculateAllAlerts() afterwards when batching. */
async function autoImportPdf(file, validatedDoc = null, { recalc = true } = {}) {
  let doc = validatedDoc;
  if (!doc) {
    const v = await validateUploadedDocument(file, 'Complete Land File (auto-detected)');
    if (!v.isValid) return { ok: false, file, error: v.error };
    doc = v.document;
  }
  if (doc.extension !== '.pdf') {
    return { ok: false, file, error: 'Auto-detection works on PDF files only. Use "Input Land Record" for Word documents.' };
  }
  const parsed = await parseLandFilePdf(file);
  if (!parsed.ok) return { ok: false, file, error: parsed.error || 'Could not detect land-file fields.', parsed };

  const docMeta = { ...doc, uploadedByRole: currentUser ? currentUser.role : repo.getSettings().currentReviewerRole };
  repo.importParsedLandFile(parsed, docMeta, { recalc });
  const alert = recalc ? repo.getAlerts().find(x => x.syntheticParcelKey === parsed.parcelKey) : null;
  return { ok: true, file, parsed, alert };
}

function riskOf(parcelKey) {
  const a = repo.getAlerts().find(x => x.syntheticParcelKey === parcelKey);
  return a ? { score: a.score, severity: a.severity, rules: a.rulesTriggered.map(r => r.ruleId) } : { score: 0, severity: 'LOW', rules: [] };
}

function renderImportResultCard(r, compact = false) {
  const fname = escHtml(r.file?.name || '');
  if (!r.ok) {
    return `
      <div class="doc-upload-error-banner" style="margin-bottom: 10px;">
        <div style="display:flex;align-items:center;gap:8px;font-weight:700;margin-bottom:4px;"><span><svg viewBox="0 0 24 24" fill="none" stroke="var(--red-accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></span><span>${fname}</span></div>
        <div>${escHtml(r.error)}</div>
      </div>`;
  }
  const p = r.parsed, d = p.deed;
  const risk = riskOf(p.parcelKey);
  const badge = risk.severity === 'HIGH' ? 'badge-high' : risk.severity === 'MEDIUM' ? 'badge-medium' : 'badge-low';
  const ts = p.testSheet && typeof p.testSheet.score === 'number' ? p.testSheet : null;
  const tsOk = ts && ts.score === risk.score;
  const fields = [
    ['Parcel Key', p.parcelKey], ['Deed No.', d.no], ['Date', d.date], ['Seller', d.seller], ['Buyer', d.buyer],
    ['Mouza', d.mouza], ['Plot / Khatian', `${d.plot} / ${p.khatian}`], ['Area (scanned copy)', `${d.area} dec`],
    ['Registry volume area', d.volumeArea != null ? `${d.volumeArea} dec` : '—'],
    ['Mutation', p.mutation && p.mutation.status ? `${p.mutation.status} · ${p.mutation.area ?? '—'} dec · buyer ${p.mutation.buyer || '—'}` : 'RECORD_MISSING'],
    ['Survey rows', (p.porcha.rows || []).map(x => `${x.type} ${x.area}`).join(' · ') || '—'],
    ['Other deeds (NEC)', (p.nec.otherDeeds || []).length ? p.nec.otherDeeds.map(x => `${x.deedNo} → ${x.buyer}`).join(', ') : 'none'],
    ['Chain of title', `${(p.chain || []).length} transfer(s)`],
    ['Hash check', d.scannedSha && d.registrySha ? (d.scannedSha === d.registrySha ? 'Match' : 'MISMATCH') : 'not stated'],
  ];
  return `
    <div class="doc-upload-success-banner" style="margin-bottom: 12px; text-align:left;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
        <div style="display:flex;align-items:center;gap:8px;font-weight:700;"><span><svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></span><span>${fname} — detected &amp; added to the system</span></div>
        <span class="badge ${badge}" style="font-size:11px;">${risk.severity} · ${risk.score}/100</span>
      </div>
      ${risk.rules.length ? `<div style="font-size:11px;margin-bottom:6px;color:var(--zinc-300);">Rules triggered: <strong>${risk.rules.map(escHtml).join(', ')}</strong></div>` : `<div style="font-size:11px;margin-bottom:6px;color:var(--emerald-accent);">No rules triggered.</div>`}
      ${ts ? `<div style="font-size:11px;margin-bottom:6px;color:${tsOk ? 'var(--emerald-accent)' : 'var(--gold-primary)'};">Test sheet in PDF expects ${ts.score}/100 ${ts.severity || ''} — ${tsOk ? 'matches ✓' : 'DIFFERS from computed result'}</div>` : ''}
      ${compact ? '' : `
      <div class="pdf-parsed-fields-grid" style="display:grid;grid-template-columns:150px 1fr;gap:3px 12px;font-size:11px;margin-top:8px;">
        ${fields.map(([k, v]) => `<div style="color:var(--zinc-400);">${escHtml(k)}</div><div class="font-mono" style="color: var(--text-primary);word-break:break-all;">${escHtml(v)}</div>`).join('')}
      </div>`}
      ${p.warnings && p.warnings.length ? `<div style="font-size:11px;margin-top:8px;color:var(--gold-primary);display:flex;align-items:center;gap:4px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:13px;height:13px;vertical-align:middle;margin-right:3px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> <span>${p.warnings.map(escHtml).join(' ')}</span></div>` : ''}
      ${(() => { const _p = repo.getParcels().find(x => x.syntheticParcelKey === p.parcelKey); return _p ? renderTamperDiffPanel(_p) : ''; })()}
      ${compact ? `<div style="font-size:11px;margin-top:6px;color:var(--zinc-300);">${fields.slice(0, 5).map(([k, v]) => `<strong>${escHtml(k)}:</strong> ${escHtml(v)}`).join(' &nbsp;•&nbsp; ')}</div>
      <div style="margin-top:8px;"><button type="button" class="btn-secondary" style="padding:4px 10px;font-size:11px;" onclick="window.appGoTab('parcels')"><span class="btn-label">View in Parcel Explorer →</span></button></div>` : ''}
    </div>`;
}

window.appGoTab = function (tab) {
  if (tab === 'cases') currentCaseFilter = 'ALL';
  window.appCloseModal();
  switchTab(tab);
};

async function runPdfImport(fileList) {
  const out = document.getElementById('pdfImportResults');
  const drop = document.getElementById('pdfDropZone');
  const files = Array.from(fileList || []);
  if (!files.length || !out) return;

  out.innerHTML = `<div style="padding:10px;font-size:12px;color:var(--gold-primary);display:flex;align-items:center;gap:8px;"><span class="status-pulse-dot pulse-gold"></span><span>Reading ${files.length} file(s), detecting fields and running the rule engine…</span></div>`;
  if (drop) drop.style.opacity = '0.6';

  const results = [];
  for (const f of files) {
    try { results.push(await autoImportPdf(f, null, { recalc: false })); }
    catch (e) { results.push({ ok: false, file: f, error: 'Unexpected error: ' + (e && e.message ? e.message : e) }); }
  }
  repo.recalculateAllAlerts(); // once, after the whole batch
  updateBadge();
  if (currentTab === 'overview') {
    refreshOverviewDashboard();
  }

  const okCount = results.filter(r => r.ok).length;
  out.innerHTML = `
    <div style="font-size:12px;font-weight:700;color: var(--text-primary);margin:6px 0 10px;">
      ${okCount} of ${results.length} file(s) imported
    </div>
    ${results.map(r => renderImportResultCard(r)).join('')}
    ${okCount ? `<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:6px;">
      <button type="button" class="btn-secondary" onclick="window.appGoTab('cases')"><span class="btn-label">Open Case Management</span></button>
      <button type="button" class="btn-gold" onclick="window.appGoTab('parcels')"><span class="btn-label">View Parcels →</span></button>
    </div>` : ''}`;
  if (drop) drop.style.opacity = '1';
  const input = document.getElementById('pdfImportInput');
  if (input) input.value = '';
}

function openPdfImportModal() {
  modalContainer.style.display = 'flex';
  modalContainer.className = 'modal-overlay';
  modalContainer.innerHTML = `
    <div class="modal-content" style="padding: 28px; max-width: 760px;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;border-bottom:1px solid var(--border-subtle);padding-bottom:16px;margin-bottom:18px;">
        <div>
          <span class="badge badge-gold" style="font-size:10px;margin-bottom:6px;">AUTO-INTAKE</span>
          <h2 style="font-size:20px;font-weight:800;color: var(--text-primary);margin-top:4px;">Import Land File PDF(s)</h2>
          <div style="font-size:12px;color:var(--zinc-400);">Drop one or more land-file PDFs. The system reads the deed, porcha, mutation sheet, NEC search and chain of title, loads everything and runs the fraud rules automatically.</div>
        </div>
        <button onclick="window.appCloseModal()" style="background:none;border:none;color:var(--zinc-400);font-size:20px;cursor:pointer;display:flex;align-items:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <label id="pdfDropZone" for="pdfImportInput" style="display:block;border:2px dashed var(--border-subtle);border-radius:12px;padding:34px 16px;text-align:center;cursor:pointer;transition:all .15s;">
        <div style="display:flex;justify-content:center;margin-bottom:6px;">
          <!-- Dazzle Line: Upload Cloud -->
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:40px;height:40px;opacity:0.6;">
            <polyline points="16 16 12 12 8 16"/>
            <line x1="12" y1="12" x2="12" y2="21"/>
            <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>
          </svg>
        </div>
        <div style="font-weight:700;color: var(--text-primary);margin-top:6px;">Drag &amp; drop PDF files here, or click to browse</div>
        <div style="font-size:11px;color:var(--zinc-400);margin-top:4px;">Multiple files allowed · PDF with a text layer · max 15 MB each · processed locally in your browser</div>
        <input type="file" id="pdfImportInput" accept=".pdf,application/pdf" multiple style="display:none;">
      </label>
      <div id="pdfImportResults" style="margin-top:16px;"></div>
    </div>`;

  const zone = document.getElementById('pdfDropZone');
  const input = document.getElementById('pdfImportInput');
  input.addEventListener('change', () => runPdfImport(input.files));
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.style.borderColor = 'var(--gold-primary)'; zone.style.background = 'rgba(212,175,55,0.06)'; }));
  ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.style.borderColor = ''; zone.style.background = ''; }));
  zone.addEventListener('drop', e => runPdfImport(e.dataTransfer.files));
}
window.appOpenPdfImport = openPdfImportModal;

// Manual-intake form: picking a PDF pre-fills every field it can detect
modalContainer.addEventListener('change', async (e) => {
  if (!e.target || e.target.id !== 'intakeFileInput') return;
  const file = e.target.files && e.target.files[0];
  if (!file || !/\.pdf$/i.test(file.name)) return;
  const parsed = await parseLandFilePdf(file);
  if (!parsed.ok) return;
  const d = parsed.deed;
  const set = (id, v) => { const el = document.getElementById(id); if (el && v !== null && v !== undefined && v !== '') el.value = v; };
  set('intakePlotDag', d.plot); set('intakeMouza', d.mouza); set('intakeDistrict', d.district);
  set('intakeKhatian', parsed.khatian); set('intakeDeedNo', d.no); set('intakeDeedDate', d.date);
  set('intakeSeller', d.seller); set('intakeBuyer', d.buyer); set('intakeArea', d.area);
  if (parsed.mutation && parsed.mutation.status) {
    const sel = document.getElementById('intakeMutationStatus');
    if (sel && Array.from(sel.options).some(o => o.value === parsed.mutation.status)) sel.value = parsed.mutation.status;
  }
  const cat = document.getElementById('intakeDocCategory');
  if (cat) cat.value = 'Registered Sale Deed';
});

// Sidebar Collapse / Expand Toggle
function toggleSidebar(forceState) {
  isSidebarCollapsed = typeof forceState === 'boolean' ? forceState : !isSidebarCollapsed;
  
  if (appSidebar) {
    if (isSidebarCollapsed) {
      appSidebar.classList.add('collapsed');
    } else {
      appSidebar.classList.remove('collapsed');
    }
  }

  if (appTopbar) {
    if (isSidebarCollapsed) {
      appTopbar.classList.add('sidebar-collapsed');
    } else {
      appTopbar.classList.remove('sidebar-collapsed');
    }
  }

  if (appMain) {
    if (isSidebarCollapsed) {
      appMain.classList.add('sidebar-collapsed');
    } else {
      appMain.classList.remove('sidebar-collapsed');
    }
  }

  if (collapseToggleIcon) {
    // Dazzle Line: chevron-right when collapsed, chevron-left when expanded
    collapseToggleIcon.innerHTML = isSidebarCollapsed
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><polyline points="9 18 15 12 9 6"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><polyline points="15 18 9 12 15 6"/></svg>`;
  }
  if (collapseToggleLabel) collapseToggleLabel.textContent = isSidebarCollapsed ? 'Maximize' : 'Minimize Sidebar';

  try {
    localStorage.setItem('landsentry_sidebar_collapsed', isSidebarCollapsed ? '1' : '0');
  } catch (e) {}
}

// Light / Dark Mode Toggle — with Cadra-style smooth coordinated transition
function toggleTheme() {
  currentTheme = 'dark';
  document.body.setAttribute('data-theme', 'dark');
}

// ==========================================
// CINEMATIC OPENING INTRO SPLASH & LOGO TRANSITION
// ==========================================
function showSplashAnimation() {
  if (!introSplash) {
    if (currentUser) showAppUI();
    else showLoginUI();
    return;
  }
  introSplash.style.display = 'flex';
  introSplash.classList.remove('fade-out');

  // Automatically fade out after 2.4s and smoothly reveal main app or login
  setTimeout(() => {
    dismissSplashAnimation();
  }, 2400);
}

function dismissSplashAnimation() {
  if (!introSplash) return;
  introSplash.classList.add('fade-out');
  setTimeout(() => {
    introSplash.style.display = 'none';
    if (currentUser) {
      showAppUI();
    } else {
      showLoginUI();
    }
  }, 750);
}

// ==========================================
// AUTHENTICATION & SESSION UI CONTROLLERS
// ==========================================
function showAppUI() {
  const loginScreen = document.getElementById('loginScreen');
  if (loginScreen) {
    loginScreen.classList.add('hidden');
    loginScreen.style.display = 'none';
  }
  if (appSidebar) appSidebar.style.display = 'flex';
  if (appTopbar) appTopbar.style.display = 'flex';
  if (appMain) appMain.style.display = 'block';
  const appFooter = document.getElementById('appFooter');
  if (appFooter) appFooter.style.display = 'flex';

  updateUserDisplay();
  renderView();
}

function showLoginUI() {
  if (appSidebar) appSidebar.style.display = 'none';
  if (appTopbar) appTopbar.style.display = 'none';
  if (appMain) appMain.style.display = 'none';
  const appFooter = document.getElementById('appFooter');
  if (appFooter) appFooter.style.display = 'none';

  // Close any open modals
  window.appCloseModal();

  // Reset navigation tab
  currentTab = 'overview';

  // Clear session state
  currentUser = null;
  try {
    sessionStorage.removeItem('landsentry_user');
  } catch (e) {}

  const loginScreen = document.getElementById('loginScreen');
  if (loginScreen) {
    loginScreen.classList.remove('hidden');
    loginScreen.style.display = 'flex';
  }

  // Reset all login form fields to clean initial state
  const loginForm = document.getElementById('loginForm');
  if (loginForm && typeof loginForm.reset === 'function') {
    loginForm.reset();
  }

  const roleSelect = document.getElementById('loginRole');
  if (roleSelect) {
    if ('selectedIndex' in roleSelect) roleSelect.selectedIndex = 0;
    roleSelect.value = 'Sub-Registrar';
  }

  const roleSelectedText = document.getElementById('loginRoleSelectedText');
  if (roleSelectedText) {
    roleSelectedText.textContent = 'Sub-Registrar';
  }

  const dropletOptions = document.querySelectorAll('.login-droplet-option');
  dropletOptions.forEach(opt => {
    const isSr = opt.getAttribute('data-value') === 'Sub-Registrar';
    opt.classList.toggle('active', isSr);
    opt.setAttribute('aria-selected', isSr ? 'true' : 'false');
  });

  const dropletMenu = document.getElementById('loginRoleMenu');
  if (dropletMenu) dropletMenu.classList.remove('open');
  const dropletTrigger = document.getElementById('loginRoleTrigger');
  if (dropletTrigger) dropletTrigger.setAttribute('aria-expanded', 'false');
  const dropletDropdown = document.getElementById('loginRoleDropdown');
  if (dropletDropdown) dropletDropdown.classList.remove('menu-open');

  const usernameInput = document.getElementById('loginUsername');
  if (usernameInput) {
    usernameInput.value = '';
    usernameInput.defaultValue = '';
  }

  const passwordInput = document.getElementById('loginPassword');
  if (passwordInput) {
    passwordInput.value = '';
    passwordInput.defaultValue = '';
    passwordInput.type = 'password';
    passwordInput.setAttribute('type', 'password');
  }

  const eyeHidden = document.getElementById('eyeIconHidden');
  if (eyeHidden) eyeHidden.style.display = 'block';

  const eyeVisible = document.getElementById('eyeIconVisible');
  if (eyeVisible) eyeVisible.style.display = 'none';

  const errDiv = document.getElementById('loginError');
  if (errDiv) {
    errDiv.style.display = 'none';
    errDiv.textContent = '';
  }

  // Clear role displays
  const roleDisplayLabel = document.getElementById('roleDisplayLabel');
  if (roleDisplayLabel) roleDisplayLabel.textContent = '';
  const roleAvatarCircle = document.getElementById('roleAvatarCircle');
  if (roleAvatarCircle) roleAvatarCircle.textContent = 'LS';
  const sidebarLoggedInAs = document.getElementById('sidebarLoggedInAs');
  if (sidebarLoggedInAs) sidebarLoggedInAs.innerHTML = '';
}

function updateUserDisplay() {
  if (!currentUser) return;
  const roleDisplayLabel = document.getElementById('roleDisplayLabel');
  if (roleDisplayLabel) {
    roleDisplayLabel.textContent = getLanguage() === 'bn' ? (currentUser.displayNameBn || currentUser.role) : currentUser.role;
  }
  const roleAvatarCircle = document.getElementById('roleAvatarCircle');
  if (roleAvatarCircle) {
    const initials = currentUser.role === 'Sub-Registrar' ? 'SR' : currentUser.role === 'AC Land Officer' ? 'ACL' : 'LA';
    roleAvatarCircle.textContent = initials;
  }
}

function executeLogin() {
  const roleSelect = document.getElementById('loginRole');
  const userIn = document.getElementById('loginUsername');
  const passIn = document.getElementById('loginPassword');
  const errDiv = document.getElementById('loginError');

  const role = roleSelect ? roleSelect.value : '';
  const username = userIn ? userIn.value.trim() : '';
  const password = passIn ? passIn.value : '';

  const auth = authenticate(role, username, password);
  if (!auth.success) {
    if (errDiv) {
      errDiv.textContent = auth.message || 'Authentication failed. Please check credentials.';
      errDiv.style.display = 'block';
    }
    return;
  }

  // Auth successful
  currentUser = auth.user;
  try {
    sessionStorage.setItem('landsentry_user', JSON.stringify(currentUser));
  } catch (e) {}

  if (errDiv) errDiv.style.display = 'none';

  // Update repository settings with current role
  repo.updateSettings({ currentReviewerRole: currentUser.role });

  showAppUI();
}

// Global window dispatcher
window.appSwitchTab = function(tabId) {
  if (tabId === 'cases') {
    currentCaseFilter = 'ALL';
  }
  switchTab(tabId);
};
window.appToggleTheme = toggleTheme;
window.appToggleSidebar = toggleSidebar;
window.appReplaySplash = showSplashAnimation;

// Water droplet login role dropdown initialization
function initLoginDropletDropdown() {
  const dropdown = document.getElementById('loginRoleDropdown');
  const trigger = document.getElementById('loginRoleTrigger');
  const menu = document.getElementById('loginRoleMenu');
  const nativeSelect = document.getElementById('loginRole');
  const selectedText = document.getElementById('loginRoleSelectedText');
  if (!dropdown || !trigger || !menu || !nativeSelect) return;

  function toggleMenu(forceOpen) {
    const isOpen = forceOpen !== undefined ? forceOpen : !menu.classList.contains('open');
    if (isOpen) {
      menu.classList.add('open');
      dropdown.classList.add('menu-open');
      trigger.setAttribute('aria-expanded', 'true');
    } else {
      menu.classList.remove('open');
      dropdown.classList.remove('menu-open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  }

  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleMenu();
  });

  menu.querySelectorAll('.login-droplet-option').forEach(option => {
    option.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = option.getAttribute('data-value');

      // Spawn organic water droplet ripple at click coordinates
      const rect = option.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'water-droplet-ripple';
      const size = Math.max(rect.width, rect.height) * 2.2;
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
      option.appendChild(ripple);
      setTimeout(() => { if (ripple.parentNode) ripple.remove(); }, 600);

      // Trigger selection bounce on trigger
      trigger.classList.add('droplet-selected-pulse');
      setTimeout(() => trigger.classList.remove('droplet-selected-pulse'), 500);

      // Update state
      nativeSelect.value = val;
      nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      if (selectedText) selectedText.textContent = val;

      menu.querySelectorAll('.login-droplet-option').forEach(opt => {
        const isCurrent = opt === option;
        opt.classList.toggle('active', isCurrent);
        opt.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });

      // Smooth droplet retraction
      setTimeout(() => {
        toggleMenu(false);
      }, 160);
    });
  });

  // Close on outside click
  document.addEventListener('click', (e) => {
    if (!dropdown.contains(e.target)) {
      toggleMenu(false);
    }
  });

  // Keyboard accessibility
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      toggleMenu(true);
      const firstOpt = menu.querySelector('.login-droplet-option');
      if (firstOpt) firstOpt.focus();
    } else if (e.key === 'Escape') {
      toggleMenu(false);
    }
  });

  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      toggleMenu(false);
      trigger.focus();
    }
  });
}

// Event Listeners initialization
function initEvents() {
  initLoginDropletDropdown();

  // Admin Login Role Select Event
  const loginRoleSelect = document.getElementById('loginRole');
  if (loginRoleSelect) {
    loginRoleSelect.addEventListener('change', () => {
      const errDiv = document.getElementById('loginError');
      if (errDiv) {
        errDiv.style.display = 'none';
        errDiv.textContent = '';
      }
    });
  }

  const loginTogglePassword = document.getElementById('loginTogglePassword');
  const loginPasswordInput = document.getElementById('loginPassword');
  const eyeHidden = document.getElementById('eyeIconHidden');
  const eyeVisible = document.getElementById('eyeIconVisible');

  if (loginTogglePassword && loginPasswordInput) {
    loginTogglePassword.addEventListener('click', () => {
      const isPass = loginPasswordInput.type === 'password';
      loginPasswordInput.type = isPass ? 'text' : 'password';
      if (eyeHidden) eyeHidden.style.display = isPass ? 'none' : 'block';
      if (eyeVisible) eyeVisible.style.display = isPass ? 'block' : 'none';
    });
  }

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      executeLogin();
    });
  }

  const loginSubmitBtn = document.getElementById('loginSubmitBtn');
  if (loginSubmitBtn) {
    loginSubmitBtn.addEventListener('click', executeLogin);
  }

  if (loginPasswordInput) {
    loginPasswordInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') executeLogin();
    });
  }

  const loginUsernameInput = document.getElementById('loginUsername');
  if (loginUsernameInput) {
    loginUsernameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') executeLogin();
    });
  }

  const btnLogout = document.getElementById('btnLogout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      currentUser = null;
      try {
        sessionStorage.removeItem('landsentry_user');
      } catch (e) {}
      showLoginUI();
    });
  }

  // Sidebar navigation click
  if (sidebarNav) {
    sidebarNav.addEventListener('click', (e) => {
      const btn = e.target.closest('.sidebar-btn');
      if (btn) {
        const tab = btn.getAttribute('data-tab');
        if (tab) switchTab(tab);
      }
    });
  }

  // Sidebar minimize / maximize toggle button
  if (btnSidebarCollapse) {
    btnSidebarCollapse.addEventListener('click', () => toggleSidebar());
  }

  // Logo click returns to overview
  const sidebarLogo = document.getElementById('sidebarLogo');
  if (sidebarLogo) {
    sidebarLogo.addEventListener('click', () => switchTab('overview'));
  }

  // Splash screen button
  if (btnSkipIntro) {
    btnSkipIntro.addEventListener('click', dismissSplashAnimation);
  }

  // Mobile drawer toggle & overlay
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const sidebarMobileCloseBtn = document.getElementById('sidebarMobileCloseBtn');

  function openMobileNav() {
    if (appSidebar) appSidebar.classList.add('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.add('active');
  }

  function closeMobileNav() {
    if (appSidebar) appSidebar.classList.remove('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.remove('active');
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      if (appSidebar && appSidebar.classList.contains('mobile-open')) {
        closeMobileNav();
      } else {
        openMobileNav();
      }
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeMobileNav);
  }

  if (sidebarMobileCloseBtn) {
    sidebarMobileCloseBtn.addEventListener('click', closeMobileNav);
  }

  // Global search input
  if (globalSearchInput) {
    globalSearchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      if (currentTab !== 'parcels' && currentTab !== 'cases') {
        switchTab('parcels');
      } else {
        renderView();
      }
    });

    const searchClearBtn = document.getElementById('searchClearBtn');
    if (searchClearBtn) {
      searchClearBtn.addEventListener('click', () => {
        globalSearchInput.value = '';
        searchQuery = '';
        if (currentTab === 'parcels' || currentTab === 'cases') {
          renderView();
        }
        globalSearchInput.focus();
      });
    }
  }

  // Run checks button
  if (btnRunChecks) {
    btnRunChecks.addEventListener('click', () => {
      repo.recalculateAllAlerts();
      renderView();
      alert(t('demoChecksExecuted'));
    });
  }

  // Manual Land Record Intake button
  const btnPdfImport = document.getElementById('btnOpenPdfImportModal');
  if (btnPdfImport) btnPdfImport.addEventListener('click', openPdfImportModal);

  const btnManualIntake = document.getElementById('btnOpenManualIntakeModal');
  if (btnManualIntake) {
    btnManualIntake.addEventListener('click', openManualIntakeModal);
  }

  // Bell button opens cases tab
  const bellBtn = document.getElementById('alertsBellBtn');
  if (bellBtn) {
    bellBtn.addEventListener('click', () => switchTab('cases'));
  }

  // Language Switcher
  if (btnLanguageToggle) {
    btnLanguageToggle.addEventListener('click', () => {
      const nextLang = getLanguage() === 'en' ? 'bn' : 'en';
      setLanguage(nextLang);
      updateLanguageUI();
    });
  }

  // Close modal when clicking overlay background
  modalContainer.addEventListener('click', (e) => {
    if (e.target === modalContainer) {
      window.appCloseModal();
    }
  });

  // Enforce permanent dark theme
  try {
    localStorage.removeItem('landsentry_theme');
    document.body.setAttribute('data-theme', 'dark');

    const savedSidebar = localStorage.getItem('landsentry_sidebar_collapsed');
    if (savedSidebar === '1') {
      toggleSidebar(true);
    }
  } catch (e) {}
}

export function updateLanguageUI() {
  const lang = getLanguage();
  if (currentLangLabel) {
    currentLangLabel.textContent = lang === 'en' ? 'বাংলা' : 'English';
  }

  // Topbar and Header
  const headerTrackLabel = document.getElementById('headerTrackLabel');
  if (headerTrackLabel) headerTrackLabel.textContent = t('trackLabel');
  const btnRunChecks = document.getElementById('btnRunChecks');
  if (btnRunChecks) {
    btnRunChecks.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;vertical-align:middle;margin-right:4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> <span>${t('runRecheck')}</span>`;
  }
  const btnManualIntakeLabel = document.getElementById('btnOpenManualIntakeModal');
  if (btnManualIntakeLabel) {
    btnManualIntakeLabel.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg> <span>${lang === 'bn' ? 'জমির রেকর্ড ইনপুট' : 'Input Land Record'}</span>`;
  }
  const btnClearHistoryHeader = document.getElementById('btnClearHistoryBtnHeader');
  if (btnClearHistoryHeader) {
    btnClearHistoryHeader.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;vertical-align:middle;margin-right:4px;"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.95"/><polyline points="12 7 12 12 16 14"/></svg> <span>${lang === 'bn' ? 'ইতিহাস মুছুন' : 'Clear History'}</span>`;
  }
  const globalSearchInput = document.getElementById('globalSearchInput');
  if (globalSearchInput) globalSearchInput.placeholder = t('searchPlaceholder');

  // Intro splash motto
  const introMottoEl = document.querySelector('.intro-motto');
  if (introMottoEl) introMottoEl.textContent = t('introMotto');
  if (btnSkipIntro) btnSkipIntro.textContent = t('enterDashboard');

  // Sidebar navigation labels
  const navMap = {
    overview: 'navDashboard',
    parcels: 'navParcels',
    integrity: 'navIntegrity',
    'double-selling': 'navDoubleSelling',
    'rapid-transfers': 'navRapidTransfers',
    reconciliation: 'navReconciliation',
    cases: 'navCases',
    methodology: 'navMethodology',
    about: 'navAbout'
  };

  if (sidebarNav) {
    const buttons = sidebarNav.querySelectorAll('.sidebar-btn');
    buttons.forEach(btn => {
      const tab = btn.getAttribute('data-tab');
      const labelSpan = btn.querySelector('.sidebar-btn-label');
      if (tab && labelSpan && navMap[tab]) {
        labelSpan.textContent = t(navMap[tab]);
      }
    });
  }

  // Sidebar footer controls
  if (collapseToggleLabel) {
    collapseToggleLabel.textContent = isSidebarCollapsed ? t('maximizeSidebar') : t('minimizeSidebar');
  }

  const btnClearHistorySidebar = document.getElementById('btnClearHistoryBtnSidebar');
  if (btnClearHistorySidebar) {
    const lbl = btnClearHistorySidebar.querySelector('.sidebar-control-label');
    if (lbl) lbl.textContent = lang === 'bn' ? 'ইতিহাস মুছুন' : 'Clear History';
  }
  const btnClearUploadedDocs = document.getElementById('btnClearUploadedDocs');
  if (btnClearUploadedDocs) {
    const lbl = btnClearUploadedDocs.querySelector('.sidebar-control-label');
    if (lbl) lbl.textContent = lang === 'bn' ? 'সব আপলোড মুছুন' : 'Clear Uploaded PDFs';
  }

  // Sidebar brand subtitle
  const sidebarBrandSub = document.getElementById('sidebarBrandSub');
  if (sidebarBrandSub) sidebarBrandSub.textContent = t('brandSub');

  // Topbar badge
  const topbarBadgeFull = document.getElementById('topbarBadgeFull');
  if (topbarBadgeFull) topbarBadgeFull.textContent = t('demoBadge');
  const topbarBadgeShort = document.getElementById('topbarBadgeShort');
  if (topbarBadgeShort) topbarBadgeShort.textContent = t('demoBadgeShort');

  // Fixed footer status bar
  const footerBrand = document.getElementById('footerBrand');
  if (footerBrand) footerBrand.textContent = t('footerBrand');

  // Document title and root lang
  document.documentElement.lang = lang;
  document.title = lang === 'bn' 
    ? 'LandSentry — ভূমি জালিয়াতি ও দ্বৈত-বিক্রয় শনাক্তকরণ ব্যবস্থা | ল্যান্ডটেক ২০২৬' 
    : 'LandSentry — Land Fraud & Double-Selling Detection System | LandTech 2026';

  // Tooltips / title attributes
  const btnLangToggleEl = document.getElementById('btnLanguageToggle');
  if (btnLangToggleEl) {
    btnLangToggleEl.title = lang === 'bn' ? 'Switch to English' : 'ভাষা পরিবর্তন করুন / Switch Language';
  }
  const alertsBellBtnEl = document.getElementById('alertsBellBtn');
  if (alertsBellBtnEl) alertsBellBtnEl.title = t('navCases');
  const mobileMenuBtnEl = document.getElementById('mobileMenuBtn');
  if (mobileMenuBtnEl) mobileMenuBtnEl.title = lang === 'bn' ? 'মেনু খুলুন' : 'Open Navigation Menu';
  const btnSidebarCollapseEl = document.getElementById('btnSidebarCollapse');
  if (btnSidebarCollapseEl) btnSidebarCollapseEl.title = lang === 'bn' ? 'সাইডবার ছোট বা বড় করুন' : 'Minimize or Maximize Sidebar';
  const sidebarMobileCloseBtnEl = document.getElementById('sidebarMobileCloseBtn');
  if (sidebarMobileCloseBtnEl) sidebarMobileCloseBtnEl.title = lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close Menu';

  updateUserDisplay();
  if (currentUser) {
    renderView();
  }
}

// Initial Boot
function boot() {
  try {
    if (!window.particlesInstance) {
      window.particlesInstance = new Particles('particlesCanvas', {
        particleCount: 85,
        speed: 0.35,
        moveParticlesOnHover: true,
        particleColors: ['#c8b48a', '#7f8c6a', '#f5f0e6']
      });
    }
  } catch (e) {
    console.warn('Particles initialization notice:', e);
  }
  initEvents();
  updateLanguageUI();
  wrapButtonTextNodes(document.body);
  setupButtonTextObserver();
  showSplashAnimation();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
