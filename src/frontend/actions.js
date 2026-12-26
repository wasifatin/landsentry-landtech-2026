import { loadExamples } from './scenarios.js';
import { getLanguage, t } from '../i18n/translations.js';
import { ui, repo, applyAction, globalSearchInput, modalContainer } from './context.js';
import { switchTab, renderView } from './navigation.js';
import { renderCaseManagement } from './cases.js';

window.appOpenHighRisk = function() {
  ui.currentCaseFilter = 'HIGH';
  switchTab('cases');
};

window.appSetCaseFilter = function(filter) {
  ui.currentCaseFilter = filter;
  renderCaseManagement();
};

window.appClearSearch = function() {
  ui.searchQuery = '';
  if (globalSearchInput) globalSearchInput.value = '';
  renderView();
};

window.appRunRecheck = async function() {
  await applyAction('recalculateAllAlerts');
  renderView();
};

window.appResetSeedData = async function() {
  if (confirm(t('confirmReset'))) {
    const data=await loadExamples(ui.currentUser);
    ui.demo=true;
    Object.assign(repo,data);
    renderView();
  }
};

window.appRemoveUploadedDoc = async function(sha256) {
  const lang = getLanguage();
  const msg = lang === 'bn' ? 'আপনি কি নিশ্চিত যে আপনি এই নথিটি মুছে ফেলতে চান?' : 'Are you sure you want to remove this document?';
  if (confirm(msg)) {
    await applyAction('removeUploadedDoc', sha256);
    renderView();
  }
};

window.appClearUploadedDocs = async function(unitId) {
  const lang = getLanguage();
  const msg = lang === 'bn' ? 'আপনি কি নিশ্চিত যে আপনি সব আপলোডকৃত নথি মুছে ফেলতে চান?' : 'Are you sure you want to remove all uploaded documents?';
  if (confirm(msg)) {
    await applyAction('clearUploadedDocs', unitId);
    renderView();
  }
};

window.appClearAllPdfs = async function() {
  await applyAction('clearUploadedPdfs');
  renderView();
};

window.appRemoveParcelRecord = async function(parcelId) {
  if (!parcelId) return;
  const lang = getLanguage();
  const msg = lang === 'bn'
    ? 'আপনি কি নিশ্চিত যে আপনি এই জমির রেকর্ডটি সম্পূর্ণভাবে মুছে ফেলতে চান?'
    : 'Are you sure you want to permanently remove this land record and its associated lineage?';
  if (confirm(msg)) {
    await applyAction('removeParcel', parcelId);
    window.appCloseModal();
    renderView();
  }
};

window.appRemoveDeed = async function(deedId) {
  if (!deedId) return;
  const lang = getLanguage();
  const msg = lang === 'bn'
    ? 'আপনি কি নিশ্চিত যে আপনি এই দলিলটি মুছে ফেলতে চান?'
    : 'Are you sure you want to remove this deed?';
  if (confirm(msg)) {
    await applyAction('removeDeed', deedId);
    window.appCloseModal();
    renderView();
  }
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
