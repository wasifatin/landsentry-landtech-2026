import { getLanguage } from '../i18n/translations.js';
import { tabContainer, pageTitle, pageSubtitle } from './context.js';

export function renderAboutSection() {
  const pageTitle = document.getElementById('pageTitle');
  const pageSubtitle = document.getElementById('pageSubtitle');
  const trackLabel = document.getElementById('headerTrackLabel');

  if (pageTitle) {
    pageTitle.textContent = getLanguage() === 'bn' ? 'ল্যান্ডসেন্ট্রি ও ডেভেলপার পরিচিতি' : 'About LandSentry & Core Developers';
  }
  if (pageSubtitle) {
    pageSubtitle.textContent = getLanguage() === 'bn'
      ? 'সিস্টেমের রূপকল্প, প্রাতিষ্ঠানিক লক্ষ্য এবং প্ল্যাটফর্মটির প্রকৌশলী দল'
      : 'Institutional verification vision, core objectives, and platform engineering team';
  }
  if (trackLabel) {
    trackLabel.textContent = 'Platform Architecture / System Integrity & Developers';
  }

  const fatinMail = ['fatinsharhadofficial2005', 'gmail.com'].join(String.fromCharCode(64));
  const tanvirMail = ['tanvir088033', 'gmail.com'].join(String.fromCharCode(64));

  tabContainer.innerHTML = `
    <!-- 1. ABOUT SUBSECTION: PLATFORM MISSION & VISION -->
    <div class="about-hero-panel">
      <div class="about-hero-badge">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span>About LandSentry</span>
      </div>

      <h2 class="about-hero-title">
        Intelligent Land Record Verification & Fraud Detection System
      </h2>

      <div class="about-paragraphs-wrapper">
        <p class="about-paragraph">
          <strong>LandSentry</strong> is an intelligent land record verification and fraud detection platform designed to strengthen transparency, integrity, and trust in land administration.
        </p>
        <p class="about-paragraph">
          Developed as a solution for modern land management challenges, LandSentry focuses on identifying suspicious land transactions, detecting potential double-selling, verifying document integrity, monitoring rapid ownership transfers, and reconciling discrepancies across multiple land registries.
        </p>
        <p class="about-paragraph">
          By combining structured data analysis, automated verification mechanisms, and human-assisted review, the platform helps authorized officials identify potential irregularities more efficiently and make informed decisions.
        </p>
        <p class="about-paragraph">
          Our vision is to contribute to a more secure, transparent, and accountable land management ecosystem where every record matters and every transfer deserves verification.
        </p>
      </div>

      <!-- Core Architectural Pillars -->
      <div class="about-pillars-grid">
        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Balance Scale (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="3" x2="12" y2="20" />
              <line x1="8" y1="20" x2="16" y2="20" />
              <path d="M5 9l-2 5a4 4 0 0 0 8 0L9 9" />
              <path d="M19 9l-2 5a4 4 0 0 0 8 0l-2-5" />
              <line x1="5" y1="9" x2="19" y2="9" />
            </svg>
          </div>
          <div class="about-pillar-title">Transparency & Trust</div>
          <div class="about-pillar-desc">Strengthening institutional governance with deterministic rule engines and statutory advisory triage signals.</div>
        </div>

        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Refresh / Sync (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
          </div>
          <div class="about-pillar-title">Multi-Registry Reconciliation</div>
          <div class="about-pillar-desc">Reconciling Sub-Registry registered deeds directly against AC Land Upazila mutation dockets in real-time.</div>
        </div>

        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Shield Lock (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <rect x="9" y="11" width="6" height="5" rx="1" />
              <path d="M10 11V9a2 2 0 0 1 4 0v2" />
            </svg>
          </div>
          <div class="about-pillar-title">Cryptographic Integrity</div>
          <div class="about-pillar-desc">Web Crypto SHA-256 digital fingerprinting detecting altered deed copies, doctored seals, and hash mismatches.</div>
        </div>

        <div class="about-pillar-card">
          <div class="about-pillar-icon-box">
            <!-- Dazzle Line: Zap / Lightning (https://www.svgrepo.com/collection/dazzle-line-icons/) -->
            <svg class="about-pillar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
          </div>
          <div class="about-pillar-title">Velocity & Conflict Radar</div>
          <div class="about-pillar-desc">Identifying rapid-succession sales within 90 days and detecting forked ownership chains before registration.</div>
        </div>
      </div>
    </div>

    <!-- 2. DEVELOPERS SUBSECTION: INTERACTIVE 3D FLIP CARDS -->
    <div class="developers-section-container">
      <div class="developers-section-header">
        <h2 class="developers-section-title">Developers</h2>
        <p class="developers-section-subtitle">
          Engineers and system architects behind the design and implementation of LandSentry
        </p>
      </div>

      <div class="developers-cards-grid">
        <!-- DEVELOPER 1: FATIN SHARHAD (LEAD DEVELOPER) -->
        <div class="dev-flip-card" tabindex="0">
          <div class="dev-flip-card-inner">
            <!-- Front Face: Photo, Name in bold and visible, Roleplay -->
            <div class="dev-flip-card-front">
              <div class="dev-photo-wrapper">
                <img src="./assets/fatin_sharhad.jpg" alt="Fatin Sharhad" class="dev-card-photo" onerror="this.onerror=null;this.src='./public/assets/fatin_sharhad.jpg'" />
                <div class="dev-photo-gradient"></div>
                <div class="dev-card-chip">Lead Developer</div>
              </div>
              <div class="dev-front-info">
                <h3 class="dev-name">Fatin Sharhad</h3>
                <div class="dev-role">Developer</div>
                <div class="dev-focus-track">Software Development · System Design</div>
                <a href="mailto:${fatinMail}" class="dev-front-email" data-email="${fatinMail}" title="Email: ${fatinMail}">
                  <!-- Dazzle Line: Mail Alt 533194 -->
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span>${fatinMail}</span>
                </a>
                <div class="dev-flip-prompt">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"/>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                  </svg>
                  <span>Hover to flip for bio & contact</span>
                </div>
              </div>
            </div>

            <!-- Back Face: Flipped on hover, shows About Us quote & Clickable Contact Icons -->
            <div class="dev-flip-card-back">
              <div class="dev-back-header">
                <div class="dev-back-avatar-ring">
                  <img src="./assets/fatin_sharhad.jpg" alt="Fatin Sharhad" class="dev-back-avatar" onerror="this.onerror=null;this.src='./public/assets/fatin_sharhad.jpg'" />
                </div>
                <h3 class="dev-back-name">Fatin Sharhad</h3>
                <div class="dev-back-role">Developer</div>
                <div class="dev-back-track">Software Development · System Design</div>
              </div>

              <div class="dev-back-divider"></div>

              <div class="dev-quote-box">
                <svg class="dev-quote-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/>
                </svg>
                <p class="dev-quote-text">
                  "Passionate about software engineering, problem-solving, and intelligent technologies, contributing to the development and implementation"
                </p>
              </div>

              <div class="dev-social-section">
                <div class="dev-social-label">Connect Directly</div>
                <div class="dev-social-icons">
                  <!-- Facebook -->
                  <a href="https://www.facebook.com/wasi.fatin" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-fb" title="Facebook Profile">
                    <svg viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  </a>
                  <!-- LinkedIn -->
                  <a href="https://www.linkedin.com/in/fatinsharhad/" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-li" title="LinkedIn Profile">
                    <svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
                  </a>
                  <!-- GitHub -->
                  <a href="https://github.com/wasifatin" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-gh" title="GitHub Profile">
                    <svg viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
                  </a>
                  <!-- Mail (Dazzle Line: Mail Alt 533194) -->
                  <a href="mailto:${fatinMail}" class="dev-social-btn dev-btn-mail" data-email="${fatinMail}" title="Email: ${fatinMail}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                      <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                    </svg>
                  </a>
                </div>

                <!-- Direct Email Link Badge -->
                <a href="mailto:${fatinMail}" class="dev-email-badge" data-email="${fatinMail}" title="Send email to ${fatinMail}">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span class="dev-email-text">${fatinMail}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <!-- DEVELOPER 2: MD. TANVIR HOSSAIN (TECHNICAL DEVELOPER) -->
        <div class="dev-flip-card" tabindex="0">
          <div class="dev-flip-card-inner">
            <!-- Front Face: Photo, Name in bold and visible, Roleplay -->
            <div class="dev-flip-card-front">
              <div class="dev-photo-wrapper">
                <img src="./assets/tanvir_hossain.jpg" alt="Md. Tanvir Hossain" class="dev-card-photo" onerror="this.onerror=null;this.src='./public/assets/tanvir_hossain.jpg'" />
                <div class="dev-photo-gradient"></div>
                <div class="dev-card-chip">Technical Developer</div>
              </div>
              <div class="dev-front-info">
                <h3 class="dev-name">Md. Tanvir Hossain</h3>
                <div class="dev-role">Developer</div>
                <div class="dev-focus-track">Software Development · Technical Implementation</div>
                <a href="mailto:${tanvirMail}" class="dev-front-email" data-email="${tanvirMail}" title="Email: ${tanvirMail}">
                  <!-- Dazzle Line: Mail Alt 533194 -->
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span>${tanvirMail}</span>
                </a>
                <div class="dev-flip-prompt">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="23 4 23 10 17 10"/>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                  </svg>
                  <span>Hover to flip for bio & contact</span>
                </div>
              </div>
            </div>

            <!-- Back Face: Flipped on hover, shows About Us quote & Clickable Contact Icons -->
            <div class="dev-flip-card-back">
              <div class="dev-back-header">
                <div class="dev-back-avatar-ring">
                  <img src="./assets/tanvir_hossain.jpg" alt="Md. Tanvir Hossain" class="dev-back-avatar" onerror="this.onerror=null;this.src='./public/assets/tanvir_hossain.jpg'" />
                </div>
                <h3 class="dev-back-name">Md. Tanvir Hossain</h3>
                <div class="dev-back-role">Developer</div>
                <div class="dev-back-track">Software Development · Technical Implementation</div>
              </div>

              <div class="dev-back-divider"></div>

              <div class="dev-quote-box">
                <svg class="dev-quote-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/>
                </svg>
                <p class="dev-quote-text">
                  "Contributing to the technical development of LandSentry, working toward building a practical and reliable solution for land record verification and fraud detection."
                </p>
              </div>

              <div class="dev-social-section">
                <div class="dev-social-label">Connect Directly</div>
                <div class="dev-social-icons">
                  <!-- Facebook -->
                  <a href="https://www.facebook.com/profile.php?id=100056908245917" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-fb" title="Facebook Profile">
                    <svg viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  </a>
                  <!-- Instagram -->
                  <a href="https://www.instagram.com/tan.vir_uke" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-ig" title="Instagram Profile">
                    <svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                  </a>
                  <!-- LinkedIn -->
                  <a href="https://www.linkedin.com/in/md-tanvir-hossain-48554b298/" target="_blank" rel="noopener noreferrer" class="dev-social-btn dev-btn-li" title="LinkedIn Profile">
                    <svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
                  </a>
                  <!-- Mail (Dazzle Line: Mail Alt 533194) -->
                  <a href="mailto:${tanvirMail}" class="dev-social-btn dev-btn-mail" data-email="${tanvirMail}" title="Email: ${tanvirMail}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                      <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                    </svg>
                  </a>
                </div>

                <!-- Direct Email Link Badge -->
                <a href="mailto:${tanvirMail}" class="dev-email-badge" data-email="${tanvirMail}" title="Send email to ${tanvirMail}">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="dazzle-line-svg">
                    <path d="M4 7.00005L10.94 11.55C11.5867 11.9811 12.4133 11.9811 13.06 11.55L20 7.00005M5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19Z"/>
                  </svg>
                  <span class="dev-email-text">${tanvirMail}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Attach touch/click flip toggle behavior for mobile
  document.querySelectorAll('.dev-flip-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      card.classList.toggle('flipped');
    });
  });

  // Attach clipboard copy helper for mail links
  document.querySelectorAll('.dev-email-badge, .dev-front-email, .dev-btn-mail').forEach(el => {
    el.addEventListener('click', () => {
      const email = el.getAttribute('data-email') || el.getAttribute('href').replace('mailto:', '');
      if (email && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(() => {});
      }
    });
  });
}
