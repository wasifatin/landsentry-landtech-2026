import { LandRepository } from '../repository/storage.js';
import { ui, repo, tabContainer } from './context.js';
import { tr } from './transfers.js';

const scenarios = [
  ['clean','Clean sale','অমিল নেই'],
  ['fork','Competing sales','এক জমি, দুই ক্রেতা'],
  ['rapid','Rapid transfers','দ্রুত হস্তান্তর'],
  ['copy','Altered copy','পরিবর্তিত দলিল'],
  ['mutation','Mutation conflict','নামজারিতে অমিল']
];

export function scenarioData(key) {
  const r = new LandRepository();
  const buyers = key==='rapid' ? ['Nila','Rafi','Mina'] : key==='fork' ? ['Nila','Mina'] : ['Nila'];
  const chain=[];
  for (const [i,buyer] of buyers.entries()) {
    const seller=key==='rapid' && i ? buyers[i-1] : 'Hasan';
    const date='2026-01-'+String(2+i*10).padStart(2,'0');
    const no='DEMO-'+(i+1);
    chain.push({seller,buyer,date,deedNo:no});
    const parsed={parcelKey:'DEMO-213',khatian:'K-41',nec:{otherDeeds:[]},chain:[...chain],
      deed:{no,seller,buyer,date,status:'REGISTERED',district:'Dhaka',mouza:'Uttara',plot:'213',area:10},
      mutation:{status:'APPROVED',area:10,buyer:key==='mutation'?'Rafi':buyer}};
    r.importParsedLandFile(parsed,{name:no+'.pdf'});
    if(key==='copy') {
      parsed.deed.area=18;
      r.importParsedLandFile(parsed,{name:'Revised copy.pdf'});
    }
  }
  return r;
}

export function mountScenarios(refresh) {
  const section=document.createElement('section');
  section.className='scenario-bar';
  section.innerHTML='<strong>'+tr('Try a demo','নমুনা দেখুন')+'</strong>';
  for (const [key,en,bn] of scenarios) {
    const button=document.createElement('button');
    button.textContent=tr(en,bn);
    button.dataset.scenario=key;
    button.onclick=()=>{
      const sample=scenarioData(key);
      sample.settings.currentReviewerRole=ui.currentUser.role;
      sample.settings.reviewerAlias=ui.currentUser.username;
      ui.demo=true;
      Object.assign(repo,sample);
      refresh();
      if (repo.alerts.length) window.appOpenCaseModal(repo.alerts[0].id);
      else window.appOpenParcel(repo.parcels[0].id);
    };
    section.append(button);
  }
  tabContainer.prepend(section);
}

export function demoNotice() {
  let notice=document.getElementById('demoNoticeActive');
  if (!ui.demo) return;
  if (!notice) {
    notice=document.createElement('div');
    notice.id='demoNoticeActive';
    notice.className='scenario-bar';
    tabContainer.before(notice);
  }
  notice.innerHTML='<strong>'+tr('Demo only · Changes stay in this tab','নমুনা · পরিবর্তন শুধু এই ট্যাবে থাকবে')+'</strong><button>'+tr('Return to saved records','সংরক্ষিত নথিতে ফিরুন')+'</button>';
  if (import.meta.env.MODE === 'demo') {
    notice.querySelector('strong').textContent=tr('Public demo · Use synthetic records only. Refresh clears your work.','নমুনা তথ্য ব্যবহার করুন। রিফ্রেশ করলে তথ্য মুছে যাবে।');
    notice.querySelector('button').textContent=tr('Reset demo','আবার শুরু করুন');
  }
  notice.querySelector('button').onclick=()=>location.reload();
}
