import { readBrowserRecords } from '../migration.js';
import { ui, applyAction } from './context.js';

export function attachMigration(container) {
  if (ui.demo || ui.currentUser?.role !== 'Land Auditor') return;
  const panel = document.createElement('section');
  panel.className = 'migration glass-panel-static';
  panel.innerHTML = `
    <h2>Import earlier browser records</h2>
    <p>Use the browser profile and address that held your records, or select a LandSentry JSON backup.
    Import adds records to the shared database and recalculates risks. Existing parcels and this browser’s data stay unchanged.</p>
    <div>
      <button class="btn-secondary" id="readLegacy">Read this browser</button>
      <label class="btn-secondary">Open backup<input type="file" id="legacyFile" accept=".json,application/json"></label>
    </div>
    <p role="status"></p>
    <div hidden id="migrationActions">
      <button class="btn-secondary">Download backup</button>
      <button class="btn-gold" id="commitLegacy">Import into SQLite</button>
    </div>`;
  container.prepend(panel);
  const message = panel.querySelector('[role=status]');
  const actions = panel.querySelector('#migrationActions');
  const [download,commit] = actions.querySelectorAll('button');
  let snapshot;
  async function preview(load) {
    snapshot = null;
    actions.hidden = true;
    try {
      const data = await load();
      if (!Array.isArray(data.parcels) || !Array.isArray(data.deeds)) {
        throw new Error('No complete LandSentry backup found here. Check the original browser address and profile.');
      }
      snapshot = data;
      message.textContent = data.parcels.length+' parcels · '+data.deeds.length+' deeds · '+
        (data.uploadedDocs?.length || 0)+' uploaded file records. Check these counts before importing.';
      actions.hidden = false;
    } catch (e) { message.textContent = e.message; }
  }
  panel.querySelector('#readLegacy').onclick = () => preview(()=>readBrowserRecords(localStorage));
  panel.querySelector('input').onchange = e => preview(async()=>{
    const file = e.target.files[0];
    if (!file || file.size > 10000000) throw new Error('Choose a JSON file up to 10 MB.');
    return JSON.parse(await file.text());
  });
  download.onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot)],{type:'application/json'}));
    link.download = 'landsentry-browser-backup.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  commit.onclick = async () => {
    if (!snapshot) return;
    commit.disabled = true;
    try {
      await applyAction('migrate',snapshot);
      actions.hidden = true;
      message.textContent = 'Import complete. Original browser records retained.';
    } catch (e) { message.textContent = e.message; }
    finally { commit.disabled = false; }
  };
}
