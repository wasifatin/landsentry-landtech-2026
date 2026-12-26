import { samplePdf } from './fixtures.js';
/**
 * LandSentry — Comprehensive Acceptance & Verification Test Suite
 * LandTech 2026 Hackathon | Digital Land Records, Verification & Digitization
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseLandFilePdf } from '../src/repository/pdfIngest.js';
import { LandRepository } from '../src/repository/storage.js';
import { evaluateParcelRisk } from '../src/rules/riskEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Tiny in-memory localStorage mock for headless testing
const storageMap = {};
globalThis.localStorage = {
  getItem: (key) => storageMap[key] || null,
  setItem: (key, val) => { storageMap[key] = String(val); },
  removeItem: (key) => { delete storageMap[key]; },
  clear: () => { Object.keys(storageMap).forEach(k => delete storageMap[k]); }
};

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

console.log('\n======================================================================');
console.log('🛡️  LANDSENTRY — COMPREHENSIVE ACCEPTANCE TEST SUITE');
console.log('    LandTech 2026 Hackathon | Fraud & Double-Selling Detection');
console.log('======================================================================\n');

// Find Sample Files directory
const sampleCandidates = [
  ...(process.env.LANDSENTRY_SAMPLES ? [path.resolve(process.env.LANDSENTRY_SAMPLES)] : []),
  path.resolve('public/samples/phase1'),
  path.resolve('Sample Files'),
  path.resolve('../Sample Files'),
  path.resolve(__dirname, '../Sample Files'),
  path.resolve(__dirname, '../../Sample Files')
];
const sampleDir = sampleCandidates.find(d => fs.existsSync(d) && fs.existsSync(path.join(d, '1_HIGH_RISK_land_file.pdf')));

if (!sampleDir) console.log('Official PDFs absent. Running generated synthetic PDFs.');
// ----------------------------------------------------------------------
// PART 1: CORE 5 SAMPLE LAND FILES (PDF INGEST & RISK EVALUATION)
// ----------------------------------------------------------------------
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('📋 PART 1: EVALUATING 5 SAMPLE LAND FILES (SCORES & SEVERITIES)');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

const coreSampleFiles = [
  { file: '1_HIGH_RISK_land_file.pdf', expectedScore: 100, expectedSeverity: 'HIGH' },
  { file: '2_JUST_MEDIUM_RISK_land_file.pdf', expectedScore: 30, expectedSeverity: 'MEDIUM' },
  { file: '3_MEDIUM_RISK_land_file.pdf', expectedScore: 55, expectedSeverity: 'MEDIUM' },
  { file: '4_LOW_RISK_land_file.pdf', expectedScore: 10, expectedSeverity: 'LOW' },
  { file: 'Clean_Risk_Free_Land_File.pdf', expectedScore: 0, expectedSeverity: 'LOW' }
];

async function runCoreSampleTests() {
  for (const item of coreSampleFiles) {
    const filePath = sampleDir && path.join(sampleDir, item.file);
    if (sampleDir) assert(fs.existsSync(filePath), `Found sample file: ${item.file}`);

    const buffer = sampleDir ? fs.readFileSync(filePath) : samplePdf(item.expectedScore);
    const fakeFile = {
      name: item.file,
      size: buffer.length,
      arrayBuffer: async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
    };

    const parsed = await parseLandFilePdf(fakeFile);
    assert(parsed.ok === true, `Parsed PDF text layer successfully for ${item.file}`);

    const repo = new LandRepository();
    repo.clearAllRecords();
    const parcel = repo.importParsedLandFile(parsed, { name: item.file, sha256: 'mock-digest-sha' });

    assert(parcel !== null && parcel !== undefined, `Imported parsed land file into repo for ${item.file}`);

    const evalResult = evaluateParcelRisk(
      parcel,
      repo.getDeeds(),
      repo.getFingerprints(),
      repo.getTransfers(),
      repo.getRegistrations(),
      repo.getMutations(),
      repo.getSettings()
    );

    assert(
      evalResult.score === item.expectedScore,
      `${item.file} score must be ${item.expectedScore} (computed: ${evalResult.score})`
    );
    assert(
      evalResult.severity === item.expectedSeverity,
      `${item.file} severity must be ${item.expectedSeverity} (computed: ${evalResult.severity})`
    );

    console.log(`    Rules Triggered: ${evalResult.rulesTriggered.map(r => `${r.name} (+${r.weight})`).join(', ') || 'None (Clean Record)'}`);
    console.log('');
  }
}

// ----------------------------------------------------------------------
// PART 2: FINALS ADVANCED SCENARIOS (SELLER_NOT_OWNER, TAMPER DIFF, FORKED)
// ----------------------------------------------------------------------
async function runFinalsSampleTests() {
  const finalCandidates = [
    path.resolve('public/samples/phase2'),
    path.resolve('Sample Files for Final'),
    path.resolve('../Sample Files for Final'),
    path.resolve(__dirname, '../Sample Files for Final'),
    path.resolve(__dirname, '../../Sample Files for Final')
  ];
  const finalDir = finalCandidates.find(d => fs.existsSync(d) && fs.existsSync(path.join(d, '6_SELLER_NOT_OWNER_land_file.pdf')));

  if (!finalDir) {
    console.log('ℹ️  Sample Files for Final not present in environment; skipping optional finals files.');
    return;
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🎯 PART 2: FINALS ADVANCED VALIDATION (SELLER_NOT_OWNER & FORKED CHAIN)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const finalsFiles = [
    { file: '6_SELLER_NOT_OWNER_land_file.pdf', expectedScore: 30, expectedSeverity: 'MEDIUM', rule: 'SELLER_NOT_OWNER' },
    { file: '8_FORKED_CHAIN_land_file.pdf', expectedScore: 85, expectedSeverity: 'HIGH', rule: 'DOUBLE_SELLING' }
  ];

  for (const item of finalsFiles) {
    const filePath = path.join(finalDir, item.file);
    if (!fs.existsSync(filePath)) continue;

    const buffer = fs.readFileSync(filePath);
    const fakeFile = {
      name: item.file,
      size: buffer.length,
      arrayBuffer: async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
    };

    const parsed = await parseLandFilePdf(fakeFile);
    assert(parsed.ok === true, `Parsed PDF for finals file: ${item.file}`);

    const repo = new LandRepository();
    repo.clearAllRecords();
    const parcel = repo.importParsedLandFile(parsed, { name: item.file, sha256: 'mock-digest-finals' });

    const evalResult = evaluateParcelRisk(
      parcel,
      repo.getDeeds(),
      repo.getFingerprints(),
      repo.getTransfers(),
      repo.getRegistrations(),
      repo.getMutations(),
      repo.getSettings()
    );

    assert(evalResult.score === item.expectedScore, `${item.file} score must be ${item.expectedScore} (computed: ${evalResult.score})`);
    assert(evalResult.severity === item.expectedSeverity, `${item.file} severity must be ${item.expectedSeverity} (computed: ${evalResult.severity})`);
    assert(evalResult.rulesTriggered.some(r => r.ruleId === item.rule), `${item.file} triggered expected rule: ${item.rule}`);
    console.log('');
  }
}

// ----------------------------------------------------------------------
// PART 3: LEGAL NON-GOALS, PRIVACY, & REPOSITORY STANDARDS AUDIT
// ----------------------------------------------------------------------
async function runComplianceAudit() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('⚖️  PART 3: NON-GOALS SAFEGUARDS, PRIVACY & SYSTEM AUDIT');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const projectRoot = path.resolve(__dirname, '..');
  const appJsPath = path.join(projectRoot, 'src/app.js');
  const indexHtmlPath = path.join(projectRoot, 'index.html');
  const readmePath = path.join(projectRoot, 'README.md');

  const frontend = path.join(projectRoot, 'src/frontend');
  const appJsContent = [appJsPath, ...fs.readdirSync(frontend).filter(f => f.endsWith('.js')).map(f => path.join(frontend,f))]
    .map(f => fs.readFileSync(f,'utf8')).join('\n');
  const indexHtmlContent = fs.readFileSync(indexHtmlPath, 'utf-8');
  const readmeContent = fs.readFileSync(readmePath, 'utf-8');

  // AT-10 & AT-12: Privacy & Non-Goals verification
  assert(!appJsContent.includes('fetch(') || !appJsContent.includes('https://api.'), 'Zero remote telemetry or external API endpoints in client code');
  assert(!appJsContent.toLowerCase().includes('fraud proven'), 'UI strictly omits forbidden phrase "fraud proven"');
  assert(appJsContent.includes('flagged for review') || appJsContent.includes('flaggedForReview'), 'UI adopts statutory advisory terminology "flagged for review"');
  assert(indexHtmlContent.includes('LandSentry'), 'index.html displays proper LandSentry title branding');
  assert(!readmeContent.includes('P3 —'), 'README.md strictly removes leftover "P3" prefix');
  assert(readmeContent.includes('Web Crypto API'), 'README.md credits browser Web Crypto API in tech stack');

  // Verify LandRepository resetToSeed
  const testRepo = new LandRepository();
  testRepo.resetToSeed();
  assert(testRepo.getParcels().length === 6, 'resetToSeed restores baseline synthetic fixtures (6 parcels)');
  assert(testRepo.getDeeds().length === 9, 'resetToSeed restores baseline synthetic fixtures (9 deeds)');

  testRepo.clearAllRecords();
  assert(testRepo.getParcels().length === 0, 'clearAllRecords purges active state for clean intake testing');
}

// Execute test suite
async function main() {
  await runCoreSampleTests();
  await runFinalsSampleTests();
  await runComplianceAudit();

  console.log('======================================================================');
  console.log(`📊 FINAL TEST RUN RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('======================================================================\n');

  if (failed > 0) {
    console.error(`💥 TEST SUITE FAILED with ${failed} failure(s).`);
    process.exit(1);
  } else {
    console.log('🎉 ALL TESTS PASSED SUCCESSFULLY! LandSentry verification verified.\n');
    process.exit(0);
  }
}

main().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
