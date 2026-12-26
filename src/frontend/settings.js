import { attachMigration } from './migration.js';
import { getLanguage, t } from '../i18n/translations.js';
import { repo, applyAction, tabContainer, pageTitle, pageSubtitle } from './context.js';
import { renderUnitDocUploadSection } from './uploads.js';

export function renderMethodologySettings() {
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
              : 'Enter synthetic plots, khatians, registered deeds, and upload documents for instant fraud triage.'}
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
  const auditor = repo.settings.currentReviewerRole === 'Land Auditor';
  for (const control of tabContainer.querySelectorAll('input[type="range"],button[onclick*="appResetSeedData"]')) {
    control.disabled = !auditor;
    if (!auditor) control.title = 'Land Auditor access required';
  }
  attachMigration(tabContainer);
}

window.appUpdateWeight = async function(key, val) {
  const updateObj = {};
  updateObj[key] = parseInt(val, 10);
  await applyAction('updateSettings', updateObj);
  renderMethodologySettings();
};
