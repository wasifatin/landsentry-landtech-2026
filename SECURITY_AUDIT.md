# LandSentry: Pre-Submission Security Audit

**Project:** LandSentry v2.0.0 (LandTech 2026 Final) | **Audited:** November 2026 | **Code audited:** `LandSentry_Final_Entry_2.zip` (prototype folder)
**Test file:** `tests/security_audit.js` | **Run it:** `node tests/security_audit.js` (add `--json` to save results, `--strict` to also fail on MEDIUM)

---

## 1. Verdict in one paragraph

LandSentry has a **strong file-upload validator** and a clean codebase (no `eval`, no secrets, no runtime dependencies), but it has **one real HIGH finding: stored cross-site scripting (XSS)**. Text read from an uploaded PDF (buyer, seller, mutation fields, chain-of-title rows…) is placed into the page without escaping, so a crafted PDF can run JavaScript in the reviewer's browser. We reproduced this with the real code: **10 of 16 hostile PDF fields reached the page unescaped**, plus the uploaded file name. A tested fix (about 20 minutes) is included. After applying it, the same audit reports **no blocking findings**.

| | Before fix | After fix |
|---|---|---|
| PASS | 11 | 19 |
| FAIL | 11 | 3 (all need a decision from you: fonts, PDF.js integrity hash, CSP) |
| ACCEPTED demo limitations | 4 | 4 |
| Blocking (HIGH) | **1** (stored XSS) | 0 |
| Project tests (`npm test`) | 42 / 42 | 42 / 42 |

---

## 2. What was tested and how

| Part | What it does | Count |
|---|---|---|
| **1. Static review** | Reads the source for dangerous APIs, external calls, CSP, secrets/PII, dependencies, CSV export, plain-text credentials | 8 checks |
| **2. Dynamic tests** | Runs the real code against hostile input: 12 spoofed upload files, garbage / truncated PDFs, a decompression bomb, 300 000-character fields, corrupted `localStorage`, hostile data in the rule engine | 8 checks |
| **3. Stored-XSS test** | Builds a hostile "PDF" (13 fields carry a script payload), imports it through the real import code, then also appends a numbered payload to **every** stored text field. It then loads the real `app.js` in a fake browser and renders all 8 screens and every pop-up, and reports each payload that appears **unescaped** | 3 checks + CSV |

**Limits of this audit (please be honest about them):** it uses a fake browser (no real rendering, no CSS-based attacks), `npm audit` cannot run offline, the Vite advisory note is general, and nothing was deployed to a public server. It is a strong automated pre-check, not a penetration test.

---

## 3. Findings

Severity: **HIGH** = fix before submission. **MEDIUM** = fix if time allows. **LOW** = nice to have. **ACCEPTED** = known demo limitation; just don't oversell it.

| ID | Severity | Finding | Before | After fix |
|---|---|---|---|---|
| X-02a | **HIGH** | Stored XSS from an uploaded PDF | FAIL | PASS |
| X-02b | MEDIUM | 31 other stored fields printed without escaping (manual form, edited storage) | FAIL | PASS |
| S-02b | MEDIUM | PDF.js loaded from a CDN with no integrity hash | FAIL | FAIL (your decision) |
| D-05 | MEDIUM | Decompression bomb: 64 KB stream expands to 64 MB, no cap | FAIL | PASS |
| D-03 | LOW | File names with `< > " ' \`` are accepted | FAIL | PASS |
| S-05 / X-04 | LOW | CSV export doesn't double quotes (a typed `"` breaks the columns) | FAIL | PASS |
| D-08b / D-08c | LOW | Engine crashes on non-text names; a tampered weight gives a score of -500 | FAIL | PASS |
| S-02a | LOW | Google Fonts is loaded, which contradicts "100% offline" | FAIL | FAIL (your decision) |
| S-03 | LOW | No Content-Security-Policy | FAIL | FAIL (your decision) |
| S-07c | INFO | Run `npm audit` / update Vite | INFO | INFO |
| S-04a/b/c, A-01 | ACCEPTED | Demo login only (see section 5) | ACCEPTED | ACCEPTED |

### F1. Stored XSS from a PDF (HIGH), X-02a and X-02b

