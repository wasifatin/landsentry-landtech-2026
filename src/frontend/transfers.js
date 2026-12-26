import { formatRuleName, evidenceText } from './format.js';
import { getLanguage, t } from '../i18n/translations.js';
import { escHtml as e } from '../components/UploadComparison.js';
import { repo, tabContainer, pageTitle, pageSubtitle } from './context.js';
import { transferOrder, conflictingDeeds, checkRapidTransfers, reconciliationRows, fingerprintKey } from '../rules/riskEngine.js';

export const tr = (en,bn) => getLanguage()==='bn' ? bn : en;
export function documentState(f) {
  if (f.integrityStatus==='MISMATCH' || (f.referenceSha256 && f.observedSha256 && f.referenceSha256!==f.observedSha256))
    return tr('Hash mismatch','হ্যাশে অমিল');
  if (f.integrityStatus==='METADATA_INCONSISTENCY') return tr('Conflicting fields','তথ্যে অমিল');
  if (!f.referenceSha256 || !f.observedSha256) return tr('Unverified','যাচাই করা হয়নি');
  if (f.importSource==='PDF_IMPORT') return tr('Printed hashes match · Unverified','মুদ্রিত হ্যাশে মিল · সত্যতা যাচাই হয়নি');
  return f.id.startsWith('doc-') ? tr('Demo reference matches','নমুনা কপির সঙ্গে মিল') : tr('Unverified','যাচাই করা হয়নি');
}

export function parcelEvidence(p) {
  const belongs = r=>r.syntheticParcelKey===p.syntheticParcelKey;
  const deeds = repo.deeds.filter(belongs);
  const conflict = conflictingDeeds(p,deeds);
  const legs = repo.transfers.filter(belongs).map(x=>({...x,deedNo:x.deedNo||x.deedId}));
  for (const d of deeds) {
    if (!legs.some(l=>l.deedNo===d.deedNo)) legs.push({...d,eventDate:d.deedDate});
  }
  legs.sort(transferOrder);
  const settings = repo.settings;
  return {legs,conflict,rows:reconciliationRows(p,repo.registrations,repo.mutations),
    docs:repo.fingerprints.filter(f=>fingerprintKey(f)===p.syntheticParcelKey),
    rapid:checkRapidTransfers(p,repo.transfers,settings.rapidTransferCountThreshold,settings.rapidTransferWindowDays,settings.weightRapidTransfer)};
}

function branches({legs,conflict,rapid},mode) {
  const items = mode==='rapid' && rapid ? rapid.windowTransfers : legs;
  const groups = new Map();
  for (const d of conflict) {
    const key = d.sellerAlias || '—';
    groups.set(key,[...(groups.get(key)||[]),d]);
  }
  const forks = mode==='rapid' ? '' : [...groups].map(([seller,list])=>`
    <div class="branch"><strong>${e(seller)}</strong><div>${list.map(d=>`
      <div><b>${e(d.buyerAlias)}</b> · ${e(d.deedNo)} · ${e(d.deedDate)}</div>`).join('')}</div></div>`).join('');
  return forks + (items.length ? `<ol class="chain">${items.map(x=>`
    <li><small>${e(x.eventDate||'—')} · ${e(x.deedNo||x.deedId)}</small>
    <strong>${e(x.sellerAlias||'—')} → ${e(x.buyerAlias||'—')}</strong></li>`).join('')}</ol>`
    : tr('No transfer history available.','হস্তান্তরের ইতিহাস পাওয়া যায়নি।'));
}

function records(rows) {
  if (!rows.length) return tr('No registration records available.','নিবন্ধনের তথ্য পাওয়া যায়নি।');
  return `<div class="comparison">${rows.map(({reg,mut,issue})=>`
    <section><strong>${e(reg.deedRef)}</strong>
    <div>${tr('Deed','দলিল')} · ${e(reg.buyerAlias)} · ${e(reg.area)} ${tr('decimals','শতক')}</div>
    <div>${tr('Mutation','নামজারি')} · ${mut?.isRecordPresent ? e(mut.buyerAlias)+' · '+e(mut.area)+' · '+e(mut.mutationStatus) : tr('Record unavailable','তথ্য পাওয়া যায়নি')}</div>
    <b class="${issue?'attention':'clear'}">${issue?tr('Review required','পর্যালোচনা প্রয়োজন'):tr('Fields match','তথ্যে মিল আছে')}</b>
    ${issue?'<p>'+issue.evidence.map(item=>e(evidenceText(item))).join('<br>')+'</p>':''}</section>`).join('')}</div>`;
}

