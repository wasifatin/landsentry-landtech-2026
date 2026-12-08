#!/usr/bin/env node
/**
 * LandSentry — Pre-Submission Security Audit (automated test)
 * ───────────────────────────────────────────────────────────
 * Run from the project root:   node tests/security_audit.js
 * Options:                     --strict   also fail the run on MEDIUM findings
 *                              --json     also write tests/security_audit_results.json
 *
 * What it does (no network, no extra packages):
 *   PART 1  Static review      – dangerous APIs, external resources, CSP, secrets, dependencies, CSV export
 *   PART 2  Dynamic tests      – file validator spoofing, malicious/garbage PDFs, storage tampering,
 *                                hostile data in the rule engine
 *   PART 3  Stored-XSS test    – a hostile "PDF" is parsed, imported, and every screen + pop-up is rendered
 *                                in a fake browser. Any hostile text that reaches the page WITHOUT being
 *                                escaped is reported with the exact field that leaked.
 *
 * Status meanings:
 *   PASS         – check passed
 *   FAIL         – real weakness found (see "fix")
 *   ACCEPTED     – known limitation of a demo prototype; must not be described as "secure" in the pitch
 *   INFO         – note for the team
 *   INCONCLUSIVE – the check could not run (reason shown)
 *
 * Exit code: 1 if any FAIL of severity CRITICAL/HIGH (or MEDIUM with --strict), else 0.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = (...p) => path.join(ROOT, 'src', ...p);
const STRICT = process.argv.includes('--strict');
const WRITE_JSON = process.argv.includes('--json');

const results = [];
const COLORS = { PASS: '\x1b[32m', FAIL: '\x1b[31m', ACCEPTED: '\x1b[33m', INFO: '\x1b[36m', INCONCLUSIVE: '\x1b[35m', RESET: '\x1b[0m', DIM: '\x1b[2m' };
function rec(id, title, severity, status, detail, fix = '') {
  results.push({ id, title, severity, status, detail, fix });
  const c = COLORS[status] || '';
  console.log(`  ${c}${status.padEnd(12)}${COLORS.RESET} [${severity.padEnd(8)}] ${id}  ${title}`);
  if (detail && status !== 'PASS') console.log(`${COLORS.DIM}               ${String(detail).split('\n').join('\n               ')}${COLORS.RESET}`);
}
const part = t => console.log(`\n${'━'.repeat(72)}\n${t}\n${'━'.repeat(72)}`);
const read = p => fs.readFileSync(p, 'utf8');
const listJs = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? listJs(path.join(dir, d.name)) : (d.name.endsWith('.js') ? [path.join(dir, d.name)] : []));
const srcFiles = listJs(SRC());
const appJs = read(SRC('app.js'));
const indexHtml = read(path.join(ROOT, 'index.html'));

// ═════════════════════════════════════════════════════════════════════
// PART 1 — STATIC REVIEW
// ═════════════════════════════════════════════════════════════════════
part('PART 1 — STATIC REVIEW (reading the code)');

{ // S-01 dangerous APIs
  const bad = [];
  for (const f of srcFiles) {
    const txt = read(f);
    for (const re of [/\beval\s*\(/, /new\s+Function\s*\(/, /document\.write\s*\(/, /setTimeout\s*\(\s*['"`]/, /\.insertAdjacentHTML\s*\(/]) {
      if (re.test(txt)) bad.push(`${path.relative(ROOT, f)}: ${re}`);
    }
  }
  bad.length ? rec('S-01', 'Dangerous JavaScript APIs (eval, new Function, document.write...)', 'HIGH', 'FAIL', bad.join('\n'), 'Remove these calls.')
             : rec('S-01', 'No eval / new Function / document.write / string-timers', 'HIGH', 'PASS', '');
}

{ // S-02 external resources
  const urls = new Set();
  for (const txt of [indexHtml, ...srcFiles.map(read)]) for (const m of txt.matchAll(/https?:\/\/[A-Za-z0-9._~:/?#@!$&'()*+,;=%-]+/g)) {
    if (!/w3\.org|github\.com|mozilla\.github\.io|react\.dev|vite\.dev|lucide\.dev/.test(m[0])) urls.add(m[0].replace(/[`'")$/]+$/, '').slice(0, 90));
  }
  const fonts = [...urls].filter(u => /fonts\.(googleapis|gstatic)/.test(u));
  const cdn = [...urls].filter(u => /cdnjs|unpkg|jsdelivr/.test(u));
  rec('S-02a', 'External network calls found in client code', 'LOW', fonts.length ? 'FAIL' : 'PASS',
      `Google Fonts is requested from index.html (${fonts.length} URL(s)). The page therefore contacts Google when online, which contradicts "100% offline / zero external connections" wording.\nOther URLs: ${[...urls].filter(u => !fonts.includes(u)).join(', ') || 'none'}`,
      'Self-host the Inter font files (put .woff2 in public/ and use @font-face), or reword the claim to "no data is sent; fonts load from Google Fonts when online".');
  const pdfIngest = read(SRC('repository', 'pdfIngest.js'));
  const dynamicScript = /createElement\(['"]script['"]\)/.test(pdfIngest);
  const hasSri = /\.integrity\s*=|integrity\s*:/.test(pdfIngest);
  rec('S-02b', 'Third-party script loaded at runtime (PDF.js from CDN) has Subresource Integrity', 'MEDIUM', dynamicScript && !hasSri ? 'FAIL' : 'PASS',
      dynamicScript && !hasSri ? `pdfIngest.js injects a <script> from a CDN with no integrity hash. If the CDN or the path were compromised, attacker code would run with full access to the app and its stored data.\nCDN URLs: ${cdn.join(', ')}` : '',
      'Either bundle PDF.js locally, or set script.integrity = "sha384-…" and script.crossOrigin = "anonymous" for the pinned version, or remove the fallback (all sample files read with the built-in reader).');
}

{ // S-03 CSP
  const hasCsp = /Content-Security-Policy/i.test(indexHtml);
  const inline = (indexHtml.match(/\son[a-z]+=/g) || []).length + (appJs.match(/\son[a-z]+=\\?"/g) || []).length;
  rec('S-03', 'Content-Security-Policy is defined', 'LOW', hasCsp ? 'PASS' : 'FAIL',
      `No CSP <meta> tag or header found. The app also uses ${inline} inline event handlers (onclick=…), which a strict CSP would block, so a CSP needs 'unsafe-inline' for scripts unless the handlers are refactored.`,
      `Add to <head>:  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; worker-src blob: https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'">  (the cdnjs entries are only needed if you keep the PDF.js fallback; remove the Google entries if you self-host the fonts; test both npm run dev and the built version; tighten later by removing inline handlers). `);
}

{ // S-04 credentials & session
  const signin = read(SRC('signin.js'));
  const plain = (signin.match(/password:\s*'[^']+'/g) || []).length;
  rec('S-04a', 'Passwords stored in plain text in client-side source', 'HIGH', 'ACCEPTED',
      `${plain} plain-text passwords in src/signin.js are shipped to every visitor. Acceptable only because they are demo logins.`,
      'In the pitch call it "simulated role-based login", not "secure authentication". A real system needs server-side authentication with hashed passwords.');
  const sess = /sessionStorage\.getItem\('landsentry_user'\)/.test(appJs) && /JSON\.parse\(savedUser\)/.test(appJs);
  rec('S-04b', 'Login state can be forged (user object read from sessionStorage without verification)', 'HIGH', sess ? 'ACCEPTED' : 'PASS',
      'Anyone can open the browser console and run sessionStorage.setItem("landsentry_user", JSON.stringify({role:"Land Auditor"...})) to skip the login screen.',
      'Same wording rule as above. For a real deployment keep the session on a server (HttpOnly cookie).');
  const roleSwitch = /window\.appChangeRole\s*=\s*function\s*\(newRole\)\s*\{\s*repo\.updateSettings/.test(appJs);
  rec('S-04c', 'Role can be switched from a dropdown without re-authenticating', 'MEDIUM', roleSwitch ? 'ACCEPTED' : 'PASS',
      'A user logged in as Sub-Registrar can switch to "Land Auditor" from the header drop-down with no password.',
      'Either remove the drop-down in the final build, or make it display-only, or ask for the other role\'s password. Be ready to explain it as a demo convenience.');
}

{ // S-05 CSV quoting / formula injection
  const st = read(SRC('repository', 'storage.js'));
  const m = st.match(/exportSyntheticAlertsCsv\(\)\s*\{[\s\S]*?\n  \}/);
  const body = m ? m[0] : '';
  const quotesEscaped = /replace\(\s*\/"\/g\s*,\s*['"`]""['"`]\s*\)/.test(body);
  rec('S-05', 'CSV export escapes double quotes and neutralises formula characters (= + - @)', 'LOW', quotesEscaped ? 'PASS' : 'FAIL',
      'exportSyntheticAlertsCsv() writes values straight into quoted cells without doubling embedded quotes. A value containing a double quote breaks the column structure; a value starting with = + - @ would execute as a spreadsheet formula. Today the parcel key always starts with "PARCEL-" and the PDF parser only allows letters, digits . _ - in it, so formulas are not currently reachable, but quotes typed into the manual "Input Land Record" form are (see X-04).',
      'Add one helper and wrap every column:  const cell = v => { let s = String(v ?? ""); if (/^[=+\\-@\\t\\r]/.test(s)) s = "\'" + s; return \'"\' + s.replace(/"/g, \'""\') + \'"\'; };');
}

{ // S-06 secrets / PII patterns
  const hits = [];
  const patterns = [[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'], [/AKIA[0-9A-Z]{16}/, 'AWS key'], [/(api[_-]?key|secret|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{12,}['"]/i, 'API key/secret/token'],
    [/\b01[3-9]\d{8}\b/, 'Bangladesh mobile number'], [/\b\d{10}\b|\b\d{13}\b|\b\d{17}\b/, 'NID-like number'], [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/i, 'email address']];
  const files = [...srcFiles, path.join(ROOT, 'index.html'), path.join(ROOT, 'README.md')];
  for (const f of files) {
    const txt = read(f);
    for (const [re, label] of patterns) {
      const m = txt.match(re);
      if (m && !(label === 'NID-like number' && /^\d{10,17}$/.test(m[0]) && /sha|hash|\d{4}-\d{2}/i.test(txt.slice(Math.max(0, m.index - 20), m.index + 30)))) hits.push(`${path.relative(ROOT, f)}: ${label} → ${m[0].slice(0, 30)}`);
    }
  }
  hits.length ? rec('S-06', 'Secrets or personal data patterns in the repository', 'MEDIUM', 'FAIL', hits.join('\n'), 'Remove or replace with obviously synthetic values (check each hit; some may be false alarms).')
              : rec('S-06', 'No secrets, API keys, phone numbers, NID-like numbers or emails in source', 'MEDIUM', 'PASS', '');
}

{ // S-07 dependencies
  const pkg = JSON.parse(read(path.join(ROOT, 'package.json')));
  const runtime = Object.keys(pkg.dependencies || {});
  const dev = pkg.devDependencies || {};
  const scripts = Object.keys(pkg.scripts || {}).filter(s => /^(pre|post)?install$/.test(s));
  rec('S-07a', 'No runtime dependencies shipped to the browser', 'LOW', runtime.length === 0 ? 'PASS' : 'INFO', runtime.join(', '));
  rec('S-07b', 'No install-time scripts (preinstall/postinstall)', 'MEDIUM', scripts.length ? 'FAIL' : 'PASS', scripts.join(', '), 'Remove install scripts unless absolutely required.');
  rec('S-07c', `Dev dependency versions need an "npm audit" run (vite ${dev.vite || '?'})`, 'LOW', 'INFO',
      'Several security advisories have been published against Vite 5.x dev-server versions. They affect only "npm run dev" on your own machine, not the built files. This audit cannot run npm audit offline.',
      'Before submitting, run:  npm audit   then  npm install vite@latest --save-dev  (or the latest patched 5.x), then re-run npm test. Never expose the dev server to the internet.');
}

{ // S-08 coverage of output escaping (heuristic)
  const defs = appJs.split('\n');
  const dataRef = /\b(?:\w+)\.(buyerAlias|sellerAlias|deedNo|deedRef|name|fileName|syntheticParcelKey|demoMouza|demoDistrict|plotDagNo|currentOwnerAlias|primaryKhatianRef|caseNo|documentTitle|notes|reviewerNote|assignedReviewerAlias|description|title|message|details|remarks|label|before|after|office|dcrNo|scenarioTag|category|uploadedByRole)\b/;
  let total = 0, escaped = 0, flagged = [];
  defs.forEach((line, i) => {
    for (const m of line.matchAll(/\$\{([^${}]*(?:\{[^{}]*\}[^${}]*)*)\}/g)) {
      const expr = m[1];
      if (!dataRef.test(expr)) continue;
      total++;
      if (/escHtml\(/.test(expr)) escaped++;
      else flagged.push(i + 1);
    }
  });
  rec('S-08', 'Output escaping coverage in app.js (heuristic, see PART 3 for the real test)', 'MEDIUM', flagged.length ? 'INFO' : 'PASS',
      `${total} template placeholders insert record/PDF-derived text; only ${escaped} are wrapped in escHtml(). ${flagged.length} candidates are not (some read internal values and are harmless). First lines: ${flagged.slice(0, 25).join(', ')}${flagged.length > 25 ? ', …' : ''}`,
      'See PART 3 for the proven leaks, then fix with one of the strategies in SECURITY_AUDIT_REPORT.md.');
}

// ═════════════════════════════════════════════════════════════════════
// PART 2 — DYNAMIC TESTS
// ═════════════════════════════════════════════════════════════════════
part('PART 2 — DYNAMIC TESTS (running the real code)');

// ---- fake browser storage (shared) ----
const store = {}; const sstore = {};
const mkStorage = o => ({ getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; }, clear: () => { for (const k of Object.keys(o)) delete o[k]; }, key: i => Object.keys(o)[i] ?? null, get length() { return Object.keys(o).length; } });
globalThis.localStorage = mkStorage(store);
globalThis.sessionStorage = mkStorage(sstore);
// The validator uses the browser's FileReader, which Node does not have: provide a tiny stand-in.
if (typeof FileReader === 'undefined') {
  globalThis.FileReader = class { readAsArrayBuffer(blob) { blob.arrayBuffer().then(b => { this.result = b; this.onload && this.onload(); }).catch(() => this.onerror && this.onerror()); } };
}
if (!globalThis.window) globalThis.window = globalThis;
const resetStores = () => { for (const k of Object.keys(store)) delete store[k]; for (const k of Object.keys(sstore)) delete sstore[k]; };

const imp = rel => import(pathToFileURL(SRC(...rel.split('/'))).href);
const { validateUploadedDocument } = await imp('repository/fileValidator.js');
const { parseLandFileLines, parseLandFilePdf } = await imp('repository/pdfIngest.js');
const { LandRepository } = await imp('repository/storage.js');
const { evaluateParcelRisk } = await imp('rules/riskEngine.js');
const { INITIAL_SETTINGS } = await imp('data/seedData.js');

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a];
let filenameAccepted = false;
const mkFile = (bytes, name, type = 'application/pdf') => new File([Uint8Array.from(bytes)], name, { type });

{ // D-01 file validator
  const pad = n => Array(n).fill(0x20);
  const cases = [
    ['Executable renamed .pdf (MZ header)', mkFile([0x4d, 0x5a, ...pad(60)], 'invoice.pdf'), false],
    ['ELF binary renamed .pdf', mkFile([0x7f, 0x45, 0x4c, 0x46, ...pad(60)], 'a.pdf'), false],
    ['Shell script renamed .pdf (#!)', mkFile([0x23, 0x21, 0x2f, 0x62, ...pad(60)], 'run.pdf'), false],
    ['Plain text renamed .pdf', mkFile([...Buffer.from('hello world, this is not a pdf at all, just text')], 'x.pdf'), false],
    ['Real .exe extension', mkFile([0x4d, 0x5a, ...pad(60)], 'setup.exe', 'application/x-msdownload'), false],
    ['Double extension  deed.pdf.exe', mkFile([...PDF, ...pad(60)], 'deed.pdf.exe'), false],
    ['HTML file renamed .pdf', mkFile([...Buffer.from('<html><script>alert(1)</script></html>' + ' '.repeat(40))], 'a.pdf'), false],
    ['Empty / too small file', mkFile([0x25, 0x50], 'tiny.pdf'), false],
    ['No extension', mkFile([...PDF, ...pad(60)], 'deed'), false],
    ['Genuine PDF header (control)', mkFile([...PDF, ...pad(60)], 'ok.pdf'), true],
    ['Upper-case extension .PDF (control)', mkFile([...PDF, ...pad(60)], 'OK.PDF'), true],
    ['PDF bytes renamed .docx', mkFile([...PDF, ...pad(60)], 'x.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), false],
  ];
  const wrong = [];
  const sanity = await validateUploadedDocument(mkFile([...PDF, ...pad(60)], 'control.pdf'), 'x');
  if (!sanity.isValid) { rec('D-01', 'File validator test harness', 'HIGH', 'INCONCLUSIVE', 'A genuine PDF header was rejected inside the test harness: ' + sanity.error, 'Tell the person helping you; the validator checks need a browser-like File/FileReader.'); }
  else for (const [label, file, expectOk] of cases) {
    const r = await validateUploadedDocument(file, 'Registered Sale Deed');
    if (!!r.isValid !== expectOk) wrong.push(`${label}: expected ${expectOk ? 'ACCEPT' : 'REJECT'} but got ${r.isValid ? 'ACCEPT' : 'REJECT'}`);
  }
  if (sanity.isValid) rec('D-01', `File validator rejects spoofed / dangerous files (${cases.length} cases)`, 'HIGH', wrong.length ? 'FAIL' : 'PASS', wrong.join('\n'), 'Fix the validator rule for the failing case.');

  // oversized
  const big = new File([new Uint8Array(15 * 1024 * 1024 + 1)], 'huge.pdf', { type: 'application/pdf' });
  const bigBytes = new Uint8Array(15 * 1024 * 1024 + 1); bigBytes.set(PDF, 0);
  const r1 = await validateUploadedDocument(new File([bigBytes], 'huge.pdf', { type: 'application/pdf' }), 'x');
  rec('D-02', 'Files over 15 MB are rejected', 'MEDIUM', r1.isValid ? 'FAIL' : 'PASS', 'A 15 MB + 1 byte PDF was accepted.', 'Check MAX_FILE_SIZE_BYTES comparison.');

  // hostile filename accepted -> relies on output escaping
  const evilName = 'x"><img src=x onerror=alert(1)>.pdf';
  const r2 = await validateUploadedDocument(mkFile([...PDF, ...pad(60)], evilName), 'x');
  filenameAccepted = !!r2.isValid;
  rec('D-03', 'File names containing HTML characters are accepted by the validator (output must escape them)', 'LOW', r2.isValid ? 'FAIL' : 'PASS',
      `Validator result for a file named ${JSON.stringify(evilName)}: ${r2.isValid ? 'ACCEPTED' : 'rejected'}. Safe only if every place that prints the file name escapes it — see PART 3.`,
      'Reject file names containing < > " \' ` in fileValidator.js (cheap and removes the file-name attack path), and escape names on output.');
}

{ // D-04 hostile PDFs: garbage, truncated, decompression bomb, huge lines
  const mkPdf = (streamBytes, filter = '/FlateDecode') => {
    const head = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /Contents 4 0 R >>\nendobj\n4 0 obj\n';
    const dict = `<< /Length ${streamBytes.length} /Filter ${filter} >>\nstream\n`;
    const tail = '\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n';
    return Buffer.concat([Buffer.from(head + dict, 'latin1'), Buffer.from(streamBytes), Buffer.from(tail, 'latin1')]);
  };
  const asFile = buf => ({ name: 'x.pdf', arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });
  const trouble = [];
  const run = async (label, buf, limitMs) => {
    const t0 = Date.now();
    try { await parseLandFilePdf(asFile(buf)); } catch (e) { trouble.push(`${label}: threw ${e.message}`); }
    const ms = Date.now() - t0;
    if (ms > limitMs) trouble.push(`${label}: took ${ms} ms (limit ${limitMs} ms)`);
    return ms;
  };
  await run('random garbage bytes', Buffer.from(Array.from({ length: 50000 }, () => Math.floor(Math.random() * 256))), 3000);
  await run('truncated PDF', mkPdf(Buffer.from('BT /F1 10 Tf 40 700 Td (Deed No.) Tj ET')).subarray(0, 120), 3000);
  await run('unterminated string in content stream', mkPdf(Buffer.from('BT (' + 'A'.repeat(200000), 'latin1'), '/Foo'), 3000);
  rec('D-04', 'Garbage / truncated / malformed PDFs do not crash or hang the parser', 'MEDIUM', trouble.length ? 'FAIL' : 'PASS', trouble.join('\n'), 'Wrap the extraction in try/catch and add a time/size budget.');

  // decompression bomb
  const MB = 64;
  const bomb = zlib.deflateSync(Buffer.alloc(MB * 1024 * 1024, 0x20), { level: 9 });
  const rss0 = process.memoryUsage().rss; const t0 = Date.now();
  let bombErr = null;
  try { await parseLandFilePdf(asFile(mkPdf(bomb))); } catch (e) { bombErr = e.message; }
  const ms = Date.now() - t0; const rssMb = Math.round((process.memoryUsage().rss - rss0) / 1048576);
  const ratio = Math.round((MB * 1048576) / bomb.length);
  const inflSrc = (read(SRC('repository', 'pdfIngest.js')).match(/async function inflate\([\s\S]*?\n\}/) || [''])[0];
  const hasCap = /MAX|limit|maxBytes|maxOutput|too large/i.test(inflSrc);
  rec('D-05', `Decompression bomb: a ${Math.round(bomb.length / 1024)} KB PDF stream that expands to ${MB} MB`, 'MEDIUM', (ms > 4000 || rssMb > 400 || bombErr || !hasCap) ? 'FAIL' : 'PASS',
      `Expanded ${ratio}:1 in ${ms} ms, memory +${rssMb} MB, no output cap in inflate().${bombErr ? ' Error: ' + bombErr : ''}\nBecause the upload limit is 15 MB, a crafted file could expand to many GB and freeze or crash the browser tab (self-DoS only; no server is involved).`,
      'In pdfIngest.js inflate(): read the DecompressionStream in chunks and stop (throw) once the total exceeds e.g. 64 MB; also cap the number of streams processed.');

  // very long lines (ReDoS style)
  const long = 'A'.repeat(300000);
  const cells = (...c) => ({ cells: c, text: c.join(' ') });
  const t1 = Date.now();
  let rdErr = null;
  try {
    parseLandFileLines([cells('Sub-Registry Registered Deed'), cells('Parcel Key: ' + long), cells('Seller (Alias)', long), cells('Buyer (Alias)', long + ' ' + long), cells('Deed No.', long), cells('District / Mouza', long + ' / ' + long), cells('Plot (Dag) No. / Khatian', long + ' / ' + long), cells(long, long, long, long)]);
  } catch (e) { rdErr = e.message; }
  const rms = Date.now() - t1;
  rec('D-06', 'Very long text fields (300 000 chars) parse in reasonable time (ReDoS check)', 'MEDIUM', rms > 2000 || rdErr ? 'FAIL' : 'PASS', `took ${rms} ms${rdErr ? ', error: ' + rdErr : ''}`, 'Replace backtracking-heavy regular expressions or cap the line length (e.g. 500 chars) before parsing.');
}

{ // D-07 storage tampering
  resetStores();
  const bad = [];
  const tryLoad = (label, setup) => {
    resetStores(); setup();
    try { const r = new LandRepository(); if (!Array.isArray(r.parcels) || !Array.isArray(r.deeds) || !Array.isArray(r.alerts)) bad.push(`${label}: state is not arrays after load`); }
    catch (e) { bad.push(`${label}: constructor threw ${e.message}`); }
  };
  tryLoad('invalid JSON', () => { store.landsentry_parcels = '{bad json'; store.landsentry_deeds = '[[['; });
  tryLoad('wrong types', () => { store.landsentry_parcels = '"a string"'; store.landsentry_deeds = '123'; });
  tryLoad('null values', () => { store.landsentry_parcels = 'null'; store.landsentry_deeds = 'null'; });
  tryLoad('prototype pollution attempt', () => { store.landsentry_parcels = '[{"__proto__":{"polluted":"yes"},"id":"x"}]'; store.landsentry_deeds = '[]'; store.landsentry_settings = '{"__proto__":{"polluted":"yes"}}'; });
  if (({}).polluted) bad.push('Object.prototype was polluted');
  rec('D-07', 'Corrupted or hostile localStorage data does not crash the app or pollute prototypes', 'MEDIUM', bad.length ? 'FAIL' : 'PASS', bad.join('\n'), 'Validate the loaded JSON (Array.isArray, expected keys) and fall back to an empty state on any problem.');
}

{ // D-08 rule engine with hostile data
  const parcel = { syntheticParcelKey: 'P-X', surveyGenerations: [{ surveyType: 'CS', recordedAreaDecimal: NaN }, { surveyType: 'BS', recordedAreaDecimal: Infinity }] };
  const strT = (extra = {}) => [{ syntheticParcelKey: 'P-X', eventDate: 'not-a-date', sellerAlias: '', buyerAlias: 'b', deedId: 'd1' }, { syntheticParcelKey: 'P-X', eventDate: '2026-01-02', sellerAlias: '__proto__', buyerAlias: 'constructor', deedId: 'd2', ...extra }];
  const p1 = [];
  try {
    const ev = evaluateParcelRisk(parcel, [], [], strT(), [{ syntheticParcelKey: 'P-X', area: NaN, buyerAlias: 'a', deedRef: 'd', transferDate: 'x' }], [{ syntheticParcelKey: 'P-X', area: 'abc', buyerAlias: 'b', isRecordPresent: true }], { ...INITIAL_SETTINGS });
    if (!Number.isFinite(ev.score) || ev.score < 0 || ev.score > 100) p1.push(`score out of range: ${ev.score}`);
  } catch (e) { p1.push('threw on odd-but-text data: ' + e.message); }
  rec('D-08a', 'Rule engine copes with odd text values (empty names, invalid dates, NaN areas, "__proto__" names)', 'LOW', p1.length ? 'FAIL' : 'PASS', p1.join('\n'), 'Guard with String(x ?? "").trim() and Number.isFinite().');

  const p2 = [];
  try { evaluateParcelRisk(parcel, [], [], [{ syntheticParcelKey: 'P-X', eventDate: '2026-01-01', sellerAlias: 12345, buyerAlias: ['x'], deedId: 'd' }, { syntheticParcelKey: 'P-X', eventDate: '2026-01-02', sellerAlias: 99, buyerAlias: null, deedId: 'e' }], [], [], { ...INITIAL_SETTINGS }); }
  catch (e) { p2.push('threw when a name is not a string (only possible with edited localStorage): ' + e.message); }
  rec('D-08b', 'Rule engine does not crash when stored records have non-text names (tampered storage)', 'LOW', p2.length ? 'FAIL' : 'PASS', p2.join('\n'), 'In checkSellerOwnership use String(x ?? "").trim() instead of x.trim(), or validate records when loading from storage.');

  const p3 = [];
  try {
    const ev = evaluateParcelRisk(parcel, [], [], strT(), [], [], { ...INITIAL_SETTINGS, weightDoubleSelling: 'x', weightSellerNotOwner: -500, weightRapidTransfer: 1e12, weightMissingFields: NaN });
    if (!Number.isFinite(ev.score) || ev.score < 0 || ev.score > 100) p3.push(`tampered weights give score ${ev.score} (should stay within 0–100)`);
  } catch (e) { p3.push('threw with tampered weights: ' + e.message); }
  rec('D-08c', 'A tampered weight setting cannot push the score outside 0–100', 'LOW', p3.length ? 'FAIL' : 'PASS', p3.join('\n'), 'Clamp weights when loading settings (Number.isFinite, 0–100) and clamp the final score: Math.max(0, Math.min(100, score)).');

  const many = Array.from({ length: 30000 }, (_, i) => ({ syntheticParcelKey: 'P-X', eventDate: new Date(2020, 0, 1 + (i % 3000)).toISOString().slice(0, 10), sellerAlias: 'S' + i, buyerAlias: 'B' + i, deedId: 'D' + i }));
  const t0 = Date.now(); let perfErr = null; try { evaluateParcelRisk(parcel, [], [], many, [], [], { ...INITIAL_SETTINGS }); } catch (e) { perfErr = e.message; }
  const dms = Date.now() - t0;
  rec('D-08d', 'Rule engine stays fast with 30 000 transfers on one parcel', 'LOW', dms > 3000 || perfErr ? 'FAIL' : 'PASS', `took ${dms} ms${perfErr ? ', error: ' + perfErr : ''}`, 'Avoid nested loops over transfers.');
}

// ═════════════════════════════════════════════════════════════════════
// PART 3 — STORED-XSS TEST (hostile PDF → import → render every screen)
// ═════════════════════════════════════════════════════════════════════
part('PART 3 — STORED-XSS TEST (hostile PDF text pushed through the real UI code)');

const pdfFieldMap = {}; let pdfId = 9000;
const pp = name => { const id = ++pdfId; pdfFieldMap[id] = name; return `"><svg/onload=alert(${id})>`; };
const hostileLines = () => {
  const key = 'PARCEL-SYN-DH-999';
  return [
    ['Sub-Registry Registered Deed (Saf-Kabala, Heba, Deed of Partition)'],
    [`Parcel Key: ${key} | Sub-Registry Office: Dhaka Sadar`],
    ['Deed Type', 'Saf-Kabala (Sale Deed)'], ['Deed No.', 'DEED-SYN-2026-999'], ['Registration Date', '2026-07-02'],
    ['Seller (Alias)', pp('deed: Seller (Alias)')], ['Buyer (Alias)', pp('deed: Buyer (Alias)')],
    ['District / Mouza', 'Dhaka / Mouza-SYN-<u>MZ'], ['Plot (Dag) No. / Khatian', '999 / K-<u>KH'],
    ['Land Area per this Scanned Copy', '7.50 decimal'], ['Deed Status', 'REGISTERED'], ['Registry Volume Reference Area', '7.50 decimal'],
    ['Consideration Amount (BDT)', pp('deed: Consideration Amount')], ['Boundary (East)', pp('deed: Boundary (East)')],
    ['Scanned copy SHA-256: ' + 'a'.repeat(64)], ['Registry archive reference SHA-256: ' + 'b'.repeat(64)],
    ['Record-of-Rights / Porcha (CS / SA / RS / City Survey Khatian)'], [`Parcel Key: ${key} | Khatian K-SYN-999`],
    ['Survey', 'Recorded Area (decimal)', 'Remarks'],
    ['CS (c. 1920)', '7.50', pp('porcha: CS remarks')], ['SA (c. 1962)', '7.50', 'x'], ['RS (c. 1988)', '7.50', 'x'], ['BS / City (c. 2015)', '9.50', pp('porcha: BS remarks')],
    ['AC Land Mutation Order Sheet & DCR (Duplicate Carbon Receipt)'], [`Parcel Key: ${key} | ${pp('mutation: land-office name')}`],
    ['Mutation Case No.', pp('mutation: Case No.')], ['Deed Reference', 'DEED-SYN-2026-999'], ['Buyer on Mutation Record', pp('mutation: Buyer')], ['Area Mutated', '7.50 decimal'], ['Mutation Status', 'MUTATION_APPROVED'], ['DCR (Duplicate Carbon Receipt)', 'DCR-' + pp('mutation: DCR number')],
    ['Non-Encumbrance Certificate (NEC / Form 52 Search)'], [`Parcel Key: ${key} | Form 52 Search`], ['Other Deed on Same Parcel', 'Buyer', 'Date', 'Status'],
    ['DEED-SYN-2026-998', pp('NEC: other-deed buyer'), '2026-07-20', 'REGISTERED'], ['Search result: other registered, uncancelled deeds exist for this parcel.'],
    ['Consecutive Chain of Title Deeds (Baya Dalil)'], [`Parcel Key: ${key}`], ['Date', 'Seller', 'Buyer', 'Deed'],
    ['2025-06-10', 'SELLER-SYN-1', pp('chain: Buyer (row 1)'), 'DEED-SYN-2025-455'], ['2026-07-02', pp('chain: Seller (row 2)'), 'BUYER-SYN-2', 'DEED-SYN-2026-999'],
  ].map(c => ({ cells: c, text: c.join(' ') }));
};

try {
  resetStores();
  const parsed = parseLandFileLines(hostileLines());
  if (!parsed.ok) throw new Error('hostile test file was not accepted by the parser: missing ' + (parsed.missing || []).join(', '));
  const survived = JSON.stringify(parsed).match(/<svg\/onload=alert\(\d+\)>/g) || [];
  rec('X-01', `Parser keeps HTML/JS characters from PDF text as written (${survived.length} hostile values survived parsing)`, 'INFO', 'INFO',
      `Example: deed.seller = ${JSON.stringify(parsed.deed.seller)}.\nSo the defence has to be input filtering and/or output escaping; the parser does neither today.`,
      'Add an input filter (strip < > " \' & ` from every parsed text field) AND escape on output.');

  // build the hostile dataset through the REAL import path
  const repo = new LandRepository();
  const fileName = 'evil"><img src=x onerror=alert(1)>.pdf';
  repo.importParsedLandFile(parsed, { name: fileName, sha256: 'c'.repeat(64), sizeFormatted: '9 KB', detectedType: 'PDF Document', category: 'Registered Sale Deed', unitId: 'overview', verifiedAt: new Date().toISOString(), status: 'LEGITIMATE & VERIFIED' });

  // field-fuzz: append a uniquely numbered payload to every other display string
  const PROTECT = new Set(['id', 'syntheticParcelKey', 'parcelId', 'deedId', 'alertId', 'deedRef', 'deedNo', 'sha256', 'documentHash', 'referenceSha256', 'observedSha256', 'severity', 'status', 'saleStatus', 'integrityStatus', 'registrationStatus', 'mutationStatus', 'ruleId', 'unitId', 'associatedParcelKey', 'importSource', 'areaUnit', 'surveyType', 'createdAt', 'eventDate', 'deedDate', 'transferDate', 'verifiedAt', 'timestamp', 'baselineFile', 'suspectFile', 'comparedAt', 'importedAt', 'sourceDoc', 'field']);
  const fieldMap = []; let n = 0;
  const walk = (obj, pathStr) => {
    if (Array.isArray(obj)) { obj.forEach((v, i) => { if (v && typeof v === 'object') walk(v, pathStr); else if (typeof v === 'string') { const id = ++n; fieldMap[id] = pathStr + '[]'; obj[i] = v + `<svg/onload=alert(${id})>`; } }); return; }
    if (!obj || typeof obj !== 'object') return;
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (typeof v === 'string' && !PROTECT.has(k)) { const id = ++n; fieldMap[id] = `${pathStr}.${k}`; obj[k] = v + `<svg/onload=alert(${id})>`; }
      else if (v && typeof v === 'object') walk(v, `${pathStr}.${k}`);
    }
  };
  for (const coll of ['parcels', 'deeds', 'registrations', 'mutations', 'fingerprints', 'transfers', 'alerts', 'auditLogs', 'uploadedDocs']) walk(repo[coll], coll);
  repo.saveToStorage();

  // ---- install a fake browser ----
  const captured = []; const els = {}; const jsErrors = [];
  const mk = id => ({
    __id: id, _html: '', _text: '', value: '', checked: false, disabled: false, files: [], children: [], dataset: {},
    style: new Proxy({}, { get: () => '', set: () => true }),
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; }, removeAttribute() {}, appendChild(c) { return c; }, prepend() {}, append() {}, remove() {}, insertBefore() {}, replaceChildren() {},
    querySelector() { return mk(id + '>q'); }, querySelectorAll() { return []; }, closest() { return null; }, focus() {}, blur() {}, click() {}, select() {}, scrollIntoView() {}, scrollTo() {},
    animate() { return { finished: Promise.resolve(), cancel() {} }; }, getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
    get innerHTML() { return this._html; }, set innerHTML(v) { this._html = String(v); captured.push({ target: this.__id, html: this._html }); },
    get textContent() { return this._text; }, set textContent(v) { this._text = String(v); },
    get offsetWidth() { return 0; }, get offsetHeight() { return 0; }, get scrollHeight() { return 0; }, get clientWidth() { return 0; },
  });
  const listeners = {};
  const doc = {
    getElementById: id => els[id] || (els[id] = mk(id)),
    querySelector: s => els['q:' + s] || (els['q:' + s] = mk('q:' + s)), querySelectorAll: () => [],
    createElement: tag => { const e = mk('new:' + tag); e.tagName = String(tag).toUpperCase(); return e; }, createTextNode: () => mk('text'),
    addEventListener: (t, f) => { (listeners[t] ||= []).push(f); }, removeEventListener() {},
    body: mk('body'), documentElement: mk('html'), head: mk('head'), title: '', readyState: 'loading', activeElement: null, cookie: '',
  };
  globalThis.document = doc;
  Object.assign(globalThis, {
    addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: f => { try { f(0); } catch (e) { jsErrors.push(e.message); } return 0; }, cancelAnimationFrame() {},
    getComputedStyle: () => new Proxy({}, { get: () => '' }), alert() {}, confirm: () => true, prompt: () => '',
    innerWidth: 1280, innerHeight: 800, scrollTo() {}, location: { hash: '', href: 'http://localhost/', reload() {} }, history: { pushState() {}, replaceState() {} },
  });
  let depth = 0;
  globalThis.setTimeout = (fn, ms, ...a) => { if (typeof fn === 'function' && depth < 30) { depth++; try { fn(...a); } catch (e) { jsErrors.push(e.message); } depth--; } return 0; };
  globalThis.setInterval = () => 0; globalThis.clearTimeout = () => {}; globalThis.clearInterval = () => {};

  sessionStorage.setItem('landsentry_user', JSON.stringify({ role: 'Sub-Registrar', username: 'sub_registrar', displayName: 'Sub-Registrar', displayNameBn: 'সাব-রেজিস্ট্রার', office: 'Dhaka Sadar Sub-Registry Office' }));
  await import(pathToFileURL(SRC('app.js')).href + '?audit=' + Date.now());
  for (const f of listeners.DOMContentLoaded || []) { try { f(); } catch (e) { jsErrors.push('boot: ' + e.message); } }

  const bootRendered = captured.some(c => c.target === 'tabContentContainer');
  rec('A-01', 'Login screen can be skipped by writing a user object into sessionStorage (confirmed by running the app)', 'HIGH', bootRendered ? 'ACCEPTED' : 'INFO',
      bootRendered ? 'The dashboard rendered without any password check.' : 'The dashboard did not render in the fake browser (could not confirm).', 'See S-04b.');

  const hits = [];   // {ctx, key}
  const collect = (ctx, from) => {
    const html = captured.slice(from).map(c => c.html).join('\n');
    for (const m of html.matchAll(/<svg\/onload=alert\((\d+)\)>/g)) hits.push({ ctx, key: +m[1] });
    if (/<img src=x onerror=alert\(1\)>/.test(html)) hits.push({ ctx, key: 'FILENAME' });
    for (const m of html.matchAll(/<u>(MZ|KH)/g)) hits.push({ ctx, key: 'U-' + m[1] });
  };
  const call = (label, fn) => { const from = captured.length; try { fn(); } catch (e) { jsErrors.push(label + ': ' + e.message); } collect(label, from); };

  for (const tab of ['parcels', 'integrity', 'double-selling', 'rapid-transfers', 'reconciliation', 'cases', 'methodology', 'overview']) call(`screen:${tab}`, () => window.appSwitchTab(tab));
  for (const p of JSON.parse(store.landsentry_parcels || '[]')) call('popup:parcel', () => window.appOpenParcel(p.id));
  for (const a of JSON.parse(store.landsentry_alerts || '[]')) call('popup:case', () => window.appOpenCaseModal(a.id));
  for (const f of JSON.parse(store.landsentry_fingerprints || '[]')) call('screen:integrity', () => { window.appSelectDoc(f.id); window.appSwitchTab('integrity'); });
  call('popup:manual-intake', () => window.appOpenManualIntake());
  call('popup:pdf-import', () => window.appOpenPdfImport());
  call('screen:double-selling', () => window.appRunDoubleSellingScan());
  window.appSwitchTab('cases'); call('screen:cases', () => window.appSetCaseFilter('HIGH'));

  const byKey = new Map();
  for (const h of hits) { if (!byKey.has(h.key)) byKey.set(h.key, new Set()); byKey.get(h.key).add(h.ctx); }
  const shortCtx = set => [...set].slice(0, 4).join(', ') + (set.size > 4 ? ', …' : '');
  const pdfLeaks = []; const otherLeaks = new Map();
  for (const [key, ctxs] of byKey) {
    if (typeof key === 'number' && key > 9000) pdfLeaks.push(`${pdfFieldMap[key]}  ←  ${shortCtx(ctxs)}`);
    else if (key === 'U-MZ') pdfLeaks.push(`deed: District / Mouza  ←  ${shortCtx(ctxs)}`);
    else if (key === 'U-KH') pdfLeaks.push(`deed: Plot / Khatian  ←  ${shortCtx(ctxs)}`);
    else if (key === 'FILENAME') (filenameAccepted ? pdfLeaks : []).push(`uploaded file name  ←  ${shortCtx(ctxs)}`) || (!filenameAccepted && otherLeaks.set('uploaded file name', shortCtx(ctxs)));
    else { const label = fieldMap[key] || 'unknown'; if (!otherLeaks.has(label)) otherLeaks.set(label, shortCtx(ctxs)); }
  }
  const covered = Object.keys(pdfFieldMap).length;
  rec('X-02a', `Stored XSS from an uploaded PDF: ${pdfLeaks.length} of ${covered + 3} hostile PDF fields reached the page UNESCAPED`, 'HIGH', pdfLeaks.length ? 'FAIL' : 'PASS',
      pdfLeaks.join('\n') + '\n\nImpact: a crafted PDF can run JavaScript in the reviewer\'s browser — read every stored record, change risk settings, or fake alerts. Nobody has to click anything: the script runs as soon as the screen is shown.',
      'Fastest safe fix (about 20 minutes): add a sanitiser at the single entry point and re-run this test. In pdfIngest.js parseLandFileLines(), pass every parsed string through  const clean = v => typeof v === "string" ? v.replace(/[<>"\'`&]/g, "") : v;  (deep, over the whole result). Then also apply the same clean() in registerManualRecord() and when loading from localStorage. Longer term wrap every ${...} that prints record text in escHtml().');
  const other = [...otherLeaks.entries()].map(([k, v]) => `${k}  ←  ${v}`);
  rec('X-02b', `Output escaping: ${other.length} other stored fields are printed without escaping`, 'MEDIUM', other.length ? 'FAIL' : 'PASS',
      other.slice(0, 45).join('\n') + (other.length > 45 ? `\n… and ${other.length - 45} more` : '') + '\n\nThese are reachable through the manual "Input Land Record" form (self-XSS), through edited localStorage, and through any future import path; they prove that escaping is missing, not just filtering.',
      'Preferred: a tiny helper  const E = escHtml;  and wrap each listed field in the templates, or use the input sanitiser from X-02a, which closes all of them at once.');
  if (jsErrors.length) rec('X-03', 'The fake-browser render produced JavaScript errors (coverage may be partial)', 'INFO', 'INFO', [...new Set(jsErrors)].slice(0, 8).join('\n'));

  // ---- CSV via the manual-entry form (the reachable path)
  resetStores();
  const repo2 = new LandRepository();
  const rec1 = { plotDagNo: '77",=cmd|x', mouza: 'Mirpur', district: 'Dhaka', khatianNo: 'K-1', deedNo: 'D-1', deedDate: '2026-01-01', seller: 'A', buyer: 'B1', area: 5 };
  repo2.registerManualRecord(rec1);
  repo2.registerManualRecord({ ...rec1, deedNo: 'D-2', buyer: 'B2' });
  const csvLines = repo2.exportSyntheticAlertsCsv().split('\n').slice(1).filter(Boolean);
  const parseCsv = line => { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
  const colCounts = csvLines.map(l => parseCsv(l).length);
  const brokenCsv = csvLines.length === 0 ? null : colCounts.some(c => c !== 9);
  rec('X-04', 'CSV export keeps its structure when a typed value contains a double quote', 'LOW', brokenCsv === null ? 'INCONCLUSIVE' : brokenCsv ? 'FAIL' : 'PASS',
      brokenCsv === null ? 'No alert row was created for the test records.' : `Expected 9 columns per row, got: ${colCounts.join(', ')}. First row: ${csvLines[0].slice(0, 150)}`,
      'See S-05 for the cell() helper.');
} catch (e) {
  rec('X-00', 'Stored-XSS test could not run', 'INFO', 'INCONCLUSIVE', (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : String(e)), 'Send this message to the person helping you; the other parts of the audit are still valid.');
}

// ═════════════════════════════════════════════════════════════════════
// SUMMARY
// ═════════════════════════════════════════════════════════════════════
part('SUMMARY');
const count = s => results.filter(r => r.status === s).length;
console.log(`  PASS ${count('PASS')}   FAIL ${count('FAIL')}   ACCEPTED ${count('ACCEPTED')}   INFO ${count('INFO')}   INCONCLUSIVE ${count('INCONCLUSIVE')}`);
const fails = results.filter(r => r.status === 'FAIL');
const blockers = fails.filter(r => ['CRITICAL', 'HIGH'].includes(r.severity) || (STRICT && r.severity === 'MEDIUM'));
if (fails.length) {
  console.log('\n  Findings to fix before submission:');
  for (const f of fails) console.log(`   • [${f.severity}] ${f.id} ${f.title}`);
}
const acc = results.filter(r => r.status === 'ACCEPTED');
if (acc.length) { console.log('\n  Accepted demo limitations (do NOT call the prototype "secure authentication"):'); for (const a of acc) console.log(`   • ${a.id} ${a.title}`); }
if (WRITE_JSON) { fs.writeFileSync(path.join(__dirname, 'security_audit_results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2)); console.log('\n  Results written to tests/security_audit_results.json'); }
console.log(blockers.length ? `\n  ✖ ${blockers.length} blocking finding(s) — fix and re-run: node tests/security_audit.js\n` : '\n  ✔ No blocking findings.\n');
process.exit(blockers.length ? 1 : 0);
