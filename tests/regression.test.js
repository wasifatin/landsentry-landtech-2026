import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { api, openStore, provision } from '../server.js';
import { LandRepository } from '../src/repository/storage.js';
import { checkDoubleSelling, checkDocumentIntegrity, checkSellerOwnership } from '../src/rules/riskEngine.js';

const manual = {plotDagNo:'101',mouza:'Lake',district:'Dhaka',khatianNo:'K1',seller:'S',buyer:'B',area:4,
  mutationStatus:'RECORD_MISSING',deedDate:'2025-05-20',confirmedRegistered:true};
const parcel = {syntheticParcelKey:'P1',declaredArea:10};
const sale = (sellerAlias,buyerAlias,deedDate,conveyedAreaDecimal=10) =>
  ({...parcel,saleStatus:'REGISTERED',sellerAlias,buyerAlias,deedDate,conveyedAreaDecimal});

test('resale, reacquisition, partial conveyances and competing sales',()=>{
  const first = sale('A','B','2020-01-01');
  assert.equal(checkDoubleSelling(parcel,[sale('B','C','2023-01-01'),first]),null);
  assert.equal(checkDoubleSelling(parcel,[first,sale('B','A','2021'),sale('A','C','2022')]),null);
  assert.equal(checkDoubleSelling(parcel,[sale('A','B','2020',5),sale('A','C','2021',5)]),null);
  assert.ok(checkDoubleSelling(parcel,[first,sale('A','C','2021')]));
  assert.equal(checkSellerOwnership(parcel,[first,sale('X','C','2021')]).ruleId,'SELLER_NOT_OWNER');
});
test('every fingerprint, exact parcel identity',()=>{
  const good = {syntheticContent:'P1',referenceSha256:'a',observedSha256:'a'};
  const bad = {...good,observedSha256:'b'};
  assert.equal(checkDocumentIntegrity(parcel,[{...bad,syntheticContent:'DOC|PARCEL:P10|'}]),null);
  assert.equal(checkDocumentIntegrity(parcel,[good,bad,bad]).evidence.length,2);
});
test('independent deed histories, duplicate import and changed fields',()=>{
  const repo = new LandRepository();
  function ingest(no,buyer,sha256) {
    return repo.importParsedLandFile({parcelKey:'P1',deed:{no,status:'REGISTERED',seller:'A',buyer,date:'2025-01-01',area:10},
      nec:{otherDeeds:[]},chain:[]},{name:no+'.pdf',sha256});
  }
  ingest('D1','B','a');
  ingest('D2','C','b');
  ingest('D2','C','b');
  assert.equal(repo.deeds.length,2);
  assert.ok(repo.alerts[0].rulesTriggered.some(r=>r.ruleId==='DOUBLE_SELLING'));
  const p = ingest('D1','D','c');
  assert.equal(p.versions.length,3);
  assert.equal(p.versions[0].trust,'UNVERIFIED');
  assert.equal(p.tamperDiff.changes[0].before,'B');
  assert.equal(repo.deeds.length,2);
  assert.equal(repo.registrations.length,2);
  assert.ok(repo.alerts[0].rulesTriggered.some(r=>r.ruleId==='DOCUMENT_INTEGRITY'));
});
test('server authentication, role checks, stale writes, audit trail, restart and logout',async()=>{
  const dir = mkdtempSync(join(tmpdir(),'landsentry-'));
  const path = join(dir,'db.sqlite');
  let db = openStore(path);
  let handle = api(db);
  let cookie;
  async function call(action,params={}) {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify({action,...params}))]),
      {url:'/api',method:'POST',headers:{cookie,'content-type':'application/json'},socket:{remoteAddress:'local'}});
    const res = {setHeader(k,v){if(k==='Set-Cookie')cookie=v;},end(s){this.body=JSON.parse(s)}};
    await handle(req,res);
    return {code:res.statusCode,...res.body};
  }
  try {
    const login = {role:'Sub-Registrar',username:'sub_registrar',password:provision(db,'sub_registrar')};
    assert.equal((await call('session')).code,401);
    assert.equal((await call('login',{...login,password:'wrong'})).code,401);
    assert.equal((await call('login',login)).code,200);
    assert.equal((await call('resetToSeed',{revision:0})).code,403);
    assert.equal((await call('migrate',{revision:0,args:[{}]})).code,403);
    assert.equal((await call('registerManualRecord',{revision:0,args:[{deedNo:'D1'}]})).code,400);
    assert.equal((await call('registerManualRecord',{revision:0,args:[{...manual,deedNo:'D1'}]})).code,200);
    assert.equal((await call('registerManualRecord',{revision:0,args:[{}]})).code,409);
    db.close();
    db=openStore(path);
    handle=api(db);
    assert.equal((await call('session')).code,401);
    assert.equal((await call('login',login)).state.deeds[0].deedNo,'D1');
    assert.equal((await call('logout')).code,200);
    assert.equal((await call('session')).code,401);
    const auditor={role:'Land Auditor',username:'land_auditor',password:provision(db,'land_auditor')};
    await call('login',auditor);
    assert.equal((await call('resetToSeed',{revision:1})).code,403);
    const legacy = new LandRepository();
    legacy.resetToSeed();
    assert.equal((await call('migrate',{revision:1,args:[JSON.parse(legacy.exportSyntheticDataJson())]})).state.parcels.length,7);
    assert.equal((await call('updateSettings',{revision:2,args:[{currentReviewerRole:'other'}]})).code,400);
    const old = new LandRepository();
    old.registerManualRecord({...manual,plotDagNo:'9999',deedNo:'LEGACY-9999'});
    const backup = JSON.parse(old.exportSyntheticDataJson());
    const bad = structuredClone(backup);
    bad.deeds[0].syntheticParcelKey = 'missing';
    assert.equal((await call('migrate',{revision:2,args:[bad]})).code,400);
    assert.equal(db.prepare('SELECT count(*) AS n FROM revisions').get().n,2);
    const merged = await call('migrate',{revision:2,args:[backup]});
    assert.equal(merged.state.parcels.length,8);
    assert.equal(merged.state.settings.currentReviewerRole,'Land Auditor');
    assert.equal((await call('migrate',{revision:3,args:[backup]})).code,400);
    assert.equal(db.prepare('SELECT count(*) AS n FROM revisions').get().n,3);
  } finally { db.close();unlinkSync(path);rmdirSync(dir); }
});

test('legacy seed data and settings restore with server identity and recalculated risks', async()=>{
  const {migrate,readBrowserRecords} = await import('../src/migration.js');
  const old = new LandRepository();
  old.resetToSeed();
  old.settings.weightDoubleSelling=49;
  old.settings.reviewerAlias='oldReviewer';
  old.alerts[0].score=999;
  const snapshot = readBrowserRecords({getItem:key=>JSON.stringify(old[key.slice('landsentry_'.length)])??null});
  const current = new LandRepository();
  migrate(current,snapshot);
  current.recalculateAllAlerts();
  assert.equal(current.deeds.length,9);
  assert.equal(current.fingerprints.length,3);
  assert.equal(current.settings.weightDoubleSelling,49);
  assert.notEqual(current.settings.reviewerAlias,'oldReviewer');
  assert.ok(current.alerts.every(a=>a.score<=100));
  assert.ok(current.auditLogs.some(l=>l.action==='BROWSER_MIGRATION'));
});
