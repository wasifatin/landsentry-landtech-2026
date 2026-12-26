import { indicators, mobileCases } from './review.js';
import { investigation, tr } from './transfers.js';
import { renderTamperDiffPanel } from '../components/UploadComparison.js';
import { getLanguage, t } from '../i18n/translations.js';
import { ui, repo, applyAction, tabContainer, pageTitle, pageSubtitle, modalContainer } from './context.js';
import { renderView } from './navigation.js';
import { formatNumber, formatSeverity, formatStatus, formatRuleName, formatRuleDesc } from './format.js';
import { renderUnitDocUploadSection } from './uploads.js';

export function renderCaseManagement() {
  pageTitle.textContent = t('caseManagementTitle');
  pageSubtitle.textContent = t('caseManagementSubtitle');

  const allAlerts = repo.getAlerts();
  const settings = repo.getSettings();
  const lang = getLanguage();

  const highRiskAlerts = allAlerts.filter(a => a.score >= 60 || a.severity === 'HIGH');
  const medRiskAlerts = allAlerts.filter(a => (a.score >= 30 && a.score < 60) || a.severity === 'MEDIUM');
  const lowRiskAlerts = allAlerts.filter(a => a.score < 30 || a.severity === 'LOW');

  let alerts = allAlerts;
  if (ui.currentCaseFilter === 'HIGH') alerts = highRiskAlerts;
  else if (ui.currentCaseFilter === 'MEDIUM') alerts = medRiskAlerts;
  else if (ui.currentCaseFilter === 'LOW') alerts = lowRiskAlerts;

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
          <div style="font-size: 13px; font-weight: 700; color: var(--text-primary);">Reviewer ${settings.reviewerAlias}</div>
          <div style="font-size: 11px; color: var(--zinc-400);">Role <strong style="color: var(--gold-primary);">${settings.currentReviewerRole}</strong> </div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 12px; color: var(--zinc-400);">${t('switchPersona')}</span>
        <select disabled><option>${ui.currentUser.role}</option></select>
      </div>
    </div>

    <!-- Real Document Intake & Validation for Case Review -->
    ${renderUnitDocUploadSection('cases')}

    <!-- Cases Table -->
    <div class="glass-panel-static" style="padding: 24px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h3 style="font-size: 18px; font-weight: 700; color: var(--text-primary);">
            ${t('allDiscrepancyAlerts')} (${formatNumber(alerts.length)}${ui.currentCaseFilter !== 'ALL' ? ` / ${formatNumber(allAlerts.length)}` : ''})
          </h3>
          <span style="font-size: 12px; color: var(--zinc-400);">${t('clickReviewCase')}</span>
        </div>
        <!-- Priority Filter Buttons -->
        <div class="case-filter-buttons-row" style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-secondary ${ui.currentCaseFilter === 'ALL' ? 'active-filter' : ''}" onclick="window.appSetCaseFilter('ALL')" style="font-size: 11px; padding: 5px 12px;">
            <span class="btn-label">${t('allCases')} (${formatNumber(allAlerts.length)})</span>
          </button>
          <button class="btn-secondary ${ui.currentCaseFilter === 'HIGH' ? 'active-filter active-high' : ''}" onclick="window.appSetCaseFilter('HIGH')" style="font-size: 11px; padding: 5px 12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> <span class="btn-label">${t('highRiskFilter')} (${formatNumber(highRiskAlerts.length)})</span>
          </button>
          <button class="btn-secondary ${ui.currentCaseFilter === 'MEDIUM' ? 'active-filter active-med' : ''}" onclick="window.appSetCaseFilter('MEDIUM')" style="font-size: 11px; padding: 5px 12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> <span class="btn-label">${t('medRiskFilter')} (${formatNumber(medRiskAlerts.length)})</span>
          </button>
          <button class="btn-secondary ${ui.currentCaseFilter === 'LOW' ? 'active-filter active-low' : ''}" onclick="window.appSetCaseFilter('LOW')" style="font-size: 11px; padding: 5px 12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> <span class="btn-label">${t('lowRiskFilter')} (${formatNumber(lowRiskAlerts.length)})</span>
          </button>
        </div>
      </div>

      <div style="overflow-x: auto;">
        ${mobileCases(alerts)}
        <table class="case-list-table enterprise-table">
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
                <td class="font-mono" style="font-weight: 600; color: var(--gold-primary);">${a.syntheticParcelKey}${indicators(a,true)}</td>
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
    <div class="modal-content case-detail" style="padding: 28px;">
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

      ${indicators(alert)}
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

      ${parcel ? investigation(parcel,alert) : ''}
      <!-- Upload comparison -->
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
            <input type="text" id="caseReviewerInput" readonly value="${settings.reviewerAlias}" class="font-mono" style="width: 100%; background: var(--code-bg); border: 1px solid var(--border-subtle); color: var(--text-primary); padding: 8px 12px; border-radius: 6px; font-size: 12px; outline: none;">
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

      <div class="review-log"><h4>${tr('Activity','কার্যক্রম')}</h4>
      ${auditLogs.map(l=>`<p>${l.timestamp.slice(0,10)} · ${l.actorAlias} · ${l.details}</p>`).join('')}</div>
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
  const report = modalContainer.querySelector('#caseReport');
  if (report) report.onclick = async () => {
    report.disabled = true;
    try {
      const { downloadReport } = await import('./report.js');
      await downloadReport(parcel,alert,auditLogs);
    } catch (err) { window.alert(tr('Report failed: ','প্রতিবেদন তৈরি হয়নি: ')+err.message); }
    finally { report.disabled = false; }
  };
};

window.appSaveCaseUpdates = async function(caseId) {
  const statusSelect = document.getElementById('caseStatusSelect');
  const reviewerInput = document.getElementById('caseReviewerInput');
  const noteInput = document.getElementById('caseNoteInput');

  if (!statusSelect) return;

  const newStatus = statusSelect.value;
  const reviewer = reviewerInput ? reviewerInput.value : undefined;
  const note = noteInput ? noteInput.value : undefined;

  await applyAction('updateAlertStatus', caseId, newStatus, note, reviewer);
  window.appCloseModal();
  renderView();
};
