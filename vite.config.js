import { createReadStream, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Only these installed OCR assets are served. No document bytes are sent here.
const assets = new Map([
  ['worker.js','tesseract.js/dist/worker.min.js'],
  ['core.js','tesseract.js-core/tesseract-core-lstm.wasm.js'],
  ...['eng','ben'].map(lang => [lang+'.traineddata.gz',
    '@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz'])
]);

import { defineConfig } from 'vite';

async function configure(server) {
  const { api, openStore } = await import('./server.js');
  const db = openStore(process.env.LANDSENTRY_DB);
  server.middlewares.use(api(db));
  server.middlewares.use('/ocr', (req,res,next) => {
    const asset = assets.get(req.url.slice(1));
    if (!asset) return next();
    res.setHeader('Content-Type',asset.endsWith('.js')?'application/javascript':'application/octet-stream');
    createReadStream(resolve('node_modules',asset)).on('error',next).pipe(res);
  });
  server.httpServer?.once('close', () => db.close());
}
export default defineConfig(({mode}) => ({
  build: { assetsInlineLimit: 0 },
  plugins: [mode === 'demo' ? {
    name: 'landsentry-static-demo',
    generateBundle() {
      for (const [name, path] of assets) {
        this.emitFile({type:'asset', fileName:'ocr/'+name, source:readFileSync(resolve('node_modules',path))});
      }
    }
  } : {name:'landsentry-api',configureServer:configure,configurePreviewServer:configure}],
  server: {port:5173, host:'127.0.0.1', watch:{ignored:['**/demo-examples/**']}},
  preview: {host:'127.0.0.1'}
}));
