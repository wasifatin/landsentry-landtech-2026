import { fingerprintKey } from './rules/riskEngine.js';

export const legacyTables = ['parcels','deeds','registrations','mutations','transfers',
  'fingerprints','alerts','auditLogs','uploadedDocs'];

export function readBrowserRecords(storage) {
  const snapshot = {};
  for (const key of [...legacyTables,'settings']) {
    const json = storage.getItem('landsentry_'+key);
    if (json !== null) snapshot[key] = JSON.parse(json);
  }
  return snapshot;
}

function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function checkDepth(value, depth=0) {
  requireValid(depth <= 10, 'Unsupported nested records.');
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) checkDepth(item,depth+1);
  }
}

// Validate the whole snapshot before adding it to the current SQLite revision.
export function migrate(repo, snapshot) {
  checkDepth(snapshot);
  requireValid(Array.isArray(snapshot?.parcels) && Array.isArray(snapshot.deeds),
    'A backup must include parcels and deeds.');
  const incoming = {};
  for (const table of legacyTables) {
    const rows = snapshot[table] ?? [];
    requireValid(Array.isArray(rows),'Invalid table: '+table);
    const key = table === 'uploadedDocs' ? 'sha256' : 'id';
    const seen = new Set(repo[table].map(r=>r[key]));
    for (const row of rows) {
      const id = row?.[key];
      requireValid(typeof id === 'string' && /^[\w.:-]+$/.test(id),'Missing or invalid record ID in '+table);
      requireValid(!seen.has(id),'Duplicate '+table+' record. Nothing imported.');
      seen.add(id);
    }
    incoming[table] = rows;
  }
  requireValid(legacyTables.some(t=>incoming[t].length),'This backup is empty.');
  const keys = new Set();
  const existing = new Set(repo.parcels.map(p=>p.syntheticParcelKey));
  for (const p of incoming.parcels) {
    const key = p.syntheticParcelKey;
    requireValid(typeof key==='string' && key.trim() && !existing.has(key) && !keys.has(key),
      'Missing or overlapping parcel key. Nothing imported.');
    keys.add(key);
    for (const field of ['demoDistrict','demoMouza','plotDagNo','currentOwnerAlias']) {
      p[field] = String(p[field] ?? '');
    }
    p.surveyGenerations ??= [];
    requireValid(Array.isArray(p.surveyGenerations) && Array.isArray(p.versions ?? []),'Invalid parcel history.');
  }
  for (const table of ['deeds','registrations','mutations','transfers','alerts']) {
    for (const row of incoming[table]) {
      requireValid(keys.has(row.syntheticParcelKey),'Unlinked record in '+table);
    }
  }
  for (const f of incoming.fingerprints) {
    requireValid(['syntheticContent','observedSha256','referenceSha256'].every(k=>typeof f[k]==='string'),
      'Incomplete fingerprint.');
    const deed = incoming.deeds.find(d => d.id===f.recordId || d.documentHash===f.referenceSha256);
    const key = deed?.syntheticParcelKey ?? fingerprintKey(f);
    if (keys.has(key)) f.syntheticParcelKey = key;
    else throw new Error('Cannot safely link fingerprint '+f.id+' to an imported parcel.');
  }
  for (const entry of incoming.auditLogs) {
    entry.actorAlias = 'Legacy · '+String(entry.actorAlias ?? 'unknown');
  }
  if (!repo.parcels.length && snapshot.settings) {
    for (const [key,value] of Object.entries(snapshot.settings)) {
      if (!Object.hasOwn(repo.settings,key) || typeof repo.settings[key] !== 'number') continue;
      requireValid(Number.isInteger(value) && value >= (key.startsWith('rapid')?2:0) &&
        value <= (key==='rapidTransferWindowDays'?365:100),'Invalid setting '+key);
      repo.settings[key] = value;
    }
  }
  for (const table of legacyTables) repo[table].push(...incoming[table]);
  repo.addAuditLog('BROWSER_MIGRATION','Imported '+keys.size+' parcels and '+incoming.deeds.length+' deeds from legacy storage.');
}
