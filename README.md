# 🛡️ LandSentry — Every Transfer Under Watch

**An Explainable Land Fraud & Double-Selling Detection System**

**Event:** LandTech 2026 — LandTech Innovation Hackathon  
**Track:** Digital Land Records, Verification & Digitization  
**Selected Problem:** Fraud & Double-Selling Detection  
**Project Status:** Working Prototype — Round 2 (Finals)  
**Version:** 2.0.0

---

## 1. Project Overview

LandSentry is a browser-based land-record verification and risk-triage prototype designed to help identify suspicious land transactions and inconsistencies in land records in Bangladesh.

Land-related fraud can involve multiple registered deeds for the same parcel, altered document copies, suspiciously rapid ownership transfers, and discrepancies between Sub-Registry registration records and AC Land mutation records.

LandSentry brings these checks together in one interface. It evaluates synthetic land-record data, generates an explainable risk score, presents the evidence behind each alert, and supports human review through a case-management workflow.

**Our goal is not to replace government authorities or make legal ownership decisions. Our goal is to help reviewers identify records that may require further verification.**

## 2. Problem Statement

**Fraud & Double-Selling Detection**

LandSentry addresses the challenge of detecting:

- Possible double-selling of the same land parcel to different buyers.
- Document alterations identified through cryptographic hash comparison.
- Suspiciously rapid sequences of ownership transfers.
- Inconsistencies between Sub-Registry deed records and AC Land mutation records.
- Missing or inconsistent information across historical survey records.

The project is designed around the Bangladesh land administration context, including the relationship between registered deeds, khatian/porcha records, mutation records, and historical survey generations such as CS, SA, RS, and BS.

## 3. Key Features

### Risk Monitoring Dashboard

- Displays parcel and deed statistics.
- Highlights open alerts and high-risk cases.
- Provides recent alerts and a local audit trail.

### Parcel & Record Explorer

- Searches and filters synthetic land parcels.
- Presents historical survey information across CS, SA, RS, and BS.
- Highlights relevant record inconsistencies for review.

### Document Integrity Verification

- Computes SHA-256 fingerprints using the browser's Web Crypto API.
- Compares observed document fingerprints with stored reference fingerprints.
- Demonstrates document-tampering detection using controlled prototype scenarios.

### Double-Selling Detection

- Identifies multiple active registered deeds associated with the same synthetic parcel key and different buyer aliases.
- Displays the records that triggered the alert.

### Rapid Transfer Analysis

- Analyzes ownership-transfer timelines.
- Supports configurable transfer-count and time-window thresholds.
- Uses three transfers within 90 days as the default prototype threshold.

### Registration–Mutation Reconciliation

- Compares relevant Sub-Registry and AC Land records.
- Flags buyer-alias conflicts, area discrepancies, missing mutation records, and recorded objections.

### Explainable Risk Scoring

- Assigns weighted scores to triggered rules.
- Shows the evidence associated with each triggered rule.
- Categorizes cases into Low, Medium, and High severity.

### Case Review & Audit

- Supports case-status updates and reviewer notes.
- Provides simulated reviewer roles.
- Maintains a browser-local audit trail of supported actions.

### Data Export & Demonstration Scenarios

- Loads predefined synthetic demonstration scenarios.
- Supports JSON and CSV exports of supported records.
- Includes a reset option for restoring the demonstration dataset.

### Bilingual Interface

- Provides English and Bangla interface translations.
- Includes light and dark visual themes.

## 4. Explainable Risk Assessment

LandSentry uses a deterministic, rule-based risk engine rather than a trained machine-learning model.

The total score is calculated as:

`Risk Score = min(100, sum of triggered rule weights)`

| Detection rule                    | Weight |
| --------------------------------- | -----: |
| Possible double-selling           |    +40 |
| Seller–owner chain break          |    +30 |
| Document integrity mismatch       |    +25 |
| Registration–mutation discrepancy |    +20 |
| Rapid succession transfers        |    +15 |
| Missing or inconsistent fields    |    +10 |

### Severity Classification

| Score  | Severity | Suggested action                        |
| ------ | -------- | --------------------------------------- |
| 0–29   | Low      | Routine monitoring                      |
| 30–59  | Medium   | Further administrative verification     |
| 60–100 | High     | Priority review by relevant authorities |

The scoring thresholds and weights are prototype settings, not official government standards. A high score indicates that a case warrants closer review; it does not prove fraud, forgery, or legal ownership.

