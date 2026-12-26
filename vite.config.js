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
import { zipSync } from 'fflate';
import { files } from './src/frontend/exampleFiles.js';

// Publish only the listed examples, keeping the original per-phase download URLs.
function exampleAssets() {
  const entries = files.map(({id,url}) => [
    url.slice(1), readFileSync(resolve('demo-examples', id + '.pdf'))
  ]);
  const archive = Object.fromEntries(entries.map(([path,data]) => [path.slice('samples/'.length),data]));
  const assets = new Map(entries);
  assets.set('samples/LandSentry-examples.zip', zipSync(archive));
  return {
    name: 'landsentry-examples',
    configureServer(server) {
      server.middlewares.use((req,res,next) => {
        const path = req.url.split('?')[0].slice(1);
        if (!assets.has(path)) return next();
        res.setHeader('Content-Type', path.endsWith('.pdf') ? 'application/pdf' : 'application/zip');
        res.end(assets.get(path));
      });
    },
    generateBundle() {
      for (const [fileName,source] of assets) this.emitFile({type:'asset',fileName,source});
    }
  };
}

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
  plugins: [exampleAssets(), mode === 'demo' ? {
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
