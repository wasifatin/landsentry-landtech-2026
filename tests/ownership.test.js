import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assessTitle} from '../src/rules/riskEngine.js';
import {LandRepository} from '../src/repository/storage.js';
import {parseLandFilePdf} from '../src/repository/pdfIngest.js';
import {files} from '../src/frontend/exampleFiles.js';

const plot={syntheticParcelKey:'test',declaredArea:10};
const leg=(sellerAlias,buyerAlias,area,sequence)=>({...plot,sellerAlias,buyerAlias,area,sequence,
  eventDate:'2026-01-01',deedNo:sellerAlias+buyerAlias});

test('Unordered sales require verification in either input order',()=>{
  const rows=[leg('A','B',10),leg('B','C',10)];
  const a=assessTitle(plot,rows);
  assert.deepEqual(a,assessTitle(plot,rows.reverse()));
  assert.equal(a.rules[0].ruleId,'TITLE_REVIEW');
  assert.equal(a.rules[0].weight,0);
  assert.deepEqual(a.balances,[]);
  rows[0].sequence=rows[1].sequence=1;
  assert.equal(assessTitle(plot,rows).rules[0].ruleId,'TITLE_REVIEW');
});

test('Recorded sequence and timestamps override input order',()=>{
  const rows=[leg('B','C',10,2),leg('A','B',10,1)];
  assert.deepEqual(assessTitle(plot,rows).balances,[['C',10]]);
  for(const [i,row] of rows.entries()){delete row.sequence;row.eventDate+='T0'+(9-i)+':00:00Z'}
  assert.deepEqual(assessTitle(plot,rows).balances,[['C',10]]);
});

test('Reacquisition preserves remaining shares and detects a later excess',()=>{
  const rows=[leg('A','B',5,1),leg('B','A',2,2),leg('A','C',7,3)];
  assert.deepEqual(assessTitle(plot,rows).balances,[['B',3],['C',7]]);
  assert.equal(assessTitle(plot,[...rows,leg('B','D',4,4)]).rules[0].ruleId,'SELLER_NOT_OWNER');
});

test('17 example PDFs, authority review, exact duplicate and field differences',async()=>{
  const repo=new LandRepository();
  assert.equal(files.length,17);
  for(const [i,item] of files.entries()){
    const name=item.id+'.pdf';
    const bytes=readFileSync('demo-examples/'+name);
    const parsed=await parseLandFilePdf({arrayBuffer:async()=>Uint8Array.from(bytes).buffer});
    if(i===15){assert.equal(parsed.ok,false);assert.ok(!parsed.lineCount);continue}
    assert.equal(parsed.ok,true,name);
    const before=JSON.stringify(repo);
    const p=repo.importParsedLandFile(parsed,{name,sha256:createHash('sha256').update(bytes).digest('hex')});
    const a=repo.alerts.find(x=>x.syntheticParcelKey===p.syntheticParcelKey);
    assert.equal(a?.score??0,[100,30,55,10,0,30,0,25,85,0,0,70,0,0,0,null,0][i],name);
    if(i===7)assert.deepEqual(p.tamperDiff.changes.map(c=>c.field),['consideration','boundaries']);
    if(i===10){assert.equal(a,undefined);assert.deepEqual(p.holdings.map(x=>x[1]),[5,5]);}
    if(i===11)assert.deepEqual(a.rulesTriggered.map(r=>r.ruleId),['DOUBLE_SELLING','SELLER_NOT_OWNER']);
    if([12,13,14].includes(i)){
      assert.equal(a.rulesTriggered[0].ruleId,'TITLE_REVIEW');
      assert.equal(p.currentOwnerAlias,'Unconfirmed');
    }
    if(i===16)assert.ok(before===JSON.stringify(repo));
  }
  assert.equal(repo.parcels.length,14);
});

test('Manual partial sales respect total parcel area and same-day sequence',()=>{
  const data=new LandRepository();
  const base={plotDagNo:'301',mouza:'Lake',district:'Dhaka',khatianNo:'K',confirmedRegistered:true,
    seller:'A',area:5,totalArea:10,mutationStatus:'MUTATION_APPROVED',deedDate:'2026-05-01'};
  for(const i of [2,1]) data.registerManualRecord({...base,deedNo:'D'+i,buyer:'B'+i,sequence:i});
  data.recalculateAllAlerts();
  assert.deepEqual(data.parcels[0].holdings,[['B1',5],['B2',5]]);
  assert.equal(data.alerts.length,0);
});