## 5. How It Works

1. **Record intake:** The reviewer works with supported documents and the prototype's available record data.
2. **File validation:** Supported uploaded files undergo extension, size, and file-signature checks.
3. **Integrity checking:** The application computes a SHA-256 fingerprint where supported.
4. **Rule evaluation:** The risk engine checks for double-selling, seller–owner chain breaks, integrity mismatches, rapid transfers, registration–mutation discrepancies, and missing or inconsistent fields.
5. **Risk scoring:** Triggered rule weights are combined into a score capped at 100.
6. **Human review:** The reviewer examines the evidence, updates the case status, and records notes where supported.

The current PDF text-extraction workflow processes text-based PDFs. Image-only scanned PDFs without an extractable text layer are not supported by the current extraction implementation.

## 6. Technology Stack

LandSentry is engineered with a lean, offline-capable stack: **modular JavaScript, Vite, browser Web Crypto API**. No application data ever leaves the browser — the system font stack (Inter / system-ui / sans-serif) is used by default, requiring no external requests.

- **Core Architecture:** Modular JavaScript (standard browser-native ES modules, zero runtime framework dependencies).
- **Build Tool & Dev Server:** Vite (fast modern bundler and development server).
- **Cryptographic Fingerprinting:** Browser Web Crypto API (`crypto.subtle.digest` SHA-256 hash computation).
- **Document Processing:** In-browser binary magic bytes validation (`%PDF-`), client-side PDF text-layer extraction, and zero-network parsing (fully built-in reader — no external library dependency).
- **Persistence Layer:** Browser LocalStorage accessed via reactive Repository Pattern (`LandRepository`).
- **Styling & Design System:** Custom responsive Vanilla CSS design system with CSS custom properties (Dark & Light theme support, fluid typography, bento grid layout, and tactile micro-interactions).
- **Testing & Quality Assurance:** Offline Node.js acceptance test suite verifying sample PDF intake, risk rule scoring, and non-goals compliance.
- **Version Control:** Git and GitHub.

The prototype performs its core risk evaluation locally in the browser with no server-side processing — all computation, storage, and document validation runs client-side.

## 7. Getting Started

### Prerequisites

Install:

- Node.js with npm.
- Git, if you plan to clone and contribute to the repository.
- A modern web browser.

### Installation

Clone the repository:

```bash
git clone https://github.com/wasifatin/landsentry-landtech-2026.git
```

Open the project directory:

```bash
cd landsentry-landtech-2026
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL printed by Vite in your terminal, commonly:

`http://localhost:5173`

### Build and Test

Create a production build:

```bash
npm run build
```

Run the available acceptance tests:

```bash
npm test
```

`npm test` executes the offline acceptance test suite (`tests/acceptance_tests.js`) in Node.js. It dynamically parses and imports all five official LandTech sample land files (`1_HIGH_RISK_land_file.pdf`, `2_JUST_MEDIUM_RISK_land_file.pdf`, `3_MEDIUM_RISK_land_file.pdf`, `4_LOW_RISK_land_file.pdf`, and `Clean_Risk_Free_Land_File.pdf`) using simulated browser array buffers, strictly asserting the exact benchmark scores (100, 30, 55, 10, 0), severities (`HIGH`, `MEDIUM`, `MEDIUM`, `LOW`, `LOW`), finals rules (`SELLER_NOT_OWNER`, forked chain `DOUBLE_SELLING`), and statutory non-goals compliance.

Preview the production build:

```bash
npm run preview
```

Run these commands from the directory containing `package.json`. A successful build or test run should be verified in your own environment before reporting it as successful.

## 8. Repository Structure

```text
landsentry-landtech-2026/
├── public/
│   └── assets/
│       └── landsentry_logo.jpg
├── src/
│   ├── assets/
│   │   └── landsentry_logo.jpg
│   ├── data/
│   │   └── seedData.js
│   ├── i18n/
│   │   └── translations.js
│   ├── repository/
│   │   ├── fileValidator.js
│   │   ├── pdfIngest.js
│   │   └── storage.js
│   ├── rules/
│   │   └── riskEngine.js
│   ├── app.js
│   ├── signin.js
│   └── index.css
├── tests/
│   ├── acceptance_tests.js
│   └── test_sample_files.js
├── index.html
├── package.json
├── vite.config.js
├── .gitignore
└── README.md
```

This structure describes the main files in the current prototype; minor differences may exist in the final repository.

