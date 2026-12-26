import { preview } from 'vite';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { samplePdf } from './fixtures.js';

const url = process.env.LANDSENTRY_DEMO_URL;
const server = url ? null : await preview({mode:'demo',preview:{port:0}});
let browser;
try {
  browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{
    if (new URL(req.url()).pathname === '/api') errors.push('Unexpected API request');
  });
  await page.goto(url || server.resolvedUrls.local[0]);
  page.setDefaultTimeout(20000);
  const login=async()=>{
    await page.waitForSelector('#loginScreen[data-ready=true]');
    assert.equal(await page.inputValue('#loginUsername'),'registry26');
    await page.click('#loginSubmitBtn');
    await page.waitForSelector('[data-phase="2"]');
    assert.equal(await page.isVisible('#loginError'),false,await page.innerText('#loginError'));
    assert.equal(await page.locator('.metric strong').first().innerText(),'14');
    assert.equal(await page.locator('#demoNoticeActive').count(),0);
  };
  await page.waitForSelector('#loginRoleTrigger');
  assert.equal(await page.getAttribute('#loginScreen','data-ready'),'true');
  await page.evaluate(()=>Promise.all(document.querySelector('.login-card').getAnimations().map(a=>a.finished)));
  for(const [width,height] of [[320,568],[390,844],[820,900],[1280,720]]) {
    await page.setViewportSize({width,height});
    for(const lang of ['en','bn']) {
      await page.waitForSelector('html[lang='+lang+']');
      await page.evaluate(()=>document.fonts.ready);
      const fits=await page.evaluate(()=>{
        const rect=sel=>document.querySelector(sel).getBoundingClientRect();
        const button=rect('#loginLanguage'), logo=rect('.login-logo-card');
        const card=rect('.login-card'), title=rect('.login-title');
        return button.left>logo.right && button.bottom<title.top &&
          button.right<card.right && button.top>=0 && card.right<=innerWidth &&
          Math.abs(logo.left+logo.width/2-innerWidth/2)<2;
      });
      assert.ok(fits,'Login language placement at '+width+'px in '+lang);
      if(process.env.LS_CAPTURE) await page.screenshot({path:'dist/login-'+lang+width+'.png',mask:[page.locator('#loginUsername,#loginPassword')]});
      await page.click('#loginLanguage');
    }
  }
  for(const [index,username] of [[1,'mutation26'],[2,'review26'],[0,'registry26']]){
    await page.click('#loginRoleTrigger');
    await page.locator('.login-droplet-option').nth(index).click();
    assert.equal(await page.inputValue('#loginUsername'),username);
  }
  const password=await page.inputValue('#loginPassword');
  await page.fill('#loginPassword','wrong');
  await page.click('#loginSubmitBtn');
  await page.waitForSelector('#loginError');
  await page.fill('#loginPassword',password);
  await login();
  await page.click('[data-phase="2"]');
  await page.waitForSelector('[data-example^="8_"]');
  assert.equal(await page.locator('[data-example]').count(),12);
  await page.click('[data-example^="8_"]');
  await page.waitForSelector('.branch');
  const download = page.waitForEvent('download');
  await page.click('#caseReport');
  assert.match((await download).suggestedFilename(),/\.pdf$/);
  await page.evaluate(()=>window.appCloseModal());
  for(const lang of ['bn','en']){
    await page.locator('#btnLanguageToggle').evaluate(el=>el.click());
    await page.waitForSelector('html[lang='+lang+']');
    await page.evaluate(()=>document.fonts.ready);
    for(const width of [390,820,1280]){
      await page.setViewportSize({width,height:850});
      if(width===390){
        await page.locator('.mobile-cases details summary').first().click();
        await page.locator('.mobile-cases details[open] p').first().waitFor();
        const cards=page.locator('.mobile-cases').first();
        if(lang==='bn'){
          const details=await cards.locator('details[open]').innerText();
          assert.match(details,/জমির পরিমাণেও অমিল/);
          assert.doesNotMatch(details,/Area also differs|vs registry volume/);
        }
        assert.ok(await cards.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        if(process.env.LS_CAPTURE) await page.screenshot({path:'dist/cards-'+lang+'.png'});
      }
      await page.locator('.metric').first().hover();
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.waitForTimeout(400);
      assert.ok(await page.locator('.header-buttons-row button').evaluateAll(items=>items.every(el=>el.scrollWidth<=el.clientWidth+1)));
      if(process.env.LS_CAPTURE) await page.screenshot({path:'dist/'+lang+width+'.png'});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
  }
  await page.click('[data-phase="2"]');
  await page.click('[data-example^="7B_"]');
  await page.waitForSelector('#caseReport');
  assert.match(await page.innerText('#modalContainer'),/999/);
  assert.match(await page.innerText('#modalContainer .review-flags'),/Amount changed.*Boundaries changed.*Hash mismatch/s);
  await page.evaluate(()=>window.appCloseModal());
  for(const [id,expected] of [['10',/FIRST-BUYER · 5/],['11',/Available 4/],['12',/Confirm registration order/],['13',/Inheritance/],['14',/Power of attorney/]]){
    await page.click('[data-phase="2"]');
    await page.click('[data-example^="'+id+'_"]');
    await page.waitForSelector('#modalContainer .modal-content');
    assert.match(await page.textContent('#modalContainer'),expected);
    await page.evaluate(()=>window.appCloseModal());
  }
  await page.click('[data-phase="2"]');
  await page.click('[data-example^="16_"]');
  await page.waitForSelector('.duplicate-notice');
  assert.equal(await page.locator('.metric strong').first().innerText(),'14');
  await page.evaluate(()=>window.appCloseModal());
  await page.click('[data-phase="2"]');
  await page.click('[data-example^="15_"]');
  await page.waitForSelector('#scanText',{timeout:120000});
  assert.match(await page.inputValue('#scanText'),/জামিলা/);
  await page.click('.scan-review .btn-secondary');
  await page.evaluate(()=>window.appCloseModal());
  await page.click('#btnOpenPdfImportModal');
  await page.setInputFiles('#pdfImportInput',{name:'synthetic.pdf',mimeType:'application/pdf',buffer:samplePdf(100)});
  await page.getByText(/synthetic.pdf.*detected/).first().waitFor();
  assert.match(await page.innerText('#tabContentContainer'),/P1/);
  await page.reload();
  await login();
  assert.doesNotMatch(await page.innerText('#tabContentContainer'),/P1/);
  const source = await browser.newPage();
  await source.setContent('<canvas width="900" height="500"></canvas>');
  await source.evaluate(()=>{
    const ctx=document.querySelector('canvas').getContext('2d');
    ctx.fillStyle='white'; ctx.fillRect(0,0,900,500);
    ctx.fillStyle='black'; ctx.font='40px Arial';
    ctx.fillText('Seller Rahman',50,100);
  });
  const scan=await source.pdf();
  await source.close();
  await page.click('#btnOpenPdfImportModal');
  await page.setInputFiles('#pdfImportInput',{name:'scan.pdf',mimeType:'application/pdf',buffer:scan});
  await page.waitForSelector('#scanText',{timeout:90000});
  assert.match(await page.inputValue('#scanText'),/Rahman/i);
  assert.deepEqual(errors,[]);
  console.log('Public demo passed: case, report, intake, reload, OCR and no API calls.');
} finally {
  await browser?.close();
  if(server) await new Promise(done=>server.httpServer.close(done));
}
