import { mountScenarios, demoNotice } from './scenarios.js';
import { ui, repo, tabContainer, pageTitle, pageSubtitle, sidebarNav, appSidebar, navAlertCountBadge, sidebarAlertBadge } from './context.js';
import { attachUnitUploadHandler } from './uploads.js';
import { renderOverviewDashboard } from './overview.js';
import { renderParcelExplorer } from './parcels.js';
import { renderDocumentIntegrity } from './integrity.js';
import { renderDoubleSelling, renderRapidTransfers, renderReconciliation } from './transfers.js';
import { renderCaseManagement } from './cases.js';
import { renderMethodologySettings } from './settings.js';
import { renderAboutSection } from './about.js';

// Update alert badge count
export function updateBadge() {
  const alerts = repo.getAlerts().filter(a => a.status === 'New' || a.status === 'Under Review');
  const countStr = alerts.length.toString();
  if (navAlertCountBadge) navAlertCountBadge.textContent = countStr;
  if (sidebarAlertBadge) sidebarAlertBadge.textContent = countStr;
}

// Navigation Tab Switcher — with Cadra-style animated transitions
export function switchTab(tabId) {
  // Skip animation if same tab
  if (tabId === ui.currentTab && tabContainer.innerHTML.trim() !== '') {
    return;
  }

  const prevTab = ui.currentTab;
  ui.currentTab = tabId;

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
export function wrapButtonTextNodes(root = document.body) {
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
export function setupButtonTextObserver() {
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
export function renderView() {
  updateBadge();
  switch (ui.currentTab) {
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
  if (ui.currentTab==='overview') mountScenarios(renderView);
  demoNotice();
  const auditor=ui.currentUser?.role==='Land Auditor';
  document.body.dataset.access=auditor?'audit':'intake';
  attachUnitUploadHandler(ui.currentTab);
  wrapButtonTextNodes(document.body);
}
