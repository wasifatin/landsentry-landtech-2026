import {validationMessage} from './fields.js';
import { validateUploadedDocument } from '../repository/fileValidator.js';
import { ui, repo, applyAction } from './context.js';
import { updateBadge, renderView } from './navigation.js';
import { refreshOverviewDashboard } from './overview.js';
import { autoImportPdf, renderImportResultCard } from './pdf.js';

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

export function renderUnitDocUploadSection(unitId) {
  return '';
}

export function attachUnitUploadHandler(unitId) {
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
            <div>${validationMessage(result.error)}</div>
          </div>
        `;
      }
      fileInput.value = '';
      return;
    }

    const doc = {
      ...result.document,
      unitId: unitId,
      uploadedByRole: ui.currentUser ? ui.currentUser.role : repo.getSettings().currentReviewerRole,
    };

    // PDF → try to auto-detect a full land file and load it into the system
    if (doc.extension === '.pdf') {
      const outcome = await autoImportPdf(file, result.document);
      if (outcome?.parsed?.extractor === 'OCR' && !outcome.ok) {
        if (feedbackDiv) feedbackDiv.textContent = outcome.error;
        fileInput.value = '';
        return;
      }
      if (outcome && outcome.ok) {
        if (feedbackDiv) feedbackDiv.innerHTML = renderImportResultCard(outcome, true);
        fileInput.value = '';
        updateBadge();
        if (ui.currentTab === 'overview') {
          refreshOverviewDashboard();
        }
        return; // import already archived the file; keep the summary visible
      }
    }

    await applyAction('addUploadedDoc', doc);

    if (feedbackDiv) {
      feedbackDiv.innerHTML = `
        <div class="doc-upload-success-banner">
          <div style="display: flex; align-items: center; gap: 8px; font-weight: 700; margin-bottom: 4px;">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></span>
            <span>File format checked · Authenticity unverified</span>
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
