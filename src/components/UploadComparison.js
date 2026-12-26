import {fieldLabel as translateField} from '../frontend/fields.js';
import { getLanguage } from '../i18n/translations.js';
export const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Render the "Upload comparison" panel for a parcel with tamperDiff data.
 * Shows field-level before/after comparison between baseline and presented copies.
 */
export function renderTamperDiffPanel(parcel, deedNo) {
  if (parcel?.versions?.length) {
    const versions = parcel.versions.filter(v => !deedNo || v.deedNo === deedNo);
    return versions.map((v,i) => {
      const baseline = versions.find(x => x.deedNo === v.deedNo);
      if (baseline === v) return '<p>' + escHtml(v.deedNo) + ' · ' +
        (getLanguage() === 'bn' ? 'প্রথম আপলোড যাচাই করা হয়নি' : 'First upload unverified') + '</p>';
      return comparison({tamperDiff:{...v, baselineFile:baseline.fileName, suspectFile:v.fileName}});
    }).join('');
  }
  return comparison(parcel);
}

function comparison(parcel) {
  if (!parcel || !parcel.tamperDiff) return '';
  const diff = parcel.tamperDiff;
  const hasDiffs = diff.changes && diff.changes.length > 0;
  const isBn = getLanguage() === 'bn';
  const headerText = hasDiffs
    ? (isBn ? `${diff.changes.length}টি ক্ষেত্রে প্রথম অযাচাইকৃত কপি থেকে ভিন্নতা রয়েছে` : `${diff.changes.length} field(s) differ from the first unverified upload`)
    : (isBn ? 'প্রথম অযাচাইকৃত কপি থেকে কোনো ভিন্নতা নেই' : 'No differences from the first unverified upload');
  const headerColor = hasDiffs ? 'var(--red-accent)' : 'var(--emerald-accent)';
  const borderColor = hasDiffs ? 'rgba(185, 28, 28, 0.35)' : 'rgba(16, 185, 129, 0.3)';
  const bgColor = hasDiffs ? 'rgba(239, 68, 68, 0.06)' : 'rgba(16, 185, 129, 0.06)';
  const panelTitle = isBn ? 'আপলোড তুলনা' : 'Upload comparison';
  const noteText = isBn
    ? 'ফিঙ্গারপ্রিন্ট অমিল বলে কপিগুলো ভিন্ন; এই প্যানেল দেখায় কোথায় ভিন্নতা।'
    : 'This comparison cannot establish authenticity.';

  let tableRows = '';
  if (hasDiffs) {
    const fieldLabel = isBn ? 'ক্ষেত্র' : 'Field';
    const regLabel = isBn ? 'প্রথম অযাচাইকৃত কপি' : 'First upload (unverified)';
    const presLabel = isBn ? 'প্রদত্ত কপি' : 'Presented Copy';
    tableRows = `
      <div class="table-responsive" style="overflow-x: auto; width: 100%;">
        <table style="width:100%;min-width:380px;border-collapse:collapse;font-size:12px;margin-top:8px;">
          <thead><tr style="border-bottom:1px solid var(--border-subtle);">
            <th style="text-align:left;padding:6px 8px;color:var(--zinc-400);font-weight:700;">${fieldLabel}</th>
            <th style="text-align:left;padding:6px 8px;color:var(--zinc-400);font-weight:700;">${regLabel}</th>
            <th style="text-align:left;padding:6px 8px;color:var(--zinc-400);font-weight:700;">${presLabel}</th>
          </tr></thead>
          <tbody>${diff.changes.map(c => `
            <tr style="border-bottom:1px solid var(--border-subtle);">
              <td style="padding:6px 8px;color: var(--text-primary);font-weight:600;">${escHtml(translateField(c.label))}</td>
              <td style="padding:6px 8px;color:var(--zinc-300);" class="font-mono">${escHtml(c.before || '—')}</td>
              <td style="padding:6px 8px;color:var(--red-accent);font-weight:700;background:rgba(239,68,68,0.08);" class="font-mono">${escHtml(c.after || '—')}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  return `
    <div style="background:${bgColor};border:1px solid ${borderColor};border-radius:10px;padding:16px;margin-top:14px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
        <span style="font-size:15px;display:flex;align-items:center;">${hasDiffs ? '<svg viewBox="0 0 24 24" fill="none" stroke="var(--red-accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:15px;height:15px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'}</span>
        <span style="font-size:13px;font-weight:800;color: var(--text-primary);">${panelTitle}</span>
        <span class="badge ${hasDiffs ? 'badge-high' : 'badge-low'}" style="font-size:10px;">${headerText}</span>
      </div>
      <div style="font-size:11px;color:var(--zinc-400);margin-bottom:6px;">
        ${isBn ? 'বেসলাইন' : 'Baseline'}: <span class="font-mono" style="color:var(--zinc-300);">${escHtml(diff.baselineFile)}</span>
        &nbsp;→&nbsp;${isBn ? 'তুলনাকৃত' : 'Compared'}: <span class="font-mono" style="color:var(--zinc-300);">${escHtml(diff.suspectFile)}</span>
      </div>
      ${tableRows}
      <div style="font-size:11px;color:var(--zinc-500);margin-top:8px;font-style:italic;display:flex;align-items:center;gap:4px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:middle;margin-right:4px;"><line x1="9" y1="18" x2="15" y2="18"/><line x1="10" y1="22" x2="14" y2="22"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg> ${noteText}</div>
    </div>`;
}
