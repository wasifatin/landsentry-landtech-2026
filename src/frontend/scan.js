import { fieldLabel } from './fields.js';
import { tr } from './transfers.js';
import { createWorker } from 'tesseract.js';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parseLandFileLines } from '../repository/pdfIngest.js';

GlobalWorkerOptions.workerSrc = workerUrl;

function interpret(text) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const parsed = parseLandFileLines(lines.map(text => ({text})));
  parsed.extractor = 'OCR';
  parsed.lineCount = lines.length;
  parsed.warnings.unshift('Scanned copy reviewed after OCR. Authenticity unverified.');
  return parsed;
}

export async function recognize(file, progress, signal) {
  const task = getDocument({data:await file.arrayBuffer(), isEvalSupported:false,
    maxImageSize:24000000, useWasm:false});
  let worker;
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 10) throw new Error('Split the scan into documents of up to 10 pages.');
    signal.throwIfAborted();
    worker = await createWorker(['eng','ben'],1,{
      workerPath:'/ocr/worker.js', workerBlobURL:false,
      corePath:'/ocr/core.js',langPath:'/ocr',cacheMethod:'none'
    });
    const pages = [];
    for (let i=1;i<=pdf.numPages;i++) {
      signal.throwIfAborted();
      progress.textContent = tr('Reading scanned page '+i+' of '+pdf.numPages+'…','স্ক্যান পড়া হচ্ছে · '+i+' / '+pdf.numPages);
      const page = await pdf.getPage(i);
      const base = page.getViewport({scale:1});
      const viewport = page.getViewport({scale:Math.min(3,2600/Math.max(base.width,base.height))});
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport}).promise;
      signal.throwIfAborted();
      const {data} = await worker.recognize(canvas);
      pages.push(data.text);
      page.cleanup();
      canvas.width = 0;
    }
    return pages.join('\n');
  } finally {
    await worker?.terminate();
    await task.destroy();
  }
}

export function scanAndReview(file, manual = false) {
  const dialog = document.createElement('dialog');
  dialog.className = 'scan-review';
  dialog.innerHTML = `
    <h2>Review scanned PDF</h2>
    <p role="status">Loading English and Bangla OCR…</p>
    <label hidden>Correct the recognized text before importing
      <textarea id="scanText" rows="13" spellcheck="false"></textarea>
    </label>
    <pre></pre>
    <div><button class="btn-secondary">Cancel</button>
    <button class="btn-gold" disabled>Import reviewed record</button></div>`;
  dialog.querySelector('h2').textContent = tr('Review scan','স্ক্যান যাচাই করুন')+' · '+file.name;
  dialog.querySelector('label').firstChild.textContent=tr('Check the text against the original','মূল কপির সঙ্গে লেখা মিলিয়ে নিন');
  document.body.append(dialog);
  dialog.showModal();
  const status = dialog.querySelector('p');
  status.textContent=tr('Loading English and Bangla OCR…','বাংলা ও ইংরেজি ওসিআর চালু হচ্ছে…');
  const text = dialog.querySelector('textarea');
  const preview = dialog.querySelector('pre');
  const [cancel,save] = dialog.querySelectorAll('button');
  const controller = new AbortController();
  return new Promise(resolve => {
    function finish(result) {
      controller.abort();
      dialog.close();
      dialog.remove();
      resolve(result);
    }
    cancel.textContent=tr('Cancel','বাতিল');
    save.textContent=manual ? tr('Fill manual form','ফর্মে তথ্য বসান') : tr('Import reviewed record','যাচাই করা নথি যোগ করুন');
    cancel.onclick = () => finish({ok:false,extractor:'OCR',error:tr('Scan canceled. No record saved.','স্ক্যান বাতিল হয়েছে। কোনো নথি সংরক্ষণ করা হয়নি।')});
    dialog.oncancel = e => { e.preventDefault(); cancel.click(); };
    function update() {
      const p = interpret(text.value);
      const d = p.deed;
      save.disabled = !p.ok || !(d.area>0) || !/^\d{4}-\d\d-\d\d$/.test(d.date) ||
        p.warnings.some(w=>w.includes('Registration date not found'));
      preview.textContent = save.disabled
        ? tr('Check required fields and date: ','তারিখ ও আবশ্যক তথ্য যাচাই করুন। ')+p.missing.map(fieldLabel).join(', ')
        : [p.parcelKey,d.no,d.date,d.seller+' → '+d.buyer,tr('Plot ','দাগ ')+d.plot,tr('Area ','জমির পরিমাণ ')+d.area,...p.warnings.map(fieldLabel)].join('\n');
    }
    text.oninput = update;
    save.onclick = () => finish(interpret(text.value));
    recognize(file,status,controller.signal).then(raw=>{
      if (controller.signal.aborted) return;
      text.parentElement.hidden = false;
      text.value = raw;
      status.textContent = tr('Check every name, date and number. English and Bangla field labels are supported.','প্রতিটি নাম, তারিখ ও সংখ্যা মিলিয়ে নিন। বাংলা ও ইংরেজি উভয় ভাষার তথ্য পড়া যায়।');
      update();
    }).catch(error=>{
      status.textContent = tr('Scan failed. '+error.message+' Use manual entry if needed.','স্ক্যান পড়া যায়নি। সর্বোচ্চ ১০ পৃষ্ঠা দিন বা হাতে তথ্য লিখুন।');
    });
  });
}
