import fs from 'fs';
import path from 'path';
import { parseLandFilePdf } from '../src/repository/pdfIngest.js';
import { LandRepository } from '../src/repository/storage.js';
import { evaluateParcelRisk } from '../src/rules/riskEngine.js';

const sampleDir = path.resolve('../Sample Files');
const files = [
  '1_HIGH_RISK_land_file.pdf',
  '2_JUST_MEDIUM_RISK_land_file.pdf',
  '3_MEDIUM_RISK_land_file.pdf',
  '4_LOW_RISK_land_file.pdf',
  'Clean_Risk_Free_Land_File.pdf'
];

async function run() {
  console.log('Testing 5 existing sample files:');
  for (const f of files) {
    const fullPath = path.join(sampleDir, f);
    if (!fs.existsSync(fullPath)) {
      console.log('Not found:', fullPath);
      continue;
    }
    const buf = fs.readFileSync(fullPath);
    const fileObj = {
      name: f,
      size: buf.length,
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    };

    const parsed = await parseLandFilePdf(fileObj);
    const repo = new LandRepository();
    repo.clearAllRecords();
    const parcel = repo.importParsedLandFile(parsed, { name: f, sha256: 'mock-sha' });
    const ev = evaluateParcelRisk(
      parcel,
      repo.getDeeds(),
      repo.getFingerprints(),
      repo.getTransfers(),
      repo.getRegistrations(),
      repo.getMutations(),
      repo.getSettings()
    );

    console.log(`\nFile: ${f}`);
    console.log(`  Expected Score: ${parsed.testSheet?.score}`);
    console.log(`  Computed Score: ${ev.score} (Severity: ${ev.severity})`);
    console.log(`  Rules: ${ev.rulesTriggered.map(r => `${r.ruleId}(+${r.weight})`).join(', ')}`);
    if (ev.score === parsed.testSheet?.score) {
      console.log('  ✅ MATCHES EXPECTED SCORE EXACTLY');
    } else {
      console.log(`  ❌ MISMATCH: expected ${parsed.testSheet?.score}, got ${ev.score}`);
    }
  }

  // Also test Sample Files for Final
  const finalDir = path.resolve('../Sample Files for Final');
  const finalFiles = [
    '6_SELLER_NOT_OWNER_land_file.pdf',
    '7A_TAMPER_PAIR_original_registry_copy.pdf',
    '7B_TAMPER_PAIR_altered_copy.pdf',
    '8_FORKED_CHAIN_land_file.pdf'
  ];
  console.log('\nTesting Finals sample files:');
  for (const f of finalFiles) {
    const fullPath = path.join(finalDir, f);
    if (!fs.existsSync(fullPath)) continue;
    const buf = fs.readFileSync(fullPath);
    const fileObj = {
      name: f,
      size: buf.length,
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    };
    const parsed = await parseLandFilePdf(fileObj);
    const repo = new LandRepository();
    repo.clearAllRecords();
    const parcel = repo.importParsedLandFile(parsed, { name: f, sha256: 'mock-sha' });
    const ev = evaluateParcelRisk(
      parcel,
      repo.getDeeds(),
      repo.getFingerprints(),
      repo.getTransfers(),
      repo.getRegistrations(),
      repo.getMutations(),
      repo.getSettings()
    );
    console.log(`\nFinal File: ${f}`);
    console.log(`  Expected Score: ${parsed.testSheet?.score}`);
    console.log(`  Computed Score: ${ev.score} (Severity: ${ev.severity})`);
    console.log(`  Rules: ${ev.rulesTriggered.map(r => `${r.ruleId}(+${r.weight})`).join(', ')}`);
  }
}

run();
