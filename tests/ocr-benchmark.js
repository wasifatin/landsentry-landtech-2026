import {chromium} from 'playwright-core';
import {PDFDocument} from 'pdf-lib';
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'vite';
import {parseLandFileLines} from '../src/repository/pdfIngest.js';

const ground={key:'BD-215',no:'D-215',seller:'জামিলা',buyer:'করিম',plot:'51',area:12.5,date:'2025-03-15',status:'REGISTERED',district:'ঢাকা',mouza:'উত্তরা',khatian:'78'};
const lines=['নিবন্ধিত দলিল','পার্সেল আইডি: BD-215','দলিল নম্বর: D-215','নিবন্ধনের তারিখ: ১৫/০৩/২০২৫',
  'বিক্রেতা: জামিলা','ক্রেতা: করিম','জেলা: ঢাকা','মৌজা: উত্তরা','দাগ নম্বর: ৫১','খতিয়ান নম্বর: ৭৮',
  'জমির পরিমাণ: ১২.৫ শতক','দলিলের অবস্থা: নিবন্ধিত','নামজারি আদেশ','নামজারির অবস্থা: অনুমোদিত','নামজারির পরিমাণ: ১২.৫'];
const file='demo-examples/15_BANGLA_SCAN_land_file.pdf';
const font=readFileSync('node_modules/@fontsource-variable/noto-sans-bengali/files/noto-sans-bengali-bengali-wght-normal.woff2').toString('base64');
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
let server;
try {
 const page=await browser.newPage();
 const canvasPage=await browser.newPage();
 const generate=async mode=>{
   const base64=await canvasPage.evaluate(async({mode,lines,font})=>{
     document.fonts.add(await new FontFace('Bangla','url(data:font/woff2;base64,'+font+')').load());
     const c=document.createElement('canvas');
     c.width=1400;c.height=1900;
     const g=c.getContext('2d');
     g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
     g.translate(700,950);if(mode==='skew')g.rotate(4*Math.PI/180);g.translate(-700,-950);
     if(mode==='blur')g.filter='blur(2px)';
     g.fillStyle='#192c24';g.font='bold 30px Arial';
     g.fillText('LANDSENTRY     /     SIMULATED SCAN     /     NOT A LEGAL RECORD',110,92);
     lines.forEach((line,i)=>{
       g.font='48px Bangla, Arial';
       if(mode==='mixed' && i===4)line='Seller জামিলা';
       if(mode==='mixed' && i===5)line='Buyer করিম';
       g.fillText(line,110,210+i*104);
     });
     if(mode==='stamp'){
       g.strokeStyle='#bb2929aa';g.lineWidth=9;g.beginPath();g.arc(446,700,128,0,Math.PI*2);g.stroke();
       g.fillStyle=g.strokeStyle;g.fillText('SAMPLE',350,710);
     }
     return c.toDataURL('image/jpeg',0.94).split(',')[1];
   },{mode,lines,font});
   const doc=await PDFDocument.create();
   const img=await doc.embedJpg(Buffer.from(base64,'base64'));
   doc.addPage([560,760]).drawImage(img,{x:0,y:0,width:560,height:760});
   return doc.save();
 };
 if(process.argv.includes('--generate'))writeFileSync(file,await generate('clean'));
 else {
   process.env.LANDSENTRY_DB=':memory:';
   server=await createServer({server:{port:0,watch:null,hmr:false}});await server.listen();
   await page.goto(server.resolvedUrls.local[0]);
   let total=0;
   for(const mode of ['clean','blur','skew','mixed','stamp']){
     const bytes=mode==='clean'?readFileSync(file):await generate(mode);
     const text=await page.evaluate(async b=>{
       const {recognize}=await import('/src/frontend/scan.js');
       const data=Uint8Array.from(atob(b),x=>x.charCodeAt(0));
       return recognize(new Blob([data]),document.createElement('p'),new AbortController().signal);
     },Buffer.from(bytes).toString('base64'));
     const p=parseLandFileLines(text.split(/\r?\n/).map(text=>({text})));
     const actual={...p.deed,key:p.parcelKey,khatian:p.khatian};
     const missed=Object.keys(ground).filter(k=>String(ground[k]).normalize()!==String(actual[k]).normalize());
     total+=11-missed.length;
     console.log(mode,11-missed.length+'/11','missed:',missed.join(', '));
     if(process.env.LS_CAPTURE) console.log(text);
   }
   console.log('Simulated exact fields before correction',total+'/55');
 }
} finally {await browser.close();await server?.close()}
