import {indicators} from './review.js';
import { escHtml } from '../components/UploadComparison.js';
import { getLanguage, t } from '../i18n/translations.js';
import { ui, repo, tabContainer, pageTitle, pageSubtitle, modalContainer } from './context.js';
import { formatDate, formatStatus, formatSurveyRemark } from './format.js';
import { renderUnitDocUploadSection } from './uploads.js';

export function renderParcelExplorer() {
  pageTitle.textContent = t('parcelExplorerTitle');
  pageSubtitle.textContent = t('parcelExplorerSubtitle');

  const parcels = repo.getParcels();
  const deeds = repo.getDeeds();
  const alerts = repo.getAlerts();

  // Filter based on search query
  const filtered = parcels.filter(p => {
    const q = ui.searchQuery.toLowerCase();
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
        ${ui.searchQuery ? `<span class="badge badge-gold">${t('filter')}: "${escHtml(ui.searchQuery)}" <button onclick="window.appClearSearch()" style="background:none;border:none;color:currentColor;cursor:pointer;margin-left:4px;display:inline-flex;align-items:center;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:12px;height:12px;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></span>` : ''}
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
                <span class="font-mono" style="color: var(--gold-primary); margin-left: 4px;">${formatStatus(p.currentOwnerAlias)}</span>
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

      ${indicators(alert)}
      ${parcel.holdings?.length&&!parcel.ownershipDisputed?`<div class="holdings"><b>${getLanguage()==='bn'?'অবশিষ্ট জমি (শতক)':'Recorded balances (decimals)'}</b>
        ${parcel.holdings.map(([person,amount])=>`<p>${escHtml(person)} · ${amount}</p>`).join('')}</div>`:''}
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
