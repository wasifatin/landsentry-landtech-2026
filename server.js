import { migrate } from './src/migration.js';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { accounts } from './accounts.js';
import { LandRepository, computeSha256 } from './src/repository/storage.js';
import { deepClean } from './src/repository/sanitize.js';

const token = () => randomBytes(32).toString('hex');
export function openStore(path = join(homedir(), '.landsentry.sqlite')) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, salt TEXT, hash BLOB);
    CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY, actor TEXT, action TEXT,
      recorded TEXT DEFAULT CURRENT_TIMESTAMP, snapshot TEXT);`);
  return db;
}

export function provision(db, name) {
  if (db.prepare('SELECT name FROM users WHERE name=?').get(name)) return;
  const password = randomBytes(18).toString('base64url');
  const salt = token();
  db.prepare('INSERT INTO users VALUES (?,?,?)').run(name, salt, scryptSync(password, salt, 32));
  return password;
}

const intake = ['registerManualRecord','importParsedLandFile','addUploadedDoc'];
const manage = ['migrate','updateSettings','resetToSeed','simulateTamperDocument','resetDocument',
  'editDemo','removeUploadedDoc','clearUploadedDocs','clearUploadedPdfs','removeParcel','removeDeed'];
const common = ['updateAlertStatus','recalculateAllAlerts'];
export function api(db) {
  const sessions = new Map();
  const attempts = new Map();
  return async (req,res,next) => {
    if (req.url !== '/api') return next();
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    const reply = (status, data) => { res.statusCode = status; res.end(JSON.stringify(data)); };
    const fail = (code,message) => reply(code,{success:false,message});
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json' ||
        (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host &&
        req.headers.origin !== 'https://' + req.headers.host)) return fail(403,'Invalid request');
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        if ((size += chunk.length) > 10500000) return fail(413,'Input too large');
        chunks.push(chunk);
      }
      const {action, args = [], role, username, password, revision} = JSON.parse(Buffer.concat(chunks));
      const sid = req.headers.cookie?.match(/(?:^|; *)lsid=([a-f0-9]+)/)?.[1];
      let user = sessions.get(sid);
      if (action === 'logout') {
        sessions.delete(sid);
        res.setHeader('Set-Cookie','lsid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return reply(200,{success:true});
      }
      if (action === 'login') {
        const ip = req.socket.remoteAddress;
        const recent = (attempts.get(ip)||[]).filter(t => Date.now()-t < 60000);
        if (recent.length >= 10) return fail(429,'Try again in one minute.');
        attempts.set(ip,[...recent,Date.now()]);
        const account = Object.hasOwn(accounts,role) && accounts[role];
        const row = account && db.prepare('SELECT * FROM users WHERE name=?').get(account.username);
        if (!row || username !== row.name || typeof password !== 'string' ||
            !timingSafeEqual(row.hash,scryptSync(password,row.salt,32))) return fail(401,'Invalid login. Run npm run accounts for initial setup.');
        attempts.delete(ip);
        const id = token();
        user = {...account, role, expires: Date.now()+28800000};
        sessions.delete(sid);
        sessions.set(id,user);
        res.setHeader('Set-Cookie','lsid='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');
      }
      if (!user || user.expires <= Date.now()) return fail(401,'Please sign in again.');
      const last = db.prepare('SELECT id,snapshot FROM revisions ORDER BY id DESC LIMIT 1').get();
      const repo = Object.assign(new LandRepository(),last ? JSON.parse(last.snapshot) : {});
      const identity = {reviewerAlias:user.username,currentReviewerRole:user.role};
      Object.assign(repo.settings,identity);
      let version = last?.id || 0;
      if (!['login','session'].includes(action)) {
        if (!(common.includes(action) || (user.role === 'Land Auditor' ? manage : intake).includes(action)))
          return fail(403,'This action is unavailable for your reviewer role.');
        if (version !== revision) return fail(409,'Records changed. Reload before saving.');
        const input = deepClean(args);
        if (action === 'updateSettings' && Object.entries(input[0]).some(([k,v]) =>
          !Object.hasOwn(repo.settings,k) || typeof repo.settings[k] !== 'number' ||
          !Number.isInteger(v) || v < (k.startsWith('rapid') ? 2 : 0) || v > 365))
          return fail(400,'Invalid settings');
        if (action === 'updateAlertStatus') {
          if (!['New','Under Review','Resolved — No Issue Found','Escalated for Authorized Review'].includes(input[1]))
            return fail(400,'Invalid case status');
          input[3] = user.username;
        }
        if (['simulateTamperDocument','resetDocument'].includes(action) && !input[0]?.startsWith('doc-'))
          return fail(400,'Only seed documents can be edited.');
        if (action === 'addUploadedDoc') input[0].uploadedByRole = user.role;
        if (action === 'importParsedLandFile') input[2] = {recalc:true};
        if (action === 'migrate') {
          try { migrate(repo,input[0]); }
          catch (error) { return fail(400,error.message); }
        } else if (action === 'editDemo') {
          const doc = repo.fingerprints.find(f=>f.id===input[0] && f.id.startsWith('doc-'));
          if (!doc) return fail(400,'Only seed documents can be edited.');
          doc.syntheticContent = input[1];
          doc.observedSha256 = await computeSha256(input[1]);
          doc.integrityStatus = doc.observedSha256 === doc.referenceSha256 ? 'MATCH' : 'MISMATCH';
        } else repo[action](...input);
        Object.assign(repo.settings,identity);
        repo.recalculateAllAlerts();
        const result = db.prepare('INSERT OR IGNORE INTO revisions(id,actor,action,snapshot) VALUES (?,?,?,?)')
          .run(++version,user.username,action,JSON.stringify(repo));
        if (!result.changes) return fail(409,'Reload before saving.');
      }
      reply(200,{success:true,user,revision:version,state:repo});
    } catch { fail(400,'Request failed. Check input and database availability.'); }
  };
}
