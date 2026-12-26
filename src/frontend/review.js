import {getLanguage} from '../i18n/translations.js';
import {formatRuleName,formatSeverity,formatStatus,evidenceText} from './format.js';
import {escHtml as escape} from '../components/UploadComparison.js';
import {repo} from './context.js';

const tr=(en,bn)=>getLanguage()==='bn'?bn:en;
export function warnings(a){
  if(!a)return [];
  const ids=new Set(a.rulesTriggered.map(r=>r.ruleId));
  const p=repo.parcels.find(p=>p.syntheticParcelKey===a.syntheticParcelKey);
  const changes=new Set(p?.versions?.flatMap(v=>v.changes?.map(c=>c.field)??[]));
  const labels=[];
  if(ids.has('DOCUMENT_INTEGRITY')) {
    labels.push(tr('Document discrepancy detected','নথিতে অমিল পাওয়া গেছে'));
    if(changes.has('consideration')) labels.push(tr('Amount changed','দলিলের মূল্য পরিবর্তিত'));
    if(changes.has('boundaries')) labels.push(tr('Boundaries changed','সীমানা পরিবর্তিত'));
    if(repo.fingerprints.some(f=>f.syntheticParcelKey===a.syntheticParcelKey&&f.referenceSha256&&f.observedSha256&&f.referenceSha256!==f.observedSha256))
      labels.push(tr('Hash mismatch','হ্যাশে অমিল'));
  }
  if(p?.ownershipDisputed)labels.push(tr('Ownership conflict','মালিকানায় বিরোধ'));
  if(labels.length||ids.has('TITLE_REVIEW'))labels.push(tr('Manual verification required','নথি হাতে যাচাই করুন'));
  return labels;
}

export function indicators(a,short=false){
  const labels=warnings(a);
  return labels.length?'<div class="review-flags">'+(short?labels.slice(0,1):labels).map(label=>'<strong>'+label+'</strong>').join('')+'</div>':'';
}

export function mobileCases(alerts){
  if(!alerts.length)return '';
  return `<div class="mobile-cases">${alerts.map(a=>`<article>
    <strong>${escape(a.syntheticParcelKey)}</strong>
    <div>${a.score}/100 · ${formatSeverity(a.severity)} · ${formatStatus(a.status)}</div>
    ${indicators(a)}
    <details><summary>${tr('Show evidence','প্রমাণ দেখুন')} (${a.rulesTriggered.length})</summary>
      ${a.rulesTriggered.map(r=>`<p><b>${formatRuleName(r.name)}</b> · +${r.weight}</p>
      ${r.evidence.map(v=>'<p>'+escape(evidenceText(v))+'</p>').join('')}`).join('')}
    </details>
    <button class="btn-gold" onclick="window.appOpenCaseModal('${escape(a.id)}')">${tr('Review case','কেস দেখুন')}</button>
  </article>`).join('')}</div>`;
}
