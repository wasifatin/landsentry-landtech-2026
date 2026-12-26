import { documentState, tr } from './transfers.js';
import { renderTamperDiffPanel } from '../components/UploadComparison.js';
import { getLanguage, t } from '../i18n/translations.js';
import { ui, repo, applyAction, tabContainer, pageTitle, pageSubtitle } from './context.js';
import { formatDocTitle } from './format.js';
import { renderUnitDocUploadSection } from './uploads.js';

export function renderDocumentIntegrity() {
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
  const currentDoc = fingerprints.find(f => f.id === ui.activeDocId) || fingerprints[0];
  const isMatch = currentDoc.integrityStatus === 'MATCH' && !!currentDoc.referenceSha256 && currentDoc.referenceSha256 === currentDoc.observedSha256;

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
            <div style="font-size: 12px; color: var(--zinc-400);">${tr('File comparison · No registry connection','নথির তুলনা · সরকারি রেজিস্ট্রির সঙ্গে সংযোগ নেই')}</div>
          </div>
          <span class="badge ${isMatch ? 'badge-low' : 'badge-high'}" style="font-size: 12px; padding: 6px 12px;">
            <span class="status-pulse-dot ${isMatch ? 'pulse-emerald' : 'pulse-red'}"></span>
            ${documentState(currentDoc)}
          </span>
        </div>

        <!-- Fingerprint comparison blocks -->
        <div style="display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px;">
          ${currentDoc.sourceFileSha256 ? `<div style="overflow-wrap:anywhere"><b>${tr('Uploaded file SHA-256','আপলোড করা ফাইলের SHA-256')}</b><p>${currentDoc.sourceFileSha256}</p></div>` : ''}
          <!-- Reference Hash -->
          <div style="background: var(--surface-0); padding: 14px; border-radius: 8px; border: 1px solid var(--border-subtle);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--zinc-400);">
                ${tr('Reference value','তুলনার হ্যাশ')}
              </span>
              <span class="badge badge-low" style="font-size: 9px;">${tr('Comparison only','শুধু তুলনার জন্য')}</span>
            </div>
            <div class="font-mono" style="font-size: 12px; color: var(--emerald-accent); word-break: break-all; background: var(--code-bg); padding: 8px 12px; border-radius: 6px; border: 1px solid var(--border-subtle);">
              ${currentDoc.referenceSha256 || '—'}
            </div>
          </div>

          <!-- Observed Hash -->
          <div style="background: var(--surface-0); padding: 14px; border-radius: 8px; border: 1px solid ${isMatch ? 'var(--border-subtle)' : 'rgba(185, 28, 28, 0.35)'};">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <span style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--zinc-400);">
                ${currentDoc.importSource === 'PDF_IMPORT' ? 'Printed hash (unverified)' : t('observedLiveSha256')}
              </span>
              <span class="badge ${isMatch ? 'badge-low' : 'badge-high'}" style="font-size: 9px;">
                ${documentState(currentDoc)}
              </span>
            </div>
            <div class="font-mono" style="font-size: 12px; color: ${isMatch ? 'var(--emerald-accent)' : 'var(--red-accent)'}; word-break: break-all; background: var(--code-bg); padding: 8px 12px; border-radius: 6px; border: 1px solid ${isMatch ? 'var(--border-subtle)' : 'rgba(185, 28, 28, 0.35)'};">
              ${currentDoc.observedSha256 || '—'}
            </div>
          </div>
        </div>

        <!-- Raw Synthetic Deed Content -->
        <div ${currentDoc.id.startsWith('doc-') && ui.currentUser.role === 'Land Auditor' ? '' : 'hidden'}>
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
      </div></div>

      <!-- Right Column: Verification Notes & File Warning -->
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Upload comparison Panel -->
        ${(() => {
          const fpContent = currentDoc.syntheticContent || '';
          const parcelMatch = fpContent.match(/PARCEL:([A-Za-z0-9._-]+)/);
          if (parcelMatch) {
            const linkedParcel = repo.getParcels().find(p => p.syntheticParcelKey === parcelMatch[1]);
            if (linkedParcel) return renderTamperDiffPanel(linkedParcel, currentDoc.recordId);
          }
          return '';
        })()}
        <div class="glass-panel-static" style="padding: 22px;">
          <h4 style="font-size: 14px; font-weight: 700; text-transform: uppercase; color: var(--gold-primary); margin-bottom: 12px;">
            ${t('cryptoIntegrityExplanation')}
          </h4>
          <p style="font-size: 13px; color: var(--zinc-300); line-height: 1.6; margin-bottom: 12px;">
            ${currentDoc.notes}<br>${(currentDoc.inconsistentFields || []).join(' · ')}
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
  ui.activeDocId = docId;
  renderDocumentIntegrity();
};

window.appRecalculateLiveHash = async function() {
  const textarea = document.getElementById('syntheticDocText');
  if (!textarea) return;
  const liveText = textarea.value;
  if (ui.activeDocId) {
    await applyAction('editDemo', ui.activeDocId, liveText);
    renderDocumentIntegrity();
  }
};

window.appSimulateTamper = async function(docId) {
  await applyAction('simulateTamperDocument', docId);
  renderDocumentIntegrity();
};

window.appResetDocument = async function(docId) {
  await applyAction('resetDocument', docId);
  renderDocumentIntegrity();
};