## 9. Data Sources, Privacy & Security

LandSentry follows the LandTech 2026 Rule Book's data and security requirements.

- The demonstration dataset uses synthetic, fictional records created for the prototype.
- The application must not be used to collect, display, or process real individuals' personal information or actual private land records for this hackathon.
- No scraping, automated querying, or bulk downloading from government portals is performed.
- The prototype does not connect to live government land-record systems.
- Hash comparisons use stored reference fingerprints and are demonstrated with controlled test scenarios.
- Browser-local processing is used for the core risk evaluation; uploaded information is not intentionally sent to a LandSentry backend.
- Browser storage is not equivalent to a secure production database and must not be treated as one.

**Data source:** Self-generated synthetic demonstration data included in the project source code. No live government database or private real-world land-record dataset is used.

Any external library or asset included in the project should be credited below with its source and applicable licence.

## 10. Simulated Reviewer Roles & Authentication

LandSentry simulates role-based land administration workflows for demonstration and verification purposes:

- **Sub-Registrar:** Username `sub_registrar` | Password `123456789` (Deed registration verification, transfer recording, and double-selling escalation).
- **AC Land Officer:** Username `ac_land_officer` | Password `123456789` (Mutation review, khatian field reconciliation, and objection logging).
- **Land Auditor:** Username `land_auditor` | Password `123456789` (System-wide risk oversight, case auditing, and rule weight calibration).
## 11. Limitations & Future Improvements

The current version is a demonstration prototype, not a production-ready government platform.

Known limitations include:

- Risk scores are generated by predefined rules and weights rather than a trained fraud-detection model.
- PDF text extraction does not support image-only scanned PDFs without a text layer.
- Reference fingerprint matching is meaningful only when a trusted reference fingerprint is available.
- The application uses synthetic records and does not verify ownership against live official registries.
- Browser-local storage is not designed for secure multi-user production workflows.
- Role switching and review workflows are prototype simulations, not verified government authentication or authorization.
- A hash match confirms byte-level consistency with a reference, not the authenticity or legal validity of the underlying document.

Potential future improvements include Bangla OCR, authenticated multi-user access, secure server-side audit records, authorized registry integration, and additional validation workflows, subject to legal authorization and privacy safeguards.

## 12. Demo & Submission Links