export function investigation(p,a) {
  const info = parcelEvidence(p);
  return `<div class="investigation">
    ${a.reopenedFor?.length?`<p class="attention">${tr('Reopened after new evidence','নতুন তথ্যের ভিত্তিতে আবার খোলা হয়েছে')} · ${e(a.reopenedFor.join(', '))}</p>`:''}
    <div class="line"><b>${e(p.demoDistrict)} · ${e(p.demoMouza)} · ${tr('Plot','দাগ')} ${e(p.plotDagNo)}</b>
    <button class="btn-gold" id="caseReport">${tr('Download PDF report','পিডিএফ প্রতিবেদন নিন')}</button></div>
    <h3>${tr('Ownership history','মালিকানা হস্তান্তরের ইতিহাস')}</h3>
    ${p.ownershipDisputed?'<p class="attention">'+tr('Ownership disputed · Review competing claims','মালিকানা নিয়ে বিরোধ · দাবিগুলো যাচাই করুন')+'</p>':''}
    ${a.rulesTriggered.filter(r=>r.ruleId==='TITLE_REVIEW').map(r=>r.evidence.map(v=>'<p class="attention">'+e(evidenceText(v))+'</p>').join('')).join('')}
    ${branches(info)}
    <h3>${tr('Deed and mutation records','দলিল ও নামজারি')}</h3>${records(info.rows)}
    <h3>${tr('Document checks','নথি যাচাই')}</h3>
    ${info.docs.map(f=>`<p>${e(f.documentTitle)} · ${documentState(f)}</p>`).join('')||tr('No fingerprints recorded.','হ্যাশ পাওয়া যায়নি।')}
    <h3>${tr('Evidence by rule','ঝুঁকির কারণ ও প্রমাণ')}</h3>
    ${a.rulesTriggered.map(r=>`<details><summary>${e(formatRuleName(r.name))} · +${r.weight}</summary><p>${r.evidence.map(item=>e(evidenceText(item))).join('<br>')}</p></details>`).join('')}
    </div>`;
}

function analysis(mode,title) {
  pageTitle.textContent=t(title+'Title');
  pageSubtitle.textContent=t(title+'Subtitle');
  const all = repo.parcels.map(p=>({p,info:parcelEvidence(p),a:repo.alerts.find(a=>a.syntheticParcelKey===p.syntheticParcelKey)}));
  const flagged = ({info})=>mode==='rapid'?!!info.rapid:mode==='double'?!!info.conflict.length:info.rows.some(x=>x.issue);
  all.sort((a,b)=>Number(flagged(b))-Number(flagged(a)));
  const settings=repo.settings;
  tabContainer.innerHTML=`<section class="glass-panel-static investigation">
    <div class="line"><h3>${all.filter(flagged).length} / ${all.length} · ${tr('Parcels to review','পর্যালোচনার জন্য জমি')}</h3>
    ${all.length?`<select id="parcelChoice" aria-label="${tr('Parcel','জমি')}">${all.map(({p},i)=>`<option value="${i}">${e(p.syntheticParcelKey)} · ${e(p.demoMouza)}</option>`).join('')}</select>`:''}</div>
    <div id="analysisDetail"></div></section>`;
  const target=tabContainer.querySelector('#analysisDetail');
  if (!all.length) {target.textContent=tr('Import a land record to begin.','শুরু করতে জমির নথি যোগ করুন।');return;}
  function show(i) {
    const {p,info,a}=all[i];
    const match=flagged(all[i]);
    const rule = mode==='rapid'?info.rapid:a?.rulesTriggered.find(r=>r.ruleId===(mode==='double'?'DOUBLE_SELLING':'REG_MUTATION_MISMATCH'));
    const insufficient = mode==='rapid' ? repo.transfers.filter(x=>x.syntheticParcelKey===p.syntheticParcelKey).length<settings.rapidTransferCountThreshold :
      mode==='double' ? repo.deeds.filter(x=>x.syntheticParcelKey===p.syntheticParcelKey && x.saleStatus==='REGISTERED').length<2 : !info.rows.length;
    target.innerHTML=`<p class="${match?'attention':''}">${match?tr('Review required','পর্যালোচনা প্রয়োজন'):insufficient?tr('Insufficient records','পর্যাপ্ত তথ্য নেই'):tr('No conflict detected','কোনো অমিল পাওয়া যায়নি')} · +${rule?.weight||0}</p>
      ${mode==='rapid'?`<p>${tr('Threshold','সীমা')} · ${settings.rapidTransferCountThreshold} ${tr('transfers within','টি হস্তান্তর')} ${settings.rapidTransferWindowDays} ${tr('days','দিনের মধ্যে')}</p>
        ${info.rapid?`<h3>${info.rapid.windowTransfers.length} ${tr('transfers in','টি হস্তান্তর')} ${info.rapid.spanDays} ${tr('days','দিনে')}</h3>`:''}`:''}
      ${mode==='recon'?records(info.rows):branches(info,mode)}
      ${a?`<button id="inspectCase" class="btn-gold">${tr('Open case','কেস দেখুন')} · ${e(a.id)}</button>`:''}`;
    if(a) target.querySelector('#inspectCase').onclick=()=>window.appOpenCaseModal(a.id);
  }
  tabContainer.querySelector('select').onchange=event=>show(Number(event.target.value));
  show(0);
}

export const renderDoubleSelling=()=>analysis('double','doubleSelling');
export const renderRapidTransfers=()=>analysis('rapid','rapidTransfers');
export const renderReconciliation=()=>analysis('recon','reconciliation');
