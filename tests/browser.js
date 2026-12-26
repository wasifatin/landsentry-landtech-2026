import { PDFDocument } from 'pdf-lib';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';
import { samplePdf } from './fixtures.js';
import { openStore, provision } from '../server.js';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const folder = mkdtempSync(join(tmpdir(),'landsentry-test-'));
process.env.LANDSENTRY_DB = join(folder,'test.sqlite');
const db = openStore(process.env.LANDSENTRY_DB);
const auditor = provision(db,'land_auditor');
const password = provision(db,'sub_registrar');
db.close();
const built = process.argv.includes('--preview');
const server = built ? await preview({preview:{port:0}}) : await createServer({server:{port:0}});
let browser;
try {
  if (!built) await server.listen();
  browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
  const page = await browser.newPage();
  const errors = [];
  page.on('console',msg=>{ if(msg.type()==='error' && !msg.text().includes('401 (Unauthorized)')) errors.push(msg.text().slice(0,220)); });
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.on('dialog',async d=>{errors.push(d.message());await d.dismiss()});
  page.setDefaultTimeout(12000);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector('#loginScreen[data-ready=true]');
  await page.fill('#loginUsername','sub_registrar');
  await page.fill('#loginPassword',password);
  await page.click('#loginSubmitBtn');

  await page.waitForSelector('#tabContentContainer',{state:'visible'});
  await page.waitForSelector('[data-phase="2"]');
  for (const lang of ['en','bn']) {
    if(lang==='bn') await page.locator('#btnLanguageToggle').evaluate(el=>el.click());
    await page.waitForSelector('html[lang='+lang+']');
    await page.evaluate(()=>document.fonts.ready);
    if(process.env.LS_CAPTURE) await page.screenshot({path:'dist/'+lang+'.png'});
    for (const key of ['9','1','7B','6','8']) {
      const group=page.locator('[data-phase="'+(key==='1'?1:2)+'"]');
      if(await group.getAttribute('aria-expanded')!=='true') await group.click();
      await page.click('[data-example^="'+key+'_"]');
      await page.waitForSelector('#modalContainer .modal-content');
      if (key!=='9') await page.waitForSelector('#caseReport');
      if (key==='8') {
        await page.waitForSelector('.branch');
        if(process.env.LS_CAPTURE) await page.screenshot({path:'dist/case-'+lang+'.png'});
        const download = page.waitForEvent('download',{timeout:30000});
        await page.click('#caseReport');
        const file=await download;
        if(process.env.LS_CAPTURE) await file.saveAs('dist/report-'+lang+'.pdf');
        const pdf=await PDFDocument.load(readFileSync(await file.path()));
        assert.ok(pdf.getPageCount()>0);
        console.log('Case PDF',lang,pdf.getPageCount(),'pages');
      }
      await page.evaluate(()=>window.appCloseModal());
      if(key==='1' && lang==='en') {
        await page.evaluate(()=>window.appSwitchTab('rapid-transfers'));
        const option=page.locator('#parcelChoice option').filter({hasText:'208'}).first();
        await page.selectOption('#parcelChoice',await option.getAttribute('value'));
        await page.waitForSelector('#inspectCase');
        assert.match(await page.innerText('#analysisDetail'),/20 days/);
        await page.click('#inspectCase');
        await page.waitForSelector('#caseReport');
        await page.evaluate(()=>{window.appCloseModal();window.appSwitchTab('overview');});
        await page.waitForSelector('[data-phase="2"]');
      }
    }
  }
  await page.locator('#btnLanguageToggle').evaluate(el=>el.click());
  await page.click('#demoNoticeActive button');
  await page.waitForSelector('[data-phase="2"]');
  await page.evaluate(()=>window.appOpenPdfImport());
  await page.setInputFiles('#pdfImportInput',[
    {name:'original.pdf',mimeType:'application/pdf',buffer:samplePdf(0)},
    {name:'changed.pdf',mimeType:'application/pdf',buffer:samplePdf(100)}
  ]);
  await page.getByText(/changed.pdf.*detected/).first().waitFor();
  await page.reload();
  await page.waitForSelector('#tabContentContainer');
  assert.ok((await page.innerText('#tabContentContainer')).includes('P1'));
  console.log('PDF intake and reload passed');
  const source = await browser.newPage();
  await source.setContent('<canvas width="1400" height="1800"></canvas>');
  await source.evaluate(()=>{
    const c = document.querySelector('canvas').getContext('2d');
    c.fillStyle = 'white';
    c.fillRect(0,0,1400,1800);
    c.fillStyle = 'black';
    c.font = '36px Arial';
    ['Sub-Registry Registered Deed','Parcel Key: SCAN234','Deed No. DEED-234',
      'Registration Date 2025-02-03','Seller Rahman','Buyer Karim',
      'Plot / Khatian 234 / K234','Land Area Scanned Copy 25','Deed Status REGISTERED']
      .forEach((s,i)=>c.fillText(s,80,120+65*i));
    c.canvas.style.width='700px';
  });
  const scan = await source.pdf({format:'A4'});
  await source.close();
  await page.evaluate(()=>window.appOpenPdfImport());
  await page.setInputFiles('#pdfImportInput',{name:'scan.pdf',mimeType:'application/pdf',buffer:scan});
  try {
    await page.waitForSelector('#scanText',{timeout:90000});
    const raw = await page.inputValue('#scanText');
    assert.match(raw,/Rahman/i);
    assert.match(raw,/Karim/i);
    assert.match(raw,/234/);
    console.log('Image-only PDF recognized',raw.length,'characters');
    await page.fill('#scanText',raw.replace('Karim','KarimReviewed'));
    await page.click('.scan-review .btn-gold');
    await page.getByText(/scan.pdf.*detected/).first().waitFor();
  } catch(error) {
    console.error(await page.locator('.scan-review, #pdfImportResults').allTextContents());
    throw error;
  }
  await page.reload();
  await page.waitForSelector('#tabContentContainer');
  for (const width of [1366,390]) {
    await page.setViewportSize({width,height:850});
    for(const tab of await page.locator('[data-tab]').all()){
      await tab.evaluate(el=>el.click());
      await page.waitForTimeout(350);
      assert.ok((await page.innerText('#tabContentContainer')).trim());
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),await tab.getAttribute('data-tab'));
    }
    console.log('Navigation passed at width',width);
  }
  await page.reload();
  await page.waitForSelector('#tabContentContainer');
  await page.locator('#btnLogout').evaluate(el=>el.click());
  await page.waitForSelector('#loginScreen[data-ready=true]');
  await page.setViewportSize({width:1366,height:850});
  await page.evaluate(()=>{
    localStorage.setItem('landsentry_parcels',JSON.stringify([{id:'legacy-p',syntheticParcelKey:'LEGACY-234',
      demoMouza:'Old town',demoDistrict:'Dhaka',plotDagNo:'234',declaredArea:12,currentOwnerAlias:'Legacy Buyer'}]));
    localStorage.setItem('landsentry_deeds',JSON.stringify([{id:'legacy-d',syntheticParcelKey:'LEGACY-234',
      deedNo:'LEGACY-DEED',sellerAlias:'Seller',buyerAlias:'Legacy Buyer',saleStatus:'REGISTERED'}]));
  });
  await page.click('#loginRoleTrigger');
  await page.click('.login-droplet-option[data-value="Land Auditor"]');
  await page.fill('#loginUsername','land_auditor');
  await page.fill('#loginPassword',auditor);
  await page.click('#loginSubmitBtn');
  await page.click('[data-tab="methodology"]');
  await page.click('#readLegacy');
  await page.click('#commitLegacy');
  await page.getByText(/Import complete/).waitFor();
  await page.reload();
  await page.click('[data-tab="parcels"]');
  await page.getByText('LEGACY-234',{exact:true}).first().waitFor();
  assert.ok(await page.evaluate(()=>localStorage.getItem('landsentry_deeds')?.includes('LEGACY-DEED')));
  assert.ok((await page.innerText('#tabContentContainer')).includes('KarimReviewed'));
  console.log('Legacy migration, retained original and corrected OCR persisted');
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  if (built) await new Promise(resolve=>server.httpServer.close(resolve));
  else await server.close();
  rmSync(process.env.LANDSENTRY_DB,{force:true});
  rmdirSync(folder);
}
