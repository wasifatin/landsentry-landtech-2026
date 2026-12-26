import { LandRepository } from '../repository/storage.js';
import { request } from '../signin.js';

export const ui = {
  currentTab: 'overview',
  currentCaseFilter: 'ALL',
  searchQuery: '',
  activeDocId: 'doc-001',
  isSidebarCollapsed: false,
  currentTheme: 'dark',
  currentUser: null,
};
// Initialize repository
export const repo = new LandRepository();

export async function applyAction(action, ...args) {
  if (ui.demo) {
    if (['migrate','editDemo'].includes(action)) throw new Error('Exit the demo before using this action.');
    if (action==='updateAlertStatus') args[3]=ui.currentUser.username;
    repo[action](...args);
    repo.recalculateAllAlerts();
    return;
  }
  const result = await request(action, {args});
  if (!result.success) {
    window.alert(result.message);
    if (result.message === 'Please sign in again.') location.reload();
    throw new Error(result.message);
  }
  Object.assign(repo, result.state);
}

// DOM Elements
export const tabContainer = document.getElementById('tabContentContainer');
export const pageTitle = document.getElementById('pageTitle');
export const pageSubtitle = document.getElementById('pageSubtitle');
export const sidebarNav = document.getElementById('sidebarNav');
export const appSidebar = document.getElementById('appSidebar');
export const appTopbar = document.getElementById('appTopbar');
export const appMain = document.getElementById('appMain');
export const navAlertCountBadge = document.getElementById('navAlertCountBadge');
export const sidebarAlertBadge = document.getElementById('sidebarAlertBadge');
export const btnSidebarCollapse = document.getElementById('btnSidebarCollapse');
export const collapseToggleIcon = document.getElementById('collapseToggleIcon');
export const collapseToggleLabel = document.getElementById('collapseToggleLabel');
export const btnLanguageToggle = document.getElementById('btnLanguageToggle');
export const currentLangLabel = document.getElementById('currentLangLabel');

export const globalSearchInput = document.getElementById('globalSearchInput');
export const btnRunChecks = document.getElementById('btnRunChecks');
const btnLoadScenariosModal = document.getElementById('btnLoadScenariosModal');
const bannerResetBtn = document.getElementById('bannerResetBtn');
export const modalContainer = document.getElementById('modalContainer');
export const introSplash = document.getElementById('introSplash');
export const btnSkipIntro = document.getElementById('btnSkipIntro');
const btnReplaySplash = document.getElementById('btnReplaySplash');
export const mobileMenuBtn = document.getElementById('mobileMenuBtn');
