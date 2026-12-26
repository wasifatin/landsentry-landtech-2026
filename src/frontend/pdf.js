import {indicators} from './review.js';
import {fieldLabel,validationMessage} from './fields.js';
import {formatRuleName,formatSeverity,formatStatus} from './format.js';
import { tr } from './transfers.js';
import { renderTamperDiffPanel, escHtml } from '../components/UploadComparison.js';
import { validateUploadedDocument } from '../repository/fileValidator.js';
import { parseLandFilePdf } from '../repository/pdfIngest.js';
import { ui, repo, applyAction, modalContainer } from './context.js';
import { updateBadge, switchTab } from './navigation.js';
import { refreshOverviewDashboard } from './overview.js';

export async function autoImportPdf(file, validatedDoc = null, { recalc = true } = {}) {
  let doc = validatedDoc;
  if (!doc) {
    const v = await validateUploadedDocument(file, 'Complete Land File (auto-detected)');
    if (!v.isValid) return { ok: false, file, error: validationMessage(v.error) };
    doc = v.document;
  }
  if (doc.extension !== '.pdf') {
    return { ok: false, file, error: tr('Choose a PDF for automatic detection.','স্বয়ংক্রিয়ভাবে তথ্য পড়তে পিডিএফ নির্বাচন করুন।') };
  }
  let parsed = document.getElementById('forceScan')?.checked
    ? {ok:false,lineCount:0} : await parseLandFilePdf(file);
  if (!parsed.ok && !parsed.lineCount) {
    const { scanAndReview } = await import('./scan.js');
    parsed = await scanAndReview(file);
  }
  if (!parsed.ok) return { ok: false, file, error: parsed.extractor==='OCR' ? parsed.error : tr('Check the required fields. ','আবশ্যক তথ্য যাচাই করুন। ')+(parsed.missing||[]).map(fieldLabel).join(', '), parsed };

  if(repo.parcels.some(p=>p.syntheticParcelKey===parsed.parcelKey && p.versions?.some(v=>v.deedNo===parsed.deed.no && v.sha256===doc.sha256)))
    return {ok:true,duplicate:true,file,parsed};
  const docMeta = { ...doc, uploadedByRole: ui.currentUser ? ui.currentUser.role : repo.getSettings().currentReviewerRole };
  await applyAction('importParsedLandFile', parsed, docMeta, { recalc });
  const alert = recalc ? repo.getAlerts().find(x => x.syntheticParcelKey === parsed.parcelKey) : null;
  return { ok: true, file, parsed, alert };
}

function riskOf(parcelKey) {
  const a = repo.getAlerts().find(x => x.syntheticParcelKey === parcelKey);
  return a ? { score: a.score, severity: a.severity, rules: a.rulesTriggered.map(r => formatRuleName(r.name)) } : { score: 0, severity: 'LOW', rules: [] };
}

