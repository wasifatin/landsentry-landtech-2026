import {fieldLabel} from '../frontend/fields.js';
import {warnings} from './review.js';
import { formatRuleName, formatStatus, formatSeverity, evidenceText } from './format.js';
import { PDFDocument } from 'pdf-lib';
import { parcelEvidence, documentState, tr } from './transfers.js';
import { ui } from './context.js';

// Canvas shapes Bengali conjuncts using the same locally bundled fonts as the case view.
export async function downloadReport(p,a,logs) {
  await Promise.all(['500','800'].map(weight=>document.fonts.load(weight+' 25px "Noto Sans Bengali Variable"','জমি')));
  await document.fonts.ready;
  const pdf = await PDFDocument.create();
  const now = new Date().toISOString();
  pdf.setTitle('LandSentry '+a.id);
  const canvas=document.createElement('canvas');
  canvas.width=1240;
  canvas.height=1754;
  const g=canvas.getContext('2d');
  let y;
  function begin() {
    g.fillStyle='#fff'; g.fillRect(0,0,1240,1754);
    g.fillStyle='#143832'; g.fillRect(0,0,1240,132);
    g.fillStyle='#f2d8a0'; g.font='800 44px "Manrope Variable"'; g.fillText('LandSentry',76,83);
    g.font='600 22px "Manrope Variable"'; g.fillText(a.id,765,80);
    g.fillStyle='#576963'; g.font='20px Manrope'; g.fillText(now+'     /     '+(pdf.getPageCount()+1),76,1700);
    y=190;
  }
  async function finish() {
    const image=await pdf.embedPng(canvas.toDataURL('image/png'));
    pdf.addPage([620,877]).drawImage(image,{x:0,y:0,width:620,height:877});
  }
  async function line(text,heading=false) {
    const font=(heading?'800 32px':'500 25px')+' "Manrope Variable", "Noto Sans Bengali Variable", sans-serif';
    if(heading)y+=16;
    const flush=async str=>{
      if(y>1620){await finish();begin();}
      g.fillStyle=heading?'#126452':'#273c39';g.font=font;
      g.fillText(str,76,y);y+=heading?56:41;
    };
    for (const row of String(text).split('\n')) {
      let str='';
      g.font=font;
      for (const token of row.split(/(\s+)/)) {
        if(str && g.measureText(str+token).width>1080){await flush(str.trimEnd());str='';}
        if (!str && !token.trim()) continue;
        if(g.measureText(token).width<=1080) {str+=token;continue;}
        for(const {segment} of new Intl.Segmenter('bn',{granularity:'grapheme'}).segment(token)) {
          if(g.measureText(str+segment).width>1080){await flush(str);str='';}
          str+=segment;
        }
      }
      await flush(str);
    }
  }
  begin();
  const data=parcelEvidence(p);
  await line((ui.demo?'DEMO · ':'')+tr('Investigation report','তদন্ত প্রতিবেদন')+'   /   '+a.score+' / 100 · '+formatSeverity(a.severity),true);
  await line([p.syntheticParcelKey,p.demoDistrict,p.demoMouza,tr('Plot','দাগ')+' '+p.plotDagNo].join(' · '));
  await line(formatStatus(a.status)+' · '+a.assignedReviewerAlias);
  await line(tr('For review only. This report cannot establish ownership or fraud.','শুধু পর্যালোচনার জন্য। এটি মালিকানা বা জালিয়াতির প্রমাণ নয়।'));
  await line(tr('Risk and evidence','ঝুঁকি ও প্রমাণ'),true);
  for(const flag of warnings(a)) await line(flag,true);
  for(const rule of a.rulesTriggered){
    await line('+'+rule.weight+'   '+formatRuleName(rule.name));
    for(const item of rule.evidence) await line('• '+evidenceText(item));
  }
  await line(tr('Transfers','হস্তান্তর'),true);
  for(const d of data.legs) await line([d.eventDate,d.deedNo,d.sellerAlias+' → '+d.buyerAlias].join(' · '));
  await line(tr('Registration and mutation','নিবন্ধন ও নামজারি'),true);
  for(const {reg,mut,issue} of data.rows) await line([reg.deedRef,reg.buyerAlias,reg.area,mut?.buyerAlias||'—',mut?.area??'—',issue?.name||tr('Match','মিল আছে')].join(' · '));
  await line(tr('Documents','নথিপত্র'),true);
  if(!data.docs.length) await line(tr('No independent fingerprint supplied.','তুলনার জন্য স্বতন্ত্র হ্যাশ পাওয়া যায়নি।'));
  for(const f of data.docs) await line([f.documentTitle,documentState(f),f.sourceFileSha256].filter(Boolean).join(' · '));
  for(const v of p.versions||[]) for(const c of v.changes||[]) await line(v.deedNo+' · '+fieldLabel(c.label)+' · '+c.before+' → '+c.after);
  await line(tr('Review history','পর্যালোচনার ইতিহাস'),true);
  await line(evidenceText(a.notes||'—'));
  for(const log of logs) await line([log.timestamp,log.actorAlias,log.details].join(' · '));
  await finish();
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([await pdf.save()],{type:'application/pdf'}));
  link.download='LandSentry-'+a.id+'.pdf';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
