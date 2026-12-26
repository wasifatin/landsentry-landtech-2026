# LandSentry — Every Transfer Under Watch

**LandTech 2026 Hackathon · Round 2 finalist · Team Code Inferno X · v2.0.0**

Digital Land Records, Verification & Digitization · Daffodil International University

LandSentry helps land officers in Bangladesh spot competing sales and discrepancies between registered deeds and mutation records. Each alert shows the transactions, documents and rules behind its score so a reviewer can decide what to investigate.

[Open the live demo](https://landsentrywasifatin.vercel.app/) · [Watch the walkthrough](https://youtu.be/rCt7hB3wqVk) · [View the slides](https://docs.google.com/presentation/d/1WVaP81iLJuFjCAZW0234BoIIzMyhJCIk/edit?usp=sharing&ouid=113184047444315886733&rtpof=true&sd=true) · [Read the concept note](https://drive.google.com/file/d/1P040ITRUv-OvSJV8vtP6htcn7PTLByWh/view?usp=sharing)

> **Use synthetic records only.** The public sign-in screen selects a role. Its prefilled credentials are public and provide no access to the local SQLite service. Refreshing restores the examples and discards temporary changes. LandSentry has no connection to a government registry. A risk score cannot establish fraud, document authenticity or legal ownership.

## Try the demo

1. Select a reviewer role and sign in with the prefilled details. The dashboard opens with 17 example PDFs and 14 preloaded parcels. File 15 waits for OCR review before import.
2. Choose **Phase 2 → 8 · Competing sales**. Follow the branches from one seller to two buyers. Compare the result with **9 · Sequential resale**.
3. Open **7A · Original copy**, then review **7B · Revised copy**. The amount changes from BDT 2,450,000 to BDT 3,850,000 and the eastern boundary changes from Lane 4 to Plot 999.
4. Switch between English and বাংলা and download the case report before refreshing.

[Download all 17 examples](https://landsentrywasifatin.vercel.app/samples/LandSentry-examples.zip) · [Browse individual PDFs](demo-examples)

The dev server and production build generate the ZIP from the listed PDFs in `demo-examples/`. Restart the dev server after replacing a file.

### Seven additional Phase 2 demonstrations

| File | Demonstration | Expected outcome with default settings |
| --- | --- | --- |
| [10](demo-examples/10_PARTIAL_SALES_land_file.pdf) | Two five-decimal sales out of ten | 0 points. Open the parcel to see each buyer’s balance. |
| [11](demo-examples/11_EXCESS_SALE_land_file.pdf) | Six decimals sold, then five more out of ten | 70 points for competing sales and insufficient remaining area. |
| [12](demo-examples/12_SAME_DAY_land_file.pdf) | Two transfers on one day with no sequence | 0 points and a manual review request. The owner stays unconfirmed. |
| [13](demo-examples/13_INHERITANCE_land_file.pdf) | Inheritance claim | Verify succession and shares manually. |
| [14](demo-examples/14_POWER_OF_ATTORNEY_land_file.pdf) | Representative acting for an owner | Verify the instrument and scope of authority manually. |
| [15](demo-examples/15_BANGLA_SCAN_land_file.pdf) | Image-only Bangla deed | Inspect recognized fields against the PDF before saving. |
| [16](demo-examples/16_DUPLICATE_COPY_land_file.pdf) | Byte-identical copy of file 9 | No extra sale, version or parcel. |

## How LandSentry assesses risk

LandSentry groups records by parcel, compares deeds with mutation records and follows the transfer history. It adds each triggered rule’s weight once and caps the total at 100. The score sets review priority. It is not a probability.

| Rule | What prompts review | Default points |
| --- | --- | ---: |
| Competing sales | Registered sales suggest overlapping claims by different buyers | 40 |
| Seller balance exceeded | The seller has insufficient recorded area for the transfer | 30 |
| Document discrepancy | Hashes, recorded areas or fields in different copies disagree | 25 |
| Registration–mutation discrepancy | The mutation is missing, disputed or inconsistent with the deed | 20 |
| Rapid transfers | At least three transfers occur within 90 days | 15 |
| Missing or inconsistent fields | Key details are missing or survey records disagree | 10 |

**Low (0–29)** calls for routine monitoring. **Medium (30–59)** calls for additional verification. **High (60–100)** calls for priority review. For example, competing sales and a broken ownership chain produce a score of **70** at the default weights.

**Review flags are independent of the total.** File 7B scores 25 yet flags a printed hash mismatch. When compared with 7A, it also highlights changes to the amount and boundaries. A zero-point review request is possible when evidence is incomplete.

The first recorded seller starts with the declared parcel total. For a partial sale, enter the full area separately from the area sold. Each valid transfer debits the seller and credits the buyer. The calculation assumes a complete history and consistent party identifiers. It cannot identify physical overlap between two portions from area alone.

For same-day events, use documented registration sequence numbers. A complete set of distinct timestamps also establishes order. When neither is available, ownership inference stops for manual review. Inheritance, powers of attorney, court orders and complex ownership shares require human interpretation. When material evidence changes, a resolved case can reopen while retaining the earlier decision and notes.

## Import and verify documents

Select **Import PDF** for a supported land file or **Add record** for manual entry. The browser checks file type and size and computes a SHA-256 digest with the Web Crypto API. PDF.js renders scanned pages and Tesseract.js reads them using locally served English and Bangla language data.

- **File limits** are 15 MB per PDF and 10 pages per OCR job. For mixed text and scanned pages, select **Use OCR for partially scanned PDFs**.
- **Field review** is essential for names, dates, plot numbers and areas. The parser recognizes selected labels such as দাগ নম্বর, খতিয়ান নম্বর, দলিল নম্বর and নিবন্ধনের তারিখ. A registration date and explicit deed status are required for PDF scoring.
- **Document comparison** uses the first upload of each deed as an unverified baseline. The uploaded file’s digest is separate from hashes printed inside the document. Matching printed values do not authenticate the file.

## Run locally

Use Node.js 22.13 or later, npm and a modern browser. The local edition adds authenticated accounts, a shared SQLite database and reviewer history.

```sh
git clone https://github.com/wasifatin/landsentry-landtech-2026.git
cd landsentry-landtech-2026
npm ci
npm run accounts
npm run dev
```

Save the generated passwords when they appear. Running `npm run accounts` again creates missing accounts only. Open the address Vite prints, normally [127.0.0.1:5173](http://127.0.0.1:5173).

| Local role | Username | Additional permissions |
| --- | --- | --- |
| Sub-Registrar | `sub_registrar` | Enter deeds and upload documents |
| AC Land Officer | `ac_land_officer` | Enter records and upload documents for reconciliation |
| Land Auditor | `land_auditor` | Manage scoring, import backups, remove records and reopen examples |

All three roles can review cases, record decisions and rerun checks. In the local edition, selecting an example case opens an isolated workspace. Choose **Return to saved records** before entering records you want to keep.

### Storage and migration

The local service stores parsed fields, hashes, file metadata and full revisions in `~/.landsentry.sqlite`. Original PDF bytes stay in the browser. Earlier revisions can retain records removed from the current view. Stop the server before backing up the database. To use another database, set `LANDSENTRY_DB` to the same absolute path during account setup and startup. Keep the database outside the web root.

To migrate an earlier browser installation, use its original profile, protocol, hostname and port. Browsers treat `localhost` and `127.0.0.1` as separate storage locations.

1. Sign in as **Land Auditor** and open **Rules & settings**.
2. Choose **Read this browser** or **Open backup** for a JSON export up to 10 MB.
3. Check the counts and select **Download backup** to preserve a separate copy.
4. Select **Import into SQLite** and verify the records under **Land records**.

The importer leaves browser storage intact. It rejects the entire import if it finds duplicate IDs, conflicting parcel keys or missing parcel links. Use a separate empty database for conflicting snapshots. Numerical settings transfer only into an empty parcel database. Local account permissions remain unchanged.

## Build, test and deploy

| Command | Purpose |
| --- | --- |
| `npm test` | Run regression tests and score the bundled Phase 1 and advanced Phase 2 cases |
| `npm run test:browser` | Exercise the local development server in Edge with an isolated database |
| `npm run build` then `npm run preview` | Preview the local edition with the Node.js API |
| `npm run test:browser -- --preview` | Test the local production build after building it |
| `npm run test:ocr` | Compare 11 fields across five simulated OCR inputs in Edge |
| `npm run test:demo` | Build and test the static edition, including OCR and clearing records on reload |
| `npm run build:demo` | Generate the public Vercel site in `dist/` |

The browser tests use Microsoft Edge by default. Set `BROWSER_CHANNEL` to another installed Playwright Chromium channel if needed. The suite uses the bundled originals by default. Set `LANDSENTRY_SAMPLES` to test a different Phase 1 directory.

The [GitHub repository](https://github.com/wasifatin/landsentry-landtech-2026) is linked to Vercel. Pushes to `main` trigger the public build configured in [vercel.json](vercel.json). This build bundles the OCR worker, language models and fonts. It makes no calls to the local reviewer API. Deploying the authenticated edition would require a separate server with persistent storage.

## Team and mentors

| Role | Name |
| --- | --- |
| Team lead | Fatin Sharhad |
| Team member | Md. Tanvir Hossain |
| Faculty mentor | Md. Abdullah-Al-Kafi |
| Industry mentor | Farvez Rakib |

## Development history

### Round 1 — Initial submission

Team Code Inferno X introduced synthetic scenarios A–F, an offline review workspace and five configurable risk rules. The first submission included SHA-256 document comparison, Sub-Registry and AC Land reconciliation, simulated reviewer roles, local audit logging, English and Bangla interfaces, and acceptance tests AT-01 through AT-12.

### Round 2 — Finals enhancements

After placing fifth in Round 1, the team extended the prototype in six areas.

1. **Registry variance analysis.** The PDF parser added consideration amounts in BDT and all four property boundaries. The first implementation stored a baseline and displayed changes in the upload summary, document view and case details. Phase 1 later refined baseline handling for multiple deeds.
2. **Seller–owner checks.** The sixth rule, `SELLER_NOT_OWNER`, added 30 points by default for a break in the recorded ownership chain. The team included it in configurable scoring, exports and bilingual review guidance.
3. **Interaction design.** Buttons and controls gained consistent 280 ms transitions, hover feedback and pressed states.
4. **Responsive layouts.** A collapsible navigation drawer, responsive dashboard and horizontally scrollable tables supported phone, tablet and desktop layouts.
5. **Dashboard and prioritization.** Interactive cards replaced fixed geographic counts with values calculated from imported records. The original cards included reconciliation and risk meters and a shortcut to high-risk cases. Phase 2 simplified these cards.
6. **Architecture and acceptance tests.** The team removed unused framework wrappers and compiler dependencies, standardized on native JavaScript modules and Vite, consolidated branding, and added PDF score, severity and advisory-language checks.

#### Round 2, Phase 1 — Reliable records and risk decisions

1. **Deed history and ownership.** Repeat imports of an identical file no longer duplicate a deed. A revised deed updates the active records while preserving earlier versions. Each deed has its own comparison baseline. Conflicting ownership claims appear as disputed.
2. **Risk calculations.** The double-selling rule accounts for ordinary resales, reacquisition and partial transfers. The rapid-transfer view uses actual dates, configured thresholds and the linked case. Reconciliation pairs registrations and mutations by parcel and deed.
3. **Document checks.** The engine checks every linked fingerprint against the exact parcel identifier. It distinguishes the file digest from printed values and still flags conflicting areas when printed hashes match.
4. **Missing information.** Intake stopped generating registration dates, district names and khatian identifiers. Incomplete records receive warnings, and manual entry requires confirmation of registration.
5. **Case history.** New findings reopen resolved cases and record the reason in the audit trail. Repeating a check with unchanged evidence preserves the reviewer’s decision.
6. **Accounts and storage.** The local edition replaced shared passwords and browser-only persistence with a Node.js service, reviewer permissions and SQLite revisions. The service rejects stale writes and supports migration from earlier browser installations.

#### Round 2, Phase 2 — Investigation, presentation and bilingual design

1. **Investigation workspace.** A single case view brings together ownership branches, transfer dates, deed and mutation comparisons, document versions, rule evidence, decisions and notes.
2. **PDF reports.** Reviewers can export a case in the selected interface language. Image-based pages preserve Bangla text shaping. Source evidence may retain its original language.
3. **Scanned documents.** Local OCR added editable text review before import, with support for selected Bangla field labels, numerals and dates.
4. **One-click demonstrations.** Five in-memory scenarios let reviewers explore clean and disputed transactions without changing saved records.
5. **Interface and typography.** Shorter bilingual labels, Manrope and Noto Sans Bengali improve readability. The dashboard now emphasizes parcels, registered deeds, open cases and high-risk cases. Controls reflect the reviewer’s role.
6. **Frontend and build.** Feature modules in [src/frontend](src/frontend) separate navigation, intake, investigation, reporting and settings. A lockfile pins dependencies. Separate builds support the public demo and the authenticated local edition.

#### Finals update — Example library and sign-in

The public edition now fills in a separate example account for each role. The earlier scenario shortcuts were replaced with downloadable files processed by the same parser as uploads. The library started with five original Phase 1 PDFs and five six-page Phase 2 examples. The dashboard uses a compact mobile layout with revised Bangla labels and hover styles that keep text visible.

#### Finals follow-up — Ownership review and mobile investigations

Seven additional files exercise split and excess transfers, unknown registration order, authority documents, OCR and duplicate detection. Case views and reports highlight document changes separately from the numerical score. On small screens, the overview and case list show expandable evidence cards. Bangla labels now cover sign-in roles, manual entry, OCR progress, file checks and comparison fields. Names, identifiers and original source text are preserved.

## Finals verification

| Test | Recorded result |
| --- | --- |
| Original competition PDFs | 34 checks passed. The five scores matched 100, 30, 55, 10 and 0. |
| Combined PDF acceptance suite | 42 checks passed, including the seller mismatch and competing sales cases. |
| Regression and additional scenarios | 19 tests passed. The synthetic unexpected-seller and forked-chain PDFs scored 30 and 85. |
| Local development and preview | Edge passed navigation at 1366 and 390 pixels, sign-in, OCR correction, migration, reload and bilingual PDF export. |
| Public demo build | Edge passed case review, PDF export, synthetic intake, OCR and reset without a reviewer API. |

The [Phase 2 generator](tests/generate-phase2.js) creates fictional test records. Files 7A and 7B must be imported in that order to reproduce the field comparison. Run `node tests/generate-phase2.js --new` to rebuild examples 10–14 and 16. Use `node tests/ocr-benchmark.js --generate` for file 15.

### Simulated Bangla OCR benchmark

The [benchmark](tests/ocr-benchmark.js) compares the parcel key, deed number, date, seller, buyer, district, mouza, plot, khatian, area and deed status against known values after parsing and before manual edits. Each variant uses the same fictional record.

| Simulated input | Exact field matches | Fields requiring correction |
| --- | ---: | --- |
| Clean | 11/11 | None |
| Two-pixel blur | 10/11 | Parcel key |
| Four-degree skew | 10/11 | Deed number |
| English and Bangla labels | 11/11 | None |
| Overlapping stamp | 9/11 | Seller and buyer |

**51 of 55 fields matched (92.7%)** in this controlled run. Repeated variants of one layout cannot establish accuracy on real deeds. A reviewer must verify identifiers and names, even when the parser accepts them.

## Dependencies and licenses

| Component | License |
| --- | --- |
| Vite, pdf-lib and the English and Bangla `@tesseract.js-data` packages | MIT |
| PDF.js, Tesseract.js and Playwright Core | Apache-2.0 |
| Manrope and Noto Sans Bengali | SIL Open Font License 1.1 |

See [package.json](package.json) and [package-lock.json](package-lock.json) for the dependency list and installed versions.

## AI assistance

Team Code Inferno X used AI coding assistants for implementation, refactoring, synthetic test design, debugging, documentation and bilingual interface copy. The team is responsible for reviewing the implementation, domain assumptions and submission.

## Project license

MIT License

Copyright (c) 2026 Team Code Inferno X

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