**What happens.** The PDF reader keeps every character it finds. `app.js` then builds screens with template strings such as `${deed.buyerAlias}`; only 3 of 62 such places use `escHtml()`. A buyer name like `"><svg/onload=alert(1)>` therefore becomes live HTML.

**Proven by the test.** These PDF fields reached the page unescaped:

`deed: Buyer (Alias)`, `deed: Seller (Alias)`, `deed: District / Mouza`, `NEC: other-deed buyer`, `chain: Buyer (row 1)`, `chain: Seller (row 2)`, `mutation: Buyer`, `porcha: CS remarks`, `porcha: BS remarks`, **and the uploaded file name**. They appear on the Parcels, Integrity, Double-Selling, Rapid-Transfers and Reconciliation screens and in the parcel pop-up. Nobody has to click anything.

**Impact.** Script runs in the reviewer's browser: it can read every stored record, change the risk weights, fake alerts, or call `appResetSeedData()`.

**Fix (tested).** Defence in depth with one new file and four small edits. All are in `optional_security_fix/`:

1. New `src/repository/sanitize.js`: `deepClean()` strips `< > " ' \`` from every string.
2. Apply it at every entry point: `parseLandFileLines()` result, `importParsedLandFile()`, `registerManualRecord()`, `addUploadedDoc()`, `addAuditLog()`, `updateAlertStatus()` notes, **and everything loaded from `localStorage`**.
3. `fileValidator.js`: reject file names containing those characters.
4. Longer term: wrap every `${…}` that prints record text in `escHtml()`.

**Re-test.** `node tests/security_audit.js` → X-02a and X-02b show PASS.

### F2. PDF.js loaded from a CDN with no integrity hash (MEDIUM), S-02b

`pdfIngest.js` injects a `<script>` from `cdnjs.cloudflare.com` as a fallback reader. If that file were ever altered, it would run with full access to the app. **Options:** (a) remove the fallback (all 9 sample files read with the built-in reader); (b) bundle PDF.js locally; (c) set `script.integrity = 'sha384-…'` and `script.crossOrigin = 'anonymous'` using the hash of the exact pinned version. The hash cannot be produced offline, which is why this one is left to you.

### F3. Decompression bomb (MEDIUM), D-05

A 64 KB crafted stream expanded 1029:1 (+219 MB memory, 1.2 s). With the 15 MB upload limit, a crafted file could freeze or crash the browser tab. It only affects the user's own tab (no server). **Fix (included):** cap inflated output at 64 MB in `inflate()` and reject the file when exceeded.

### F4–F6. Smaller code fixes (LOW)

* **D-03 File names:** `x"><img src=x onerror=alert(1)>.pdf` is accepted on macOS/Linux. Fix included (validator rejects those characters).
* **S-05 / X-04 CSV:** a typed `"` in the manual form produced 3 columns instead of 9. Fix included: a `cell()` helper that doubles quotes and neutralises leading `= + - @`. Formulas cannot currently start a cell because parcel keys begin with `PARCEL-` and the PDF parser only allows `A-Z a-z 0-9 . _ -` in them.
* **D-08b / D-08c Engine:** a non-text seller name (possible only with edited storage) crashed the rule engine, and weights of `-500` gave a score of -500. Fix included: type check, and the score is clamped to 0–100.

### F7. Decisions left to you (LOW), S-02a and S-03

* **Google Fonts (S-02a).** `index.html` requests fonts from Google when online, so "fully offline / no external connections" is not literally true. Either self-host the Inter font (put `.woff2` files in `public/` and use `@font-face`) or say "no data is ever sent; fonts load from Google Fonts when online".
* **Content-Security-Policy (S-03).** Add a CSP `<meta>` tag. A starter value is printed by the audit under S-03. The app uses 68 inline `onclick` handlers, so the policy must allow `'unsafe-inline'` for scripts for now. Test both `npm run dev` and the built version after adding it.

### F8. Dependencies (INFO), S-07c

No runtime dependencies are shipped, and no install scripts exist. Vite is a dev tool (`^5.1.6`); several advisories exist for Vite 5.x dev servers. Run `npm audit` and `npm install vite@latest --save-dev` before submitting, then `npm test`. Never expose the dev server to the internet.

