import {validationMessage} from './fields.js';
import { getLanguage, t } from '../i18n/translations.js';
import { validateUploadedDocument } from '../repository/fileValidator.js';
import { applyAction, modalContainer, repo } from './context.js';
import { switchTab } from './navigation.js';

export function openManualIntakeModal() {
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
            <input type="text" id="intakePlotDag" required class="login-input font-mono" placeholder="${lang==='bn'?'যেমন ১০৪':'e.g. 104'}" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'মৌজা (Mouza) *' : 'Mouza *'}
            </label>
            <input type="text" id="intakeMouza" required class="login-input" placeholder="${lang==='bn'?'যেমন তেজগাঁও, গুলশান, সাভার':'e.g. Tejgaon, Gulshan, Savar'}" style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'জেলা (District)' : 'District'}
            </label>
            <input type="text" id="intakeDistrict" class="login-input" required style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'খতিয়ান নম্বর (Khatian Ref)' : 'Khatian Reference'}
            </label>
            <input type="text" id="intakeKhatian" required class="login-input font-mono" placeholder="${lang==='bn'?'যেমন কে-১০৪ / আরএস-৫১২':'e.g. K-104 / RS-512'}" style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'দলিল নম্বর (Deed No.) *' : 'Deed No. *'}
            </label>
            <input type="text" id="intakeDeedNo" required class="login-input font-mono" placeholder="${lang==='bn'?'যেমন দলিল-২০২৬-৯৮১২':'e.g. DEED-2026-9812'}" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'দলিলের তারিখ (Deed Date)' : 'Deed Date'}
            </label>
            <input type="date" id="intakeDeedDate" class="login-input font-mono" required style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'বিক্রেতার নাম / এলিয়াস (Seller) *' : 'Seller Alias / Name *'}
            </label>
            <input type="text" id="intakeSeller" required class="login-input" placeholder="${lang==='bn'?'যেমন রফিকুল ইসলাম':'e.g. Rafiqul Islam'}" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'গ্রহীতা / ক্রেতার নাম (Buyer) *' : 'Buyer / Transferee Alias *'}
            </label>
            <input type="text" id="intakeBuyer" required class="login-input" placeholder="${lang==='bn'?'যেমন আনিসুর রহমান':'e.g. Anisur Rahman'}" style="padding: 10px 12px; font-size: 13px;">
          </div>
        </div>

        <div class="modal-two-col-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'জমির পরিমাণ (ডেসিমেল / শতাংশ) *' : 'Conveyed Area (Decimals) *'}
            </label>
            <input type="number" step="0.01" min="0.01" id="intakeArea" required class="login-input font-mono" placeholder="${lang==='bn'?'যেমন ১০.৫০':'e.g. 10.50'}" style="padding: 10px 12px; font-size: 13px;">
          </div>
          <label>${lang==='bn'?'দাগের মোট জমি (শতক)':'Total parcel area (decimals)'}
            <input type="number" id="intakeTotal" class="login-input" min="0.01" step="0.01" placeholder="${lang==='bn'?'আংশিক বিক্রয়ে পূরণ করুন':'For partial sales'}">
          </label>
          <label>${lang==='bn'?'নিবন্ধন ক্রম':'Registration sequence'}
            <input type="number" id="intakeSequence" class="login-input" min="1" step="1" placeholder="${lang==='bn'?'জানা থাকলে লিখুন':'If documented'}">
          </label>
          <label>${lang==='bn'?'বিক্রয়ের ভিত্তি':'Basis of sale'}
            <select class="login-input" id="intakeAuthority">
              <option value="">${lang==='bn'?'সরাসরি বিক্রয়':'Direct sale'}</option>
              <option value="Inheritance">${lang==='bn'?'উত্তরাধিকার':'Inheritance'}</option>
              <option value="Power of attorney">${lang==='bn'?'আমমোক্তারনামা':'Power of attorney'}</option>
            </select>
          </label>
          <div>
            <label style="font-size: 11px; font-weight: 700; color: var(--zinc-300); text-transform: uppercase; display: block; margin-bottom: 6px;">
              ${lang === 'bn' ? 'এসি ল্যান্ড নামজারি স্ট্যাটাস' : 'AC Land Mutation Status'}
            </label>
            <select id="intakeMutationStatus" class="login-input" style="padding: 10px 12px; font-size: 13px;">
              <option value="">${lang==='bn'?'অবস্থা নির্বাচন করুন':'Choose mutation status'}</option>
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

        <label class="confirm-deed"><input required type="checkbox" id="confirmedRegistered"> ${lang==='bn'?'দলিলটি নিবন্ধিত বলে নথিতে উল্লেখ আছে।':'I checked that the deed is marked as registered.'}</label>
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
  const district = document.getElementById('intakeDistrict')?.value?.trim();
  const khatian = document.getElementById('intakeKhatian')?.value?.trim();
  const deedNo = document.getElementById('intakeDeedNo')?.value?.trim();
  const deedDate = document.getElementById('intakeDeedDate')?.value;
  const seller = document.getElementById('intakeSeller')?.value?.trim();
  const buyer = document.getElementById('intakeBuyer')?.value?.trim();
  const area = parseFloat(document.getElementById('intakeArea')?.value);
  const mutationStatus = document.getElementById('intakeMutationStatus')?.value;
  const docCategory = document.getElementById('intakeDocCategory')?.value || 'Registered Sale Deed';
  const fileInput = document.getElementById('intakeFileInput');

  const confirmedRegistered = document.getElementById('confirmedRegistered')?.checked;
  if (!confirmedRegistered || !deedDate || !district || !khatian || !mutationStatus || !(area>0) || !dag || !mouza || !deedNo || !seller || !buyer) {
    alert(getLanguage() === 'bn' ? 'অনুগ্রহ করে আবশ্যকীয় ঘরগুলো পূরণ করুন।' : 'Please fill all required fields.');
    return;
  }

  const totalArea=Number(document.getElementById('intakeTotal').value)||null;
  const prior=repo.parcels.find(p=>String(p.plotDagNo).trim()===dag && p.demoMouza===mouza && p.demoDistrict===district);
  if(prior && totalArea!==null && totalArea!==prior.declaredArea) {
    alert(getLanguage()==='bn'?'নথিতে দাগের মোট জমির পরিমাণ ভিন্ন। মূল রেকর্ড যাচাই করুন।':'Parcel area differs from the recorded total. Check the original record.');
    return;
  }
  let docFile = null;
  if (fileInput && fileInput.files && fileInput.files[0]) {
    const file = fileInput.files[0];
    const validation = await validateUploadedDocument(file, docCategory);
    if (!validation.isValid) {
      alert((getLanguage() === 'bn' ? 'ফাইল প্রত্যাখ্যাত: ' : 'File Rejected: ') + validationMessage(validation.error));
      return;
    }
    docFile = {
      ...validation.document,
      timestamp: new Date().toISOString()
    };
  }

  await applyAction('registerManualRecord', {
    confirmedRegistered, plotDagNo: dag,
    mouza: mouza,
    district: district,
    khatianNo: khatian,
    deedNo: deedNo,
    deedDate: deedDate,
    seller: seller,
    buyer: buyer,
    area: area,
    totalArea,
    sequence: Number(document.getElementById('intakeSequence').value)||null,
    authority:document.getElementById('intakeAuthority').value,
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
/** Validate → parse → import one PDF. Returns { ok, file, parsed, alert, error }. Call await applyAction('recalculateAllAlerts') afterwards when batching. */
