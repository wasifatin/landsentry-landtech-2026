import { setupLogin,signIn } from './publicLogin.js';
import { getLanguage, setLanguage, t } from '../i18n/translations.js';
import { request } from '../signin.js';
import { Particles } from '../components/Particles.js';
import { ui, repo, applyAction, sidebarNav, appSidebar, appTopbar, appMain, btnSidebarCollapse, collapseToggleIcon, collapseToggleLabel, btnLanguageToggle, currentLangLabel, globalSearchInput, btnRunChecks, modalContainer, introSplash, btnSkipIntro, mobileMenuBtn } from './context.js';
import { switchTab, wrapButtonTextNodes, setupButtonTextObserver, renderView } from './navigation.js';
import { openManualIntakeModal } from './manual.js';
import { openPdfImportModal } from './pdf.js';

// Sidebar Collapse / Expand Toggle
function toggleSidebar(forceState) {
  ui.isSidebarCollapsed = typeof forceState === 'boolean' ? forceState : !ui.isSidebarCollapsed;

  if (appSidebar) {
    if (ui.isSidebarCollapsed) {
      appSidebar.classList.add('collapsed');
    } else {
      appSidebar.classList.remove('collapsed');
    }
  }

  if (appTopbar) {
    if (ui.isSidebarCollapsed) {
      appTopbar.classList.add('sidebar-collapsed');
    } else {
      appTopbar.classList.remove('sidebar-collapsed');
    }
  }

  if (appMain) {
    if (ui.isSidebarCollapsed) {
      appMain.classList.add('sidebar-collapsed');
    } else {
      appMain.classList.remove('sidebar-collapsed');
    }
  }

  if (collapseToggleIcon) {
    // Dazzle Line: chevron-right when collapsed, chevron-left when expanded
    collapseToggleIcon.innerHTML = ui.isSidebarCollapsed
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><polyline points="9 18 15 12 9 6"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><polyline points="15 18 9 12 15 6"/></svg>`;
  }
  if (collapseToggleLabel) collapseToggleLabel.textContent = ui.isSidebarCollapsed ? 'Maximize' : 'Minimize Sidebar';

  try {
    localStorage.setItem('landsentry_sidebar_collapsed', ui.isSidebarCollapsed ? '1' : '0');
  } catch (e) {}
}

// Light / Dark Mode Toggle — with Cadra-style smooth coordinated transition
function toggleTheme() {
  ui.currentTheme = 'dark';
  document.body.setAttribute('data-theme', 'dark');
}

// ==========================================
// CINEMATIC OPENING INTRO SPLASH & LOGO TRANSITION
// ==========================================
function showSplashAnimation() {
  if (!introSplash) {
    if (ui.currentUser) showAppUI();
    else showLoginUI();
    return;
  }
  introSplash.style.display = 'flex';
  introSplash.classList.remove('fade-out');

  // Automatically fade out after 2.4s and smoothly reveal main app or login
  setTimeout(() => {
    dismissSplashAnimation();
  }, 2400);
}

function dismissSplashAnimation() {
  if (!introSplash) return;
  introSplash.classList.add('fade-out');
  setTimeout(() => {
    introSplash.style.display = 'none';
    if (ui.currentUser) {
      showAppUI();
    } else {
      showLoginUI();
    }
  }, 750);
}

// ==========================================
// AUTHENTICATION & SESSION UI CONTROLLERS
// ==========================================
function showAppUI() {
  const loginScreen = document.getElementById('loginScreen');
  if (loginScreen) {
    loginScreen.classList.add('hidden');
    loginScreen.style.display = 'none';
  }
  if (appSidebar) appSidebar.style.display = 'flex';
  if (appTopbar) appTopbar.style.display = 'flex';
  if (appMain) appMain.style.display = 'block';
  const appFooter = document.getElementById('appFooter');
  if (appFooter) appFooter.style.display = 'flex';

  updateUserDisplay();
  renderView();
}

function showLoginUI() {
  if (appSidebar) appSidebar.style.display = 'none';
  if (appTopbar) appTopbar.style.display = 'none';
  if (appMain) appMain.style.display = 'none';
  const appFooter = document.getElementById('appFooter');
  if (appFooter) appFooter.style.display = 'none';

  // Close any open modals
  window.appCloseModal();

  // Reset navigation tab
  ui.currentTab = 'overview';

  // Clear session state
  ui.currentUser = null;
  try {
    sessionStorage.removeItem('landsentry_user');
  } catch (e) {}

  const loginScreen = document.getElementById('loginScreen');
  if (loginScreen) {
    loginScreen.dataset.ready = 'true';
    loginScreen.classList.remove('hidden');
    loginScreen.style.display = 'flex';
  }

  // Reset all login form fields to clean initial state
  const loginForm = document.getElementById('loginForm');
  if (loginForm && typeof loginForm.reset === 'function') {
    loginForm.reset();
  }

  const roleSelect = document.getElementById('loginRole');
  if (roleSelect) {
    if ('selectedIndex' in roleSelect) roleSelect.selectedIndex = 0;
    roleSelect.value = 'Sub-Registrar';
  }

  const roleSelectedText = document.getElementById('loginRoleSelectedText');
  if (roleSelectedText) {
    roleSelectedText.textContent = document.querySelector('.droplet-option-title').textContent;
  }

  const dropletOptions = document.querySelectorAll('.login-droplet-option');
  dropletOptions.forEach(opt => {
    const isSr = opt.getAttribute('data-value') === 'Sub-Registrar';
    opt.classList.toggle('active', isSr);
    opt.setAttribute('aria-selected', isSr ? 'true' : 'false');
  });

  const dropletMenu = document.getElementById('loginRoleMenu');
  if (dropletMenu) dropletMenu.classList.remove('open');
  const dropletTrigger = document.getElementById('loginRoleTrigger');
  if (dropletTrigger) dropletTrigger.setAttribute('aria-expanded', 'false');
  const dropletDropdown = document.getElementById('loginRoleDropdown');
  if (dropletDropdown) dropletDropdown.classList.remove('menu-open');

  const usernameInput = document.getElementById('loginUsername');
  if (usernameInput) {
    usernameInput.value = '';
    usernameInput.defaultValue = '';
  }

  const passwordInput = document.getElementById('loginPassword');
  if (passwordInput) {
    passwordInput.value = '';
    passwordInput.defaultValue = '';
    passwordInput.type = 'password';
    passwordInput.setAttribute('type', 'password');
  }

  const eyeHidden = document.getElementById('eyeIconHidden');
  if (eyeHidden) eyeHidden.style.display = 'block';

  const eyeVisible = document.getElementById('eyeIconVisible');
  if (eyeVisible) eyeVisible.style.display = 'none';

  const errDiv = document.getElementById('loginError');
  if (errDiv) {
    errDiv.style.display = 'none';
    errDiv.textContent = '';
  }

  if (import.meta.env.MODE==='demo') setupLogin();
  // Clear role displays
  const roleDisplayLabel = document.getElementById('roleDisplayLabel');
  if (roleDisplayLabel) roleDisplayLabel.textContent = '';
  const roleAvatarCircle = document.getElementById('roleAvatarCircle');
  if (roleAvatarCircle) roleAvatarCircle.textContent = 'LS';
  const sidebarLoggedInAs = document.getElementById('sidebarLoggedInAs');
  if (sidebarLoggedInAs) sidebarLoggedInAs.innerHTML = '';
}

function updateUserDisplay() {
  if (!ui.currentUser) return;
  const roleDisplayLabel = document.getElementById('roleDisplayLabel');
  if (roleDisplayLabel) {
    roleDisplayLabel.textContent = getLanguage() === 'bn' ? (ui.currentUser.displayNameBn || ui.currentUser.role) : ui.currentUser.role;
  }
  const roleAvatarCircle = document.getElementById('roleAvatarCircle');
  if (roleAvatarCircle) {
    const initials = ui.currentUser.role === 'Sub-Registrar' ? 'SR' : ui.currentUser.role === 'AC Land Officer' ? 'ACL' : 'LA';
    roleAvatarCircle.textContent = initials;
  }
}

async function executeLogin() {
  const roleSelect = document.getElementById('loginRole');
  const userIn = document.getElementById('loginUsername');
  const passIn = document.getElementById('loginPassword');
  const errDiv = document.getElementById('loginError');

  const role = roleSelect ? roleSelect.value : '';
  const username = userIn ? userIn.value.trim() : '';
  const password = passIn ? passIn.value : '';

  const button = document.getElementById('loginSubmitBtn');
  if (button.disabled) return;
  button.disabled=true;
  if (errDiv) errDiv.style.display="none";
  const auth = import.meta.env.MODE==='demo'
    ? await signIn(role,username,password)
    : await request('login',{role,username,password});
  button.disabled=false;
  if (!auth.success) {
    if (errDiv) {
      errDiv.textContent = getLanguage()==='bn' ? (auth.message?.includes('example')?'নমুনা দলিল খোলা যায়নি। আবার চেষ্টা করুন।':'ভূমিকা, ব্যবহারকারীর নাম ও পাসওয়ার্ড যাচাই করুন।') : auth.message || 'Authentication failed. Please check credentials.';
      errDiv.style.display = 'block';
    }
    return;
  }

  // Auth successful
  ui.currentUser = auth.user;
  Object.assign(repo, auth.state);
  passIn.value = '';
  if (errDiv) errDiv.style.display = 'none';
  showAppUI();
}

// Global window dispatcher
window.appSwitchTab = function(tabId) {
  if (tabId === 'cases') {
    ui.currentCaseFilter = 'ALL';
  }
  switchTab(tabId);
};
window.appToggleTheme = toggleTheme;
window.appToggleSidebar = toggleSidebar;
window.appReplaySplash = showSplashAnimation;

// Water droplet login role dropdown initialization
function initLoginDropletDropdown() {
  const dropdown = document.getElementById('loginRoleDropdown');
  const trigger = document.getElementById('loginRoleTrigger');
  const menu = document.getElementById('loginRoleMenu');
  const nativeSelect = document.getElementById('loginRole');
  const selectedText = document.getElementById('loginRoleSelectedText');
  if (!dropdown || !trigger || !menu || !nativeSelect) return;

  function toggleMenu(forceOpen) {
    const isOpen = forceOpen !== undefined ? forceOpen : !menu.classList.contains('open');
    if (isOpen) {
      menu.classList.add('open');
      dropdown.classList.add('menu-open');
      trigger.setAttribute('aria-expanded', 'true');
    } else {
      menu.classList.remove('open');
      dropdown.classList.remove('menu-open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  }

  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleMenu();
  });

  menu.querySelectorAll('.login-droplet-option').forEach(option => {
    option.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = option.getAttribute('data-value');

      // Spawn organic water droplet ripple at click coordinates
      const rect = option.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'water-droplet-ripple';
      const size = Math.max(rect.width, rect.height) * 2.2;
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
      option.appendChild(ripple);
      setTimeout(() => { if (ripple.parentNode) ripple.remove(); }, 600);

      // Trigger selection bounce on trigger
      trigger.classList.add('droplet-selected-pulse');
      setTimeout(() => trigger.classList.remove('droplet-selected-pulse'), 500);

      // Update state
      nativeSelect.value = val;
      nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      if (selectedText) selectedText.textContent = option.querySelector('.droplet-option-title').textContent;

      menu.querySelectorAll('.login-droplet-option').forEach(opt => {
        const isCurrent = opt === option;
        opt.classList.toggle('active', isCurrent);
        opt.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });

      // Smooth droplet retraction
      setTimeout(() => {
        toggleMenu(false);
      }, 160);
    });
  });

  // Close on outside click
  document.addEventListener('click', (e) => {
    if (!dropdown.contains(e.target)) {
      toggleMenu(false);
    }
  });

  // Keyboard accessibility
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      toggleMenu(true);
      const firstOpt = menu.querySelector('.login-droplet-option');
      if (firstOpt) firstOpt.focus();
    } else if (e.key === 'Escape') {
      toggleMenu(false);
    }
  });

  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      toggleMenu(false);
      trigger.focus();
    }
  });
}

// Event Listeners initialization
function initEvents() {
  initLoginDropletDropdown();

  // Admin Login Role Select Event
  const loginRoleSelect = document.getElementById('loginRole');
  if (loginRoleSelect) {
    loginRoleSelect.addEventListener('change', () => {
      const errDiv = document.getElementById('loginError');
      if (errDiv) {
        errDiv.style.display = 'none';
        errDiv.textContent = '';
      }
    });
  }

  const loginTogglePassword = document.getElementById('loginTogglePassword');
  const loginPasswordInput = document.getElementById('loginPassword');
  const eyeHidden = document.getElementById('eyeIconHidden');
  const eyeVisible = document.getElementById('eyeIconVisible');

  if (loginTogglePassword && loginPasswordInput) {
    loginTogglePassword.addEventListener('click', () => {
      const isPass = loginPasswordInput.type === 'password';
      loginPasswordInput.type = isPass ? 'text' : 'password';
      if (eyeHidden) eyeHidden.style.display = isPass ? 'none' : 'block';
      if (eyeVisible) eyeVisible.style.display = isPass ? 'block' : 'none';
    });
  }

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      executeLogin();
    });
  }

  const btnLogout = document.getElementById('btnLogout');
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      if (import.meta.env.MODE==='demo') { location.reload(); return; }
      const result = await request('logout');
      if (result.success) location.reload();
      else window.alert(result.message);
    });
  }

  // Sidebar navigation click
  if (sidebarNav) {
    sidebarNav.addEventListener('click', (e) => {
      const btn = e.target.closest('.sidebar-btn');
      if (btn) {
        const tab = btn.getAttribute('data-tab');
        if (tab) switchTab(tab);
      }
    });
  }

  // Sidebar minimize / maximize toggle button
  if (btnSidebarCollapse) {
    btnSidebarCollapse.addEventListener('click', () => toggleSidebar());
  }

  // Logo click returns to overview
  const sidebarLogo = document.getElementById('sidebarLogo');
  if (sidebarLogo) {
    sidebarLogo.addEventListener('click', () => switchTab('overview'));
  }

  // Splash screen button
  if (btnSkipIntro) {
    btnSkipIntro.addEventListener('click', dismissSplashAnimation);
  }

  // Mobile drawer toggle & overlay
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const sidebarMobileCloseBtn = document.getElementById('sidebarMobileCloseBtn');

  function openMobileNav() {
    if (appSidebar) appSidebar.classList.add('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.add('active');
  }

  function closeMobileNav() {
    if (appSidebar) appSidebar.classList.remove('mobile-open');
    if (sidebarOverlay) sidebarOverlay.classList.remove('active');
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      if (appSidebar && appSidebar.classList.contains('mobile-open')) {
        closeMobileNav();
      } else {
        openMobileNav();
      }
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeMobileNav);
  }

  if (sidebarMobileCloseBtn) {
    sidebarMobileCloseBtn.addEventListener('click', closeMobileNav);
  }

  // Global search input
  if (globalSearchInput) {
    globalSearchInput.addEventListener('input', (e) => {
      ui.searchQuery = e.target.value;
      if (ui.currentTab !== 'parcels' && ui.currentTab !== 'cases') {
        switchTab('parcels');
      } else {
        renderView();
      }
    });

    const searchClearBtn = document.getElementById('searchClearBtn');
    if (searchClearBtn) {
      searchClearBtn.addEventListener('click', () => {
        globalSearchInput.value = '';
        ui.searchQuery = '';
        if (ui.currentTab === 'parcels' || ui.currentTab === 'cases') {
          renderView();
        }
        globalSearchInput.focus();
      });
    }
  }

  // Run checks button
  if (btnRunChecks) {
    btnRunChecks.addEventListener('click', async () => {
      await applyAction('recalculateAllAlerts');
      renderView();
      alert(t('demoChecksExecuted'));
    });
  }

  // Manual Land Record Intake button
  const btnPdfImport = document.getElementById('btnOpenPdfImportModal');
  if (btnPdfImport) btnPdfImport.addEventListener('click', openPdfImportModal);

  const btnManualIntake = document.getElementById('btnOpenManualIntakeModal');
  if (btnManualIntake) {
    btnManualIntake.addEventListener('click', openManualIntakeModal);
  }

  // Bell button opens cases tab
  const bellBtn = document.getElementById('alertsBellBtn');
  if (bellBtn) {
    bellBtn.addEventListener('click', () => switchTab('cases'));
  }

  // Language Switcher
  if (btnLanguageToggle) {
    btnLanguageToggle.addEventListener('click', () => {
      const nextLang = getLanguage() === 'en' ? 'bn' : 'en';
      setLanguage(nextLang);
      updateLanguageUI();
    });
  }

  // Close modal when clicking overlay background
  modalContainer.addEventListener('click', (e) => {
    if (e.target === modalContainer) {
      window.appCloseModal();
    }
  });

  // Enforce permanent dark theme
  try {
    localStorage.removeItem('landsentry_theme');
    document.body.setAttribute('data-theme', 'dark');

    const savedSidebar = localStorage.getItem('landsentry_sidebar_collapsed');
    if (savedSidebar === '1') {
      toggleSidebar(true);
    }
  } catch (e) {}
}

export function updateLanguageUI() {
  const lang = getLanguage();
  const bn = lang==='bn';
  const setText = (selector,en,bangla) => {
    const el=document.querySelector(selector);
    if(el) el.textContent=bn?bangla:en;
  };
  setText('.login-subtitle','Trace every transfer. Spot conflicting claims.','প্রতিটি হস্তান্তর দেখুন। বিরোধী দাবি চিহ্নিত করুন।');
  setText('label[for=loginRole]','Your role','আপনার ভূমিকা');
  setText('label[for=loginUsername]','Username','ব্যবহারকারীর নাম');
  setText('label[for=loginPassword]','Password','পাসওয়ার্ড');
  const submit=document.querySelector('#loginSubmitBtn span');
  if (submit) {
    const label=submit.querySelector('.btn-label') || submit;
    const node=[...label.childNodes].find(n=>n.nodeType===3 && n.textContent.trim());
    if(node) node.textContent=bn?'প্রবেশ করুন':'Sign in';
  }
  setText('#btnLogout .sidebar-control-label','Sign out','সাইন আউট');
  const roles=[
    ['সাব-রেজিস্ট্রার','Deed registration and certification','দলিল নিবন্ধন ও সত্যায়ন'],
    ['এসি ল্যান্ড কর্মকর্তা','Mutation records and applications','নামজারির নথি ও আবেদন'],
    ['ভূমি নিরীক্ষক','Case review and oversight','কেস পর্যালোচনা ও তদারকি']
  ];
  document.querySelectorAll('.login-droplet-option').forEach((option,i)=>{
    const title=bn?roles[i][0]:option.dataset.value;
    option.querySelector('.droplet-option-title').textContent=title;
    option.querySelector('.droplet-option-desc').textContent=roles[i][bn?2:1];
    if(option.dataset.value===document.getElementById('loginRole').value)
      document.getElementById('loginRoleSelectedText').textContent=title;
  });
  document.getElementById('loginUsername').placeholder=bn?'ব্যবহারকারীর নাম লিখুন':'Enter username';
  document.getElementById('loginPassword').placeholder=bn?'পাসওয়ার্ড লিখুন':'Enter password';
  setText('#loginLanguage','বাংলা','English');
  setText('#btnOpenPdfImportModal span','Import PDF','পিডিএফ যোগ করুন');
  if (currentLangLabel) {
    currentLangLabel.textContent = lang === 'en' ? 'বাংলা' : 'English';
  }

  // Topbar and Header
  const headerTrackLabel = document.getElementById('headerTrackLabel');
  if (headerTrackLabel) headerTrackLabel.textContent = t('trackLabel');
  const btnRunChecks = document.getElementById('btnRunChecks');
  if (btnRunChecks) {
    btnRunChecks.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;vertical-align:middle;margin-right:4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> <span>${t('runRecheck')}</span>`;
  }
  const btnManualIntakeLabel = document.getElementById('btnOpenManualIntakeModal');
  if (btnManualIntakeLabel) {
    btnManualIntakeLabel.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;vertical-align:middle;margin-right:4px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg> <span>${lang === 'bn' ? 'নথি যোগ করুন' : 'Add record'}</span>`;
  }
  const btnClearHistoryHeader = document.getElementById('btnClearHistoryBtnHeader');
  if (btnClearHistoryHeader) {
    btnClearHistoryHeader.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;vertical-align:middle;margin-right:4px;"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.95"/><polyline points="12 7 12 12 16 14"/></svg> <span>${lang === 'bn' ? 'ইতিহাস মুছুন' : 'Clear History'}</span>`;
  }
  const globalSearchInput = document.getElementById('globalSearchInput');
  if (globalSearchInput) globalSearchInput.placeholder = t('searchPlaceholder');

  // Intro splash motto
  const introMottoEl = document.querySelector('.intro-motto');
  if (introMottoEl) introMottoEl.textContent = t('introMotto');
  if (btnSkipIntro) btnSkipIntro.textContent = t('enterDashboard');

  // Sidebar navigation labels
  const navMap = {
    overview: 'navDashboard',
    parcels: 'navParcels',
    integrity: 'navIntegrity',
    'double-selling': 'navDoubleSelling',
    'rapid-transfers': 'navRapidTransfers',
    reconciliation: 'navReconciliation',
    cases: 'navCases',
    methodology: 'navMethodology',
    about: 'navAbout'
  };

  if (sidebarNav) {
    const buttons = sidebarNav.querySelectorAll('.sidebar-btn');
    buttons.forEach(btn => {
      const tab = btn.getAttribute('data-tab');
      const labelSpan = btn.querySelector('.sidebar-btn-label');
      if (tab && labelSpan && navMap[tab]) {
        labelSpan.textContent = t(navMap[tab]);
      }
    });
  }

  // Sidebar footer controls
  if (collapseToggleLabel) {
    collapseToggleLabel.textContent = ui.isSidebarCollapsed ? t('maximizeSidebar') : t('minimizeSidebar');
  }

  const btnClearHistorySidebar = document.getElementById('btnClearHistoryBtnSidebar');
  if (btnClearHistorySidebar) {
    const lbl = btnClearHistorySidebar.querySelector('.sidebar-control-label');
    if (lbl) lbl.textContent = lang === 'bn' ? 'ইতিহাস মুছুন' : 'Clear History';
  }
  const btnClearUploadedDocs = document.getElementById('btnClearUploadedDocs');
  if (btnClearUploadedDocs) {
    const lbl = btnClearUploadedDocs.querySelector('.sidebar-control-label');
    if (lbl) lbl.textContent = lang === 'bn' ? 'সব আপলোড মুছুন' : 'Clear Uploaded PDFs';
  }

  // Sidebar brand subtitle
  const sidebarBrandSub = document.getElementById('sidebarBrandSub');
  if (sidebarBrandSub) sidebarBrandSub.textContent = t('brandSub');

  // Topbar badge
  const topbarBadgeFull = document.getElementById('topbarBadgeFull');
  if (topbarBadgeFull) topbarBadgeFull.textContent = t('demoBadge');
  const topbarBadgeShort = document.getElementById('topbarBadgeShort');
  if (topbarBadgeShort) topbarBadgeShort.textContent = t('demoBadgeShort');

  // Fixed footer status bar
  const footerBrand = document.getElementById('footerBrand');
  if (footerBrand) footerBrand.textContent = t('footerBrand');

  // Document title and root lang
  document.documentElement.lang = lang;
  document.title = lang === 'bn'
    ? 'LandSentry — ভূমি জালিয়াতি ও দ্বৈত-বিক্রয় শনাক্তকরণ ব্যবস্থা | ল্যান্ডটেক ২০২৬'
    : 'LandSentry — Land Fraud & Double-Selling Detection System | LandTech 2026';

  // Tooltips / title attributes
  const btnLangToggleEl = document.getElementById('btnLanguageToggle');
  if (btnLangToggleEl) {
    btnLangToggleEl.title = lang === 'bn' ? 'Switch to English' : 'ভাষা পরিবর্তন করুন / Switch Language';
  }
  const alertsBellBtnEl = document.getElementById('alertsBellBtn');
  if (alertsBellBtnEl) alertsBellBtnEl.title = t('navCases');
  const mobileMenuBtnEl = document.getElementById('mobileMenuBtn');
  if (mobileMenuBtnEl) mobileMenuBtnEl.title = lang === 'bn' ? 'মেনু খুলুন' : 'Open Navigation Menu';
  const btnSidebarCollapseEl = document.getElementById('btnSidebarCollapse');
  if (btnSidebarCollapseEl) btnSidebarCollapseEl.title = lang === 'bn' ? 'সাইডবার ছোট বা বড় করুন' : 'Minimize or Maximize Sidebar';
  const sidebarMobileCloseBtnEl = document.getElementById('sidebarMobileCloseBtn');
  if (sidebarMobileCloseBtnEl) sidebarMobileCloseBtnEl.title = lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close Menu';

  updateUserDisplay();
  if (ui.currentUser) {
    renderView();
  }
}

// Initial Boot
async function boot() {
  if (import.meta.env.MODE === 'demo') {
    ui.demo = true;
    // Role selection loads only the public example library.
    ui.currentUser = null;
  } else {
    const session = await request('session');
    if (session.success) {
      ui.currentUser = session.user;
      Object.assign(repo, session.state);
    }
  }
  try {
    if (!window.particlesInstance) {
      window.particlesInstance = new Particles('particlesCanvas', {
        particleCount: 85,
        speed: 0.35,
        moveParticlesOnHover: true,
        particleColors: ['#c8b48a', '#7f8c6a', '#f5f0e6']
      });
    }
  } catch (e) {
    console.warn('Particles initialization notice:', e);
  }
  initEvents();
  document.getElementById('loginLanguage')?.addEventListener('click',()=>{
    setLanguage(getLanguage()==='en'?'bn':'en');
    updateLanguageUI();
  });
  updateLanguageUI();
  wrapButtonTextNodes(document.body);
  setupButtonTextObserver();
  showSplashAnimation();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