export function renderImportResultCard(r, compact = false) {
  const fname = escHtml(r.file?.name || '');
  if (!r.ok) {
    return `
      <div class="doc-upload-error-banner" style="margin-bottom: 10px;">
        <div style="display:flex;align-items:center;gap:8px;font-weight:700;margin-bottom:4px;"><span><svg viewBox="0 0 24 24" fill="none" stroke="var(--red-accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg></span><span>${fname}</span></div>
        <div>${escHtml(r.error)}</div>
      </div>`;
  }
  if(r.duplicate) return `<p class="duplicate-notice">${fname} · ${tr('Already recorded. No duplicate added.','এই নথি আগেই যোগ করা হয়েছে। আবার যোগ করা হয়নি।')}</p>`;
  const p = r.parsed, d = p.deed;
  const risk = riskOf(p.parcelKey);
  const badge = risk.severity === 'HIGH' ? 'badge-high' : risk.severity === 'MEDIUM' ? 'badge-medium' : 'badge-low';
  const ts = p.testSheet && typeof p.testSheet.score === 'number' ? p.testSheet : null;
  const tsOk = ts && ts.score === risk.score;
  const fields = [
    ['Parcel Key', p.parcelKey], ['Deed No.', d.no], ['Date', d.date], ['Seller', d.seller], ['Buyer', d.buyer],
    ['Mouza', d.mouza], ['Plot / Khatian', `${d.plot} / ${p.khatian}`], ['Area (scanned copy)', `${d.area} ${tr('dec','শতক')}`],
    ['Registry volume area', d.volumeArea != null ? `${d.volumeArea} ${tr('dec','শতক')}` : '—'],
    ['Mutation', p.mutation && p.mutation.status ? `${formatStatus(p.mutation.status)} · ${p.mutation.area ?? '—'} ${tr('dec','শতক')} · ${tr('buyer','ক্রেতা')} ${p.mutation.buyer || '—'}` : formatStatus('RECORD_MISSING')],
    ['Survey rows', (p.porcha.rows || []).map(x => `${x.type} ${x.area}`).join(' · ') || '—'],
    ['Other deeds (NEC)', (p.nec.otherDeeds || []).length ? p.nec.otherDeeds.map(x => `${x.deedNo} → ${x.buyer}`).join(', ') : tr('none','নেই')],
    ['Chain of title', `${(p.chain || []).length} ${tr('transfer(s)','হস্তান্তর')}`],
    ['Printed hashes (unverified)', d.scannedSha && d.registrySha ? (d.scannedSha === d.registrySha ? tr('Match','মিলেছে') : tr('Mismatch','অমিল')) : tr('not stated','উল্লেখ নেই')],
  ];
  return `
    <div class="doc-upload-success-banner" style="margin-bottom: 12px; text-align:left;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
        <div style="display:flex;align-items:center;gap:8px;font-weight:700;"><span><svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:16px;height:16px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></span><span>${fname} — ${tr('detected and added','তথ্য পড়ে যোগ করা হয়েছে')}</span></div>
        <span class="badge ${badge}" style="font-size:11px;">${formatSeverity(risk.severity)} · ${risk.score}/100</span>
      </div>
      ${indicators(repo.alerts.find(a=>a.syntheticParcelKey===p.parcelKey))}
      ${risk.rules.length ? `<div style="font-size:11px;margin-bottom:6px;color:var(--zinc-300);">${tr('Findings','যাচাইয়ের ফল')} <strong>${risk.rules.map(escHtml).join(', ')}</strong></div>` : `<div style="font-size:11px;margin-bottom:6px;color:var(--emerald-accent);">${tr('No rules triggered.','কোনো অমিল শনাক্ত হয়নি।')}</div>`}
      ${ts ? `<div style="font-size:11px;margin-bottom:6px;color:${tsOk ? 'var(--emerald-accent)' : 'var(--gold-primary)'};">${tr('Test sheet','নমুনার প্রত্যাশিত স্কোর')} ${ts.score}/100 · ${tsOk ? tr('Match','মিলেছে') : tr('Different score','স্কোর ভিন্ন')}</div>` : ''}
      ${compact ? '' : `
      <div class="pdf-parsed-fields-grid" style="display:grid;grid-template-columns:150px 1fr;gap:3px 12px;font-size:11px;margin-top:8px;">
        ${fields.map(([k, v]) => `<div style="color:var(--zinc-400);">${escHtml(fieldLabel(k))}</div><div class="font-mono" style="color: var(--text-primary);word-break:break-all;">${escHtml(v)}</div>`).join('')}
      </div>`}
      ${p.warnings && p.warnings.length ? `<div style="font-size:11px;margin-top:8px;color:var(--gold-primary);display:flex;align-items:center;gap:4px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:13px;height:13px;vertical-align:middle;margin-right:3px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> <span>${p.warnings.map(escHtml).join(' ')}</span></div>` : ''}
      ${(() => { const _p = repo.getParcels().find(x => x.syntheticParcelKey === p.parcelKey); return _p ? renderTamperDiffPanel(_p, p.deed.no) : ''; })()}
      ${compact ? `<div style="font-size:11px;margin-top:6px;color:var(--zinc-300);">${fields.slice(0, 5).map(([k, v]) => `<strong>${escHtml(fieldLabel(k))}:</strong> ${escHtml(v)}`).join(' &nbsp;•&nbsp; ')}</div>
      <div style="margin-top:8px;"><button type="button" class="btn-secondary" style="padding:4px 10px;font-size:11px;" onclick="window.appGoTab('parcels')"><span class="btn-label">${tr('View parcels','জমির নথি দেখুন')} →</span></button></div>` : ''}
    </div>`;
}

window.appGoTab = function (tab) {
  if (tab === 'cases') ui.currentCaseFilter = 'ALL';
  window.appCloseModal();
  switchTab(tab);
};

async function runPdfImport(fileList) {
  const out = document.getElementById('pdfImportResults');
  const drop = document.getElementById('pdfDropZone');
  const files = Array.from(fileList || []);
  if (!files.length || !out) return;

  out.innerHTML = `<div style="padding:10px;font-size:12px;color:var(--gold-primary);display:flex;align-items:center;gap:8px;"><span class="status-pulse-dot pulse-gold"></span><span>${tr('Checking files…','ফাইল যাচাই করা হচ্ছে…')}</span></div>`;
  if (drop) drop.style.opacity = '0.6';

  const results = [];
  for (const f of files) {
    try { results.push(await autoImportPdf(f, null, { recalc: false })); }
    catch (e) { results.push({ ok: false, file: f, error: 'Unexpected error: ' + (e && e.message ? e.message : e) }); }
  }

  updateBadge();
  if (ui.currentTab === 'overview') {
    refreshOverviewDashboard();
  }

  const okCount = results.filter(r => r.ok && !r.duplicate).length;
  out.innerHTML = `
    <div style="font-size:12px;font-weight:700;color: var(--text-primary);margin:6px 0 10px;">
      ${tr('Imported','যোগ হয়েছে')} · ${okCount}/${results.length}
    </div>
    ${results.map(r => renderImportResultCard(r)).join('')}
    ${okCount ? `<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:6px;">
      <button type="button" class="btn-secondary" onclick="window.appGoTab('cases')"><span class="btn-label">${tr('Review cases','কেস দেখুন')}</span></button>
      <button type="button" class="btn-gold" onclick="window.appGoTab('parcels')"><span class="btn-label">${tr('View parcels','জমির নথি দেখুন')} →</span></button>
    </div>` : ''}`;
  if (drop) drop.style.opacity = '1';
  const input = document.getElementById('pdfImportInput');
  if (input) input.value = '';
}

export function openPdfImportModal() {
  modalContainer.style.display = 'flex';
  modalContainer.className = 'modal-overlay';
  modalContainer.innerHTML = `
    <div class="modal-content" style="padding: 28px; max-width: 760px;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;border-bottom:1px solid var(--border-subtle);padding-bottom:16px;margin-bottom:18px;">
        <div>
          <span class="badge badge-gold" style="font-size:10px;margin-bottom:6px;">${tr('PDF intake','পিডিএফ থেকে তথ্য')}</span>
          <h2 style="font-size:20px;font-weight:800;color: var(--text-primary);margin-top:4px;">${tr('Import land records','জমির নথি যোগ করুন')}</h2>
          <div style="font-size:12px;color:var(--zinc-400);">${tr('Check deeds, surveys, mutation records and transfer history. Review scanned text before saving.','দলিল, পর্চা, নামজারি ও হস্তান্তরের ইতিহাস যাচাই করুন। স্ক্যান থেকে পাওয়া লেখা সংরক্ষণের আগে মিলিয়ে নিন।')}</div>
        </div>
        <button onclick="window.appCloseModal()" style="background:none;border:none;color:var(--zinc-400);font-size:20px;cursor:pointer;display:flex;align-items:center;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:18px;height:18px;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <label style="display:block;margin:12px 0">
        <input type="checkbox" id="forceScan"> ${tr('Use OCR for partially scanned PDFs','আংশিক স্ক্যান করা পিডিএফেও ওসিআর ব্যবহার করুন')}
      </label>
      <label id="pdfDropZone" for="pdfImportInput" style="display:block;border:2px dashed var(--border-subtle);border-radius:12px;padding:34px 16px;text-align:center;cursor:pointer;transition:all .15s;">
        <div style="display:flex;justify-content:center;margin-bottom:6px;">
          <!-- Dazzle Line: Upload Cloud -->
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:40px;height:40px;opacity:0.6;">
            <polyline points="16 16 12 12 8 16"/>
            <line x1="12" y1="12" x2="12" y2="21"/>
            <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>
          </svg>
        </div>
        <div style="font-weight:700;color: var(--text-primary);margin-top:6px;">${tr('Drop PDFs here or browse files','এখানে পিডিএফ ছাড়ুন বা ফাইল বেছে নিন')}</div>
        <div style="font-size:11px;color:var(--zinc-400);margin-top:4px;">${tr('Up to 15 MB per file · 10 scanned pages · Read locally','প্রতি ফাইল সর্বোচ্চ ১৫ এমবি · ১০টি স্ক্যান করা পৃষ্ঠা · এই ব্রাউজারেই পড়া হবে')}</div>
        <input type="file" id="pdfImportInput" accept=".pdf,application/pdf" multiple style="display:none;">
      </label>
      <div id="pdfImportResults" style="margin-top:16px;"></div>
    </div>`;

  const zone = document.getElementById('pdfDropZone');
  const input = document.getElementById('pdfImportInput');
  input.addEventListener('change', () => runPdfImport(input.files));
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.style.borderColor = 'var(--gold-primary)'; zone.style.background = 'rgba(212,175,55,0.06)'; }));
  ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.style.borderColor = ''; zone.style.background = ''; }));
  zone.addEventListener('drop', e => runPdfImport(e.dataTransfer.files));
}
window.appOpenPdfImport = openPdfImportModal;

// Manual-intake form: picking a PDF pre-fills every field it can detect
modalContainer.addEventListener('change', async (e) => {
  if (!e.target || e.target.id !== 'intakeFileInput') return;
  const confirmed = document.getElementById('confirmedRegistered');
  if (confirmed) confirmed.checked=false;
  const file = e.target.files && e.target.files[0];
  if (!file || !/\.pdf$/i.test(file.name)) return;
  const validation = await validateUploadedDocument(file, 'Registered Sale Deed');
  if (!validation.isValid) return;
  let parsed = await parseLandFilePdf(file);
  if (!parsed.ok && !parsed.lineCount) {
    const { scanAndReview } = await import('./scan.js');
    parsed = await scanAndReview(file,true);
  }
  if (!e.target.isConnected || file !== e.target.files[0]) return;
  if (!parsed.ok) return;
  const d = parsed.deed;
  const set = (id, v) => { const el = document.getElementById(id); if (el && v !== null && v !== undefined && v !== '') el.value = v; };
  set('intakePlotDag', d.plot); set('intakeMouza', d.mouza); set('intakeDistrict', d.district);
  set('intakeKhatian', parsed.khatian); set('intakeDeedNo', d.no); set('intakeDeedDate', d.date);
  set('intakeSeller', d.seller); set('intakeBuyer', d.buyer); set('intakeArea', d.area);
  if (parsed.mutation && parsed.mutation.status) {
    const sel = document.getElementById('intakeMutationStatus');
    if (sel && Array.from(sel.options).some(o => o.value === parsed.mutation.status)) sel.value = parsed.mutation.status;
  }
  const cat = document.getElementById('intakeDocCategory');
  if (cat) cat.value = 'Registered Sale Deed';
});