- **GitHub Repository:** https://github.com/wasifatin/landsentry-landtech-2026
- **Sample Documents:** [https://drive.google.com/drive/folders/1L5jcUGbdnSdoDqVrZSYfyJjhzVLw22xF?usp=sharing](https://drive.google.com/drive/folders/1L5jcUGbdnSdoDqVrZSYfyJjhzVLw22xF?usp=sharing)
- **Live Demo:** https://landsentry-codeinfernox.vercel.app/
- **Demo Video:** https://youtu.be/rCt7hB3wqVk
- **Slide Deck:** https://docs.google.com/presentation/d/1WVaP81iLJuFjCAZW0234BoIIzMyhJCIk/edit?usp=sharing&ouid=113184047444315886733&rtpof=true&sd=true
- **Concept Note:** https://drive.google.com/file/d/1P040ITRUv-OvSJV8vtP6htcn7PTLByWh/view?usp=sharing
- **Hackathon:** LandTech 2026 — Daffodil International University


## 13. Team & Mentors

- **Team Name:** Code Inferno X
- **Student 1 / Team Leader:** Fatin Sharhad
- **Student 2:** Md. Tanvir Hossain
- **Faculty Mentor:** Md. Abdullah-Al-Kafi
- **Industry Mentor:** Farvez Rakib



## 14. Development History & Round Updates

This repository retains its complete Git history.

### Round 1 — Initial Submission 

- Core LandSentry architecture, synthetic demonstration dataset (Scenarios A–F), and offline privacy sandbox.
- Deterministic 5-rule explainable risk engine with configurable triage weights and PRD acceptance tests (AT-01 to AT-12).
- Cryptographic SHA-256 document fingerprinting and Sub-Registry vs. AC Land record reconciliation.
- Bilingual interface (English / Bangla), customizable reviewer roles, and local audit logging.

### Round 2 — Finals Enhancements 

Following Round 1 qualification (Rank 5), the team added these features:

1. **Registry Variance Analysis (Tamper Diff Panel):**
   - **Deed Field Intake:** Extended PDF parser to ingest optional rows `Consideration Amount (BDT)` and `Boundary (East|West|North|South)`.
   - **Baseline & Diff Tracking:** Automatically archives the initial intake of a parcel key + deed number as a persistent `registryBaseline`. Subsequent uploads compare against this anchor to compute `tamperDiff` records without overwriting baseline truth.
   - **Visual Diff Interface:** Embedded interactive comparison tables across the Upload Banner, Case Detail modal, and Document Integrity screens with highlighted discrepancies and one-line explainability guidance.

2. **Sixth Deterministic Risk Rule — `SELLER_NOT_OWNER` (+30 Weight):**
   - **Chain-of-Custody Validation:** Chronologically walks transfer events for a parcel to confirm that each seller matches the preceding registered buyer, flagging ownership breaks.
   - **Governance & Traceability:** Integrated with Methodology weight sliders, CSV/JSON exports, bilingual i18n, and mandatory human-review caveats for unmodeled inheritance or power-of-attorney cases.

3. **Universal Interactive Micro-Transitions:**
   - Standardized smooth `0.28s cubic-bezier(0.4, 0, 0.2, 1)` transitions, hover elevations (`translateY(-2px)`), subtle shadows, and active press states across buttons and interactive controls.

4. **Adaptive Cross-Device Responsiveness:**
   - Full layout optimization across mobile, tablet, and desktop viewports (320px–1440px+), featuring a collapsible mobile drawer navigation, responsive bento grids, and horizontally scrollable data tables.

5. **Dynamic Dashboard KPIs, Reactive Progress Meters & Priority Triage:**
   - **Interactive Card Surface:** Bento KPI cards support direct click navigation with hover elevation and keyboard focus states.
   - **Dynamic Geographic Counts:** Replaced static strings (such as "4 Demo Mouzas" and "100% Synthetic") with dynamic computations for active mouzas, registered volume records, and clean-state summaries based on ingested records.
   - **Reactive Health & Risk Meters:** Fully functional, real-time progress meters dynamically recalculate upon PDF intake or record deletion (Verified Clean %, Deed Reconciliation %, Flagged Review %, and Critical Escalation Ratio).
   - **One-Click Triage Prioritization:** Card 4's "Prioritize ➔" button navigates directly to Case Management with an active High-Risk (Score ≥ 60) filter chip applied.

6. **Repository Cleanliness, Pure ES Modules & Automated Ingestion Acceptance Test Suite:**
   - **Architecture Cleanup:** Removed unused TypeScript compiler definitions, React wrappers, and third-party icon libraries in favor of native browser ES modules and standard Vite configuration (`npm run build`).
   - **Dynamic Sample PDF Ingestion Test Suite:** Updated `tests/acceptance_tests.js` to dynamically parse and ingest all 5 official LandTech sample land files directly via simulated browser array buffers.
   - **Strict Score & Severity Assertions:** Programmatically asserts exact expected risk scores (100, 30, 55, 10, 0) and severities, plus advanced finals cases.
   - **Brand Harmonization & Legal Safeguards:** Renamed package to `landsentry`, purged legacy logos and deprecated hackathon tags, and automated verification of strict non-goals phrasing ("flagged for review", zero remote telemetry).

## 15. Open-Source Dependencies & Licenses

- Vite: https://vite.dev/ (MIT)
- PDF.js: https://mozilla.github.io/pdf.js/ (Apache 2.0)

The project uses the dependencies declared in `package.json`. Refer to each dependency's official license and include any additional third-party assets or libraries used in the finished repository.

**Project License:** MIT License

Copyright (c) 2026 Team Code Inferno X

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## 16. AI Tools Disclosure

In accordance with LandTech 2026 Hackathon competition rules, team Code Inferno X discloses the use of AI assistance (LLM coding assistants) for code scaffolding, synthetic data structuring, test scenario verification, and bilingual translation drafting. All domain architectures, deterministic rules formulas, cryptographic hash logic, and legal non-goals safeguards were conceived, verified, and directed by the human team members.

## 17. Disclaimer

LandSentry is an educational and hackathon demonstration prototype. It is not an official government land registry, legal ownership verification service, or fraud adjudication system.

Risk indicators are advisory signals for further investigation. They must not be treated as proof of fraud, forgery, guilt, or legal title. Any real-world deployment would require appropriate legal review, security controls, verified data, and authorization from relevant authorities.

---

**LandSentry — Every Transfer Under Watch**  
_Supporting transparent, explainable, and responsible land-record review in Bangladesh._
