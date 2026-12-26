import { LandRepository } from '../repository/storage.js';
import { parseLandFilePdf } from '../repository/pdfIngest.js';
import { validateUploadedDocument } from '../repository/fileValidator.js';
import { ui, repo, tabContainer } from './context.js';
import { tr } from './transfers.js';

export const files = [
  ['1_HIGH_RISK_land_file','Multiple conflicts','একাধিক অমিল'],
  ['2_JUST_MEDIUM_RISK_land_file','Area mismatch','জমির পরিমাণে অমিল'],
  ['3_MEDIUM_RISK_land_file','Document mismatch','নথিতে অমিল'],
  ['4_LOW_RISK_land_file','Survey variance','জরিপে অমিল'],
  ['Clean_Risk_Free_Land_File','Clean record','অমিল নেই'],
  ['6_SELLER_NOT_OWNER_land_file','Seller mismatch','বিক্রেতার তথ্যে অমিল'],
  ['7A_REFERENCE_COPY_land_file','Original copy','প্রথম কপি'],
  ['7B_ALTERED_COPY_land_file','Revised copy','পরিবর্তিত কপি'],
  ['8_FORKED_CHAIN_land_file','Competing sales','এক জমি, দুই ক্রেতা'],
  ['9_LAWFUL_RESALE_land_file','Sequential resale','ধারাবাহিক বিক্রয়']
].map(([id,en,bn],i)=>({id,en,bn,phase:i<5?1:2,url:'/samples/phase'+(i<5?1:2)+'/'+id+'.pdf'}));

let pending;
export function readSamples() {
  pending ??= Promise.all(files.map(async item=>{
    const response=await fetch(item.url);
    if (!response.ok) throw new Error(item.id);
    const file=new File([await response.blob()],item.id+'.pdf',{type:'application/pdf'});
    const result=await validateUploadedDocument(file,'Example');
    const parsed=await parseLandFilePdf(file);
    if(!result.isValid || !parsed.ok) throw new Error(item.id);
    return {...item,parsed,doc:result.document};
  })).catch(error=>{pending=null;throw error;});
  return pending;
}

export async function loadExamples(user) {
  const samples=await readSamples();
  const data=new LandRepository();
  data.settings.currentReviewerRole=user.role;
  data.settings.reviewerAlias=user.username;
  for(const item of samples) data.importParsedLandFile(item.parsed,item.doc,{recalc:false});
  data.recalculateAllAlerts();
  return data;
}

function showFile(item) {
  const key=item.parsed.parcelKey;
  const parcel=repo.parcels.find(p=>p.syntheticParcelKey===key);
  const alert=repo.alerts.find(a=>a.syntheticParcelKey===key);
  if (item.id.startsWith('7A')) return window.open(item.url,'_blank','noopener');
  if(alert) window.appOpenCaseModal(alert.id);
  else if(parcel) window.appOpenParcel(parcel.id);
  else window.open(item.url,'_blank','noopener');
}

export function mountScenarios(refresh) {
  const section=document.createElement('section');
  section.className='examples';
  const buttons= [tr('Phase 1','পর্ব ১'),tr('Phase 2','পর্ব ২')];
  section.innerHTML=`<div class="examples-head"><strong>${tr('Example deeds','নমুনা দলিল')}</strong>
    ${buttons.map((title,i)=>`<button data-phase="${i+1}" aria-expanded="false">${title}</button>`).join('')}
    <a href="/samples/LandSentry-examples.zip" download>${tr('Download all','সব ডাউনলোড করুন')} ↓</a></div>
    <div class="examples-list" hidden></div>`;
  const list=section.querySelector('.examples-list');
  for(const button of section.querySelectorAll('button[data-phase]')) button.onclick=async()=>{
    const hide=button.getAttribute('aria-expanded')==='true';
    for(const x of section.querySelectorAll('button[data-phase]')) x.setAttribute('aria-expanded',String(x===button&&!hide));
    list.hidden=hide;
    if(hide) return;
    list.textContent='…';
    try {
      const data=await readSamples();
      if(button.getAttribute('aria-expanded')!=='true')return;
      list.replaceChildren();
      for(const item of data.filter(x=>x.phase===Number(button.dataset.phase))) {
        const row=document.createElement('div');
        const link=document.createElement('a');
        link.href=item.url;link.download=item.id+'.pdf';link.textContent='PDF ↓';
        const view=document.createElement('button');
        view.dataset.example=item.id;
        view.textContent=(item.id.startsWith('Clean')?'5':item.id.split('_')[0])+' · '+tr(item.en,item.bn);
        view.onclick=async()=>{
          if(!ui.demo) {
            const sample=await loadExamples(ui.currentUser);
            ui.demo=true;
            Object.assign(repo,sample);
            refresh();
          }
          showFile(item);
        };
        row.append(view,link);list.append(row);
      }
    }catch {list.textContent=tr('Unable to load examples. Please retry.','নমুনা পড়া যায়নি। আবার চেষ্টা করুন।');}
  };
  tabContainer.prepend(section);
}

export function demoNotice() {
  if(!ui.demo || import.meta.env.MODE==='demo') return;
  let notice=document.getElementById('demoNoticeActive');
  if(!notice) {
    notice=document.createElement('div');
    notice.id='demoNoticeActive';
    notice.className='scenario-bar';
    tabContainer.before(notice);
  }
  notice.innerHTML='<button>'+tr('Return to saved records','সংরক্ষিত নথিতে ফিরুন')+'</button>';
  notice.querySelector('button').onclick=()=>location.reload();
}
