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
  await page.waitForSelector('#demoNoticeActive');
  await page.click('[data-scenario=fork]');
  await page.waitForSelector('.branch');
  const download = page.waitForEvent('download');
  await page.click('#caseReport');
  assert.match((await download).suggestedFilename(),/\.pdf$/);
  await page.evaluate(()=>window.appCloseModal());
  await page.click('#demoNoticeActive button');
  await page.waitForSelector('#demoNoticeActive');
  await page.click('#btnOpenPdfImportModal');
  await page.setInputFiles('#pdfImportInput',{name:'synthetic.pdf',mimeType:'application/pdf',buffer:samplePdf(100)});
  await page.getByText(/synthetic.pdf.*detected/).first().waitFor();
  assert.match(await page.innerText('#tabContentContainer'),/P1/);
  await page.reload();
  await page.waitForSelector('#demoNoticeActive');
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