---

## 4. What passed (your strengths: say these with confidence)

* **Upload validator is solid:** all 12 spoofing cases rejected, including an executable renamed `.pdf`, ELF binary, shell script, HTML disguised as PDF, double extension `deed.pdf.exe`, PDF bytes renamed `.docx`, and tiny / extension-less files. Files over 15 MB are rejected.
* No `eval`, `new Function`, `document.write` or string timers anywhere.
* No secrets, API keys, phone numbers, NID-like numbers or emails in the repository; no personal data.
* No runtime dependencies and no `preinstall` / `postinstall` scripts.
* The PDF parser survives random garbage, truncated files, an unterminated string and 300 000-character fields (no crash, no slow-down).
* Corrupted or hostile `localStorage` (invalid JSON, wrong types, prototype-pollution attempt) does not crash the app or pollute `Object.prototype`.
* The rule engine stays fast with 30 000 transfers on one parcel and gives deterministic results.

---

## 5. Accepted demo limitations (and what to say)

| ID | Limitation | What to say to judges |
|---|---|---|
| S-04a | Three demo passwords are plain text in `src/signin.js` | "This is a **simulated** role-based login for the demo." |
| S-04b / A-01 | The login can be skipped by writing a user into `sessionStorage` (confirmed by running the app) | "Real deployment needs server-side authentication; the prototype has no server by design." |
| S-04c | The header drop-down switches role without a password | "A demo convenience to show the three officer views." |

**Do not** call the prototype "secure authentication", "tamper-proof" or "production-ready". Safe wording: *"advisory, explainable, runs fully in the browser on synthetic data, with upload validation and defence-in-depth input filtering."*

---

## 6. Manual checklist (5 minutes in a real browser, after fixing)

Tick each one. The automated test cannot do these.

- [ ] `npm test` shows 42 passed, and `node tests/security_audit.js` shows "No blocking findings".
- [ ] Rename a `.txt` file to `.pdf` and upload it: it must be rejected with a clear reason.
- [ ] Upload a real `.exe` renamed `.pdf`: rejected.
- [ ] Upload each of the 9 sample PDFs: all score as expected (100, 30, 55, 10, 0, 30, 0, 45, 85).
- [ ] Open the browser console (F12) while using every screen: no red errors.
- [ ] Turn Wi-Fi off, hard-refresh, and run the demo: it must still work (fonts fall back; nothing else breaks).
- [ ] In the Network tab, confirm the only external requests are the fonts (or none if self-hosted).
- [ ] Type `<b>test</b>` into the Input Land Record form: it must show as plain text, not bold.
- [ ] Try a phone-width window and the print preview: nothing breaks or leaks.
- [ ] Clear site data, reload: the app starts empty with no errors.

---

## 7. How to apply the fix and re-test

1. Copy the folder `optional_security_fix/src/` over your `src/` (5 files: `sanitize.js` is new; `storage.js`, `pdfIngest.js`, `fileValidator.js`, `riskEngine.js` are replaced). **Compare with your files first** if you have changed them since this audit; the fixes are small and clearly marked.
2. Run `npm test` (expect 42 passed) and `node tests/security_audit.js` (expect "No blocking findings").
3. Decide on the three open items: fonts, PDF.js integrity hash (or remove the fallback), CSP.
4. Re-run the audit and attach the final output (or `tests/security_audit_results.json`, created with `--json`) to your submission as evidence.

---

## 8. Appendix: payloads used by the test

* Tag break-out (placed in 13 PDF fields): `"><svg/onload=alert(NNNN)>`, each with its own number so the report names the exact field.
* Field-fuzz: the same payload with a different number appended to every stored text field (31 fields found unescaped).
* File name: `evil"><img src=x onerror=alert(1)>.pdf`.
* CSV: a typed Dag number `77",=cmd|x`.
* Uploads: 12 spoofed files (MZ, ELF, `#!`, HTML, text, tiny, double extension, no extension, PDF-as-docx, upper-case extension control, genuine PDF control, 15 MB + 1).
* DoS: 64 MB deflate stream (1029:1), 300 000-character fields, random 50 KB garbage, truncated PDF, unterminated string.
