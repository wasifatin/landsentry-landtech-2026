import { indicators, mobileCases } from './review.js';
import { reconciliationRows } from '../rules/riskEngine.js';
import { getLanguage, t } from '../i18n/translations.js';
import { repo, tabContainer, pageTitle, pageSubtitle } from './context.js';
import { formatNumber, formatSeverity, formatStatus, formatRuleName } from './format.js';
import { renderUnitDocUploadSection } from './uploads.js';

function renderOverviewKpiCards(parcels,deeds,alerts,highRisk) {
  const tr=(en,bn)=>getLanguage()==='bn'?bn:en;
  const registered=deeds.filter(d=>d.saleStatus==='REGISTERED');
  const open=alerts.filter(a=>a.status==='New'||a.status==='Under Review');
  const rows=parcels.flatMap(p=>reconciliationRows(p,repo.registrations,repo.mutations));
  const mismatches=rows.filter(row=>row.issue).length;
  const mouzas=new Set(parcels.map(p=>p.demoMouza).filter(m=>m && m!=='Unknown'));
  const cards=[
    [tr('Land parcels','জমির দাগ'),parcels.length,
      parcels.length?tr(mouzas.size+' mouzas',formatNumber(mouzas.size)+'টি মৌজা'):tr('Import a deed to start','দলিল যোগ করে শুরু করুন'),"appSwitchTab('parcels')"],
    [tr('Registered deeds','নিবন্ধিত দলিল'),registered.length,
      rows.length?tr(mismatches+' to reconcile',formatNumber(mismatches)+'টি অমিল'):tr('Compare with mutation','নামজারির সঙ্গে মিলিয়ে দেখুন'),"appSwitchTab('reconciliation')"],
    [tr('Open cases','চলমান কেস'),open.length,
      open.some(a=>a.reopenedFor)?tr('New evidence received','নতুন তথ্য এসেছে'):tr('New or under review','নতুন বা পর্যালোচনাধীন'),"appSwitchTab('cases')"],
    [tr('High risk','উচ্চ ঝুঁকি'),highRisk.length,tr('Risk score of 60 or more','ঝুঁকির স্কোর ৬০ বা বেশি'),"appOpenHighRisk()"]
  ];
  return cards.map(([title,value,hint,action],i)=>`
    <button class="metric ${i===3 && value?'urgent':''}" onclick="window.${action}">
      <span>${title}<span aria-hidden="true">↗</span></span>
      <strong>${formatNumber(value)}</strong><small>${hint}</small>
    </button>`).join('');
}

function renderOverviewAlertsTable(alerts) {
  const lang = getLanguage();
  return `
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
      <div>
        <h2 style="font-size: 18px; font-weight: 700; color: var(--text-primary);">${t('priorityTriageTitle')}</h2>
        <p style="font-size: 12px; color: var(--zinc-400);">${getLanguage()==='bn'?'পর্যালোচনার জন্য চিহ্নিত জমি ও ঝুঁকির কারণ।':'Parcels flagged for review and the evidence behind each score.'}</p>
      </div>
      <div style="display: flex; gap: 8px;">
        <button class="nav-btn" onclick="window.appSwitchTab('cases')">
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg></span>
          <span>${t('btnViewCases')}</span>
        </button>
      </div>
    </div>

    <div style="overflow-x: auto;">
      ${mobileCases(alerts)}
        <table class="case-list-table enterprise-table priority-table">
        <thead>
          <tr>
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
              <td colspan="6" style="text-align: center; padding: 36px 16px; color: var(--zinc-400);">
                <div style="display:flex;align-items:center;justify-content:center;margin-bottom:10px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:32px;height:32px;opacity:0.5;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
                </div>
                <div style="font-weight: 700; color: var(--text-primary); font-size: 14px;">${lang === 'bn' ? 'কোনো সক্রিয় অসঙ্গতি সংকেত নেই' : 'No Active Discrepancy Alerts'}</div>
                <div style="font-size: 12px; margin-top: 4px; color: var(--zinc-500);">${lang === 'bn' ? 'নতুন নথি যাচাই করতে পিডিএফ যোগ করুন।' : 'No checks require attention. Import a PDF to review another record.'}</div>
              </td>
            </tr>
          ` : alerts.map(a => `
            <tr>
              <td class="font-mono" style="font-weight: 600;">
                <a href="javascript:void(0)" onclick="window.appOpenParcel('${a.parcelId}')" style="color: var(--gold-primary); text-decoration: none;">
                  ${a.syntheticParcelKey}
                </a><small class="case-ref">${a.id}</small>${indicators(a,true)}
              </td>
              <td>
                <div style="font-weight: 600; color: var(--text-primary);">${formatRuleName(a.rulesTriggered[0]?.name) || t('discrepancySignal')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${a.rulesTriggered.length > 1 ? `+${a.rulesTriggered.length - 1} ${t('additionalRules')}` : t('singleFactor')}</div>
              </td>
              <td>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="font-mono" style="font-weight: 700; font-size: 14px;">${formatNumber(a.score)}</span>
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
export function refreshOverviewDashboard() {
  const parcels = repo.getParcels();
  const deeds = repo.getDeeds();
  const alerts = [...repo.getAlerts()].sort((a,b)=>b.score-a.score);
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
export function renderOverviewDashboard() {
  pageTitle.textContent = t('mainTitle', 'Land Fraud & Double-Selling Detection System');
  pageSubtitle.textContent = t('mainSubtitle', 'Multi-registry reconciliation, document cryptographic fingerprinting, and rapid transfer velocity analysis');

  const parcels = repo.getParcels();
  const deeds = repo.getDeeds();
  const alerts = [...repo.getAlerts()].sort((a,b)=>b.score-a.score);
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
                <div style="font-size: 11px; color: var(--zinc-500);">+${formatNumber(repo.settings.weightDoubleSelling)} ${t('pts')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('webCryptoSha256')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">+${formatNumber(repo.settings.weightDocumentIntegrity)} ${t('pts')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('regVsMutationCrossCheck')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">+${formatNumber(repo.settings.weightRegMutationMismatch)} ${t('pts')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('rapidTransferVelocity')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">${repo.settings.rapidTransferCountThreshold} / ${repo.settings.rapidTransferWindowDays} ${getLanguage()==='bn'?'দিন':'days'} · +${formatNumber(repo.settings.weightRapidTransfer)} ${t('pts')}</div>
              </div>
              <div class="policy-toggle active" title="${t('active')}">
                <div class="policy-knob"></div>
              </div>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${t('sellerOwnerChainBreak')}</div>
                <div style="font-size: 11px; color: var(--zinc-500);">+${formatNumber(repo.settings.weightSellerNotOwner)} ${t('pts')}</div>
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
