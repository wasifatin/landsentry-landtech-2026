import test from 'node:test';
import assert from 'node:assert/strict';
import { LandRepository } from '../src/repository/storage.js';
import { samplePdf } from './fixtures.js';
import { parseLandFileLines,parseLandFilePdf } from '../src/repository/pdfIngest.js';
import { reconciliationRows,checkRapidTransfers } from '../src/rules/riskEngine.js';

function add(repo,no,buyer,digest,area=10) {
  const deed = {no,buyer,seller:'A',area,status:'REGISTERED',date:'2026-04-20'};
  return repo.importParsedLandFile({parcelKey:'P',deed,nec:{otherDeeds:[]},
    chain:[{deedNo:no,...deed}], mutation:{buyer,area,status:'APPROVED'}},
    {sha256:digest,name:digest+'.pdf'});
}

test('revisions update one active deed and title leg while retaining both versions',()=>{
  const r=new LandRepository();
  add(r,'D1','B','first');
  const p=add(r,'D1','C','second');
  assert.equal(p.versions.length,2);
  assert.equal(p.ownershipDisputed,true);
  for (const list of [r.deeds,r.registrations,r.transfers,r.mutations]) {
    assert.equal(list.length,1);assert.equal(list[0].buyerAlias,'C');
  }
  assert.equal(r.alerts[0].score,25);
});

test('resolved cases reopen only on new evidence and preserve prior disposition',()=>{
  const r=new LandRepository();
  add(r,'A','B','first');
  add(r,'B','C','second');
  const id=r.alerts[0].id;
  const resolved='Resolved — No Issue Found';
  r.updateAlertStatus(id,resolved,'Owner supplied documents','reviewer');
  r.recalculateAllAlerts();
  assert.equal(r.alerts[0].status,resolved);
  add(r,'C','D','third');
  assert.equal(r.alerts[0].status,'New');
  assert.match(r.alerts[0].notes,/Owner supplied/);
  assert.equal(r.auditLogs.filter(l=>l.action==='CASE_REOPENED').length,1);
  assert.ok(r.auditLogs.some(l=>l.details.includes(resolved)));
});

test('rapid transfer uses only qualifying dates, configurable threshold and weight',()=>{
  const p={syntheticParcelKey:'X'};
  const legs=['2022-01-01','2024-01-01','2025-01-01','2025-01-10','2025-01-23'].map(eventDate=>({...p,eventDate}));
  assert.equal(checkRapidTransfers(p,legs.slice(0,3)),null);
  assert.equal(checkRapidTransfers(p,legs,3,21),null);
  const window=checkRapidTransfers(p,legs,3,22,19);
  assert.equal(window.weight,19);assert.equal(window.spanDays,22);
  assert.deepEqual(window.windowTransfers,legs.slice(-3));
});

test('reconciliation catches only second deed even when mutations are reversed',()=>{
  const r=new LandRepository();
  add(r,'D1','B','1');
  const p=add(r,'D2','C','2');
  r.mutations[1].mutationStatus='OBJECTION_FILED';
  const rows=reconciliationRows(p,r.registrations,r.mutations.reverse());
  assert.equal(rows[0].issue,null);
  assert.ok(rows[1].issue);
});

const read=lines=>parseLandFileLines(lines.map(text=>({text})));
test('missing status and date cannot become registered records',()=>{
  const result=read(['Sub-Registry Registered Deed','Parcel Key: A','Deed No. B','Seller S','Buyer T','Plot / Khatian 78','Land Area Scanned Copy 15']);
  assert.equal(result.ok,false);
  assert.ok(!result.deed.date && !result.deed.status && !result.khatian && !result.deed.district);
  assert.throws(()=>new LandRepository().importParsedLandFile(result));
});

test('Bangla names, date, numerals, survey fields and mutation labels',()=>{
  const p=read(['নিবন্ধিত দলিল','পার্সেল আইডি: BD-২৫','দলিল নম্বর: D-২৭','ক্রেতার নাম: মোহাম্মদ করিম','বিক্রেতা: জামিলা',
    'নিবন্ধনের তারিখ: ১৫/০৩/২০২৫','জেলা: ঢাকা','মৌজা: উত্তরা','দাগ নম্বর: ৫১','খতিয়ান নম্বর: ৭৮',
    'জমির পরিমাণ: ১২.৫ শতক','দলিলের অবস্থা: নিবন্ধিত','নামজারি আদেশ','নামজারির অবস্থা: অনুমোদিত','নামজারির পরিমাণ: ১২.৫']);
  assert.ok(p.ok,JSON.stringify(p));assert.equal(p.deed.area,12.5);
  assert.equal(p.deed.date,'2025-03-15');assert.equal(p.deed.buyer,'মোহাম্মদ করিম');
  assert.equal(p.deed.district,'ঢাকা');assert.equal(p.deed.mouza,'উত্তরা');assert.equal(p.khatian,'78');
  assert.equal(p.mutation.area,12.5);assert.equal(p.deed.status,'REGISTERED');
});

test('matching printed hashes cannot hide inconsistent area',()=>{
  const r=new LandRepository();
  r.importParsedLandFile({parcelKey:'P',deed:{no:'DA',date:'2026-01-01',seller:'S',buyer:'B',area:9,volumeArea:11,
    status:'REGISTERED',scannedSha:'a'.repeat(64),registrySha:'a'.repeat(64)}});
  assert.equal(r.fingerprints[0].integrityStatus,'METADATA_INCONSISTENCY');
  assert.ok(r.alerts[0].rulesTriggered.some(x=>x.ruleId==='DOCUMENT_INTEGRITY'));
});

for (const [name,extra,expected,rule] of [
  ['unexpected seller',['Chain of Title','2024-06-01 X Z DEED-0','2025-01-01 A B DEED-1'],30,'SELLER_NOT_OWNER'],
  ['forked chain',['Form 52 Search','DEED-2 C 2025-01-02 REGISTERED','Chain of Title',
    '2024-12-31 X A DEED-0','2025-01-01 A B DEED-1','2025-01-02 A C DEED-2'],85,'DOUBLE_SELLING']
]) {
  test('additional synthetic PDF: '+name,async()=>{
    const buffer=samplePdf(0,extra);
    const parsed=await parseLandFilePdf({arrayBuffer:async()=>Uint8Array.from(buffer).buffer});
    assert.equal(parsed.ok,true);
    const repo=new LandRepository();
    repo.importParsedLandFile(parsed);
    assert.equal(repo.alerts[0].score,expected);
    assert.ok(repo.alerts[0].rulesTriggered.some(r=>r.ruleId===rule));
  });
}
