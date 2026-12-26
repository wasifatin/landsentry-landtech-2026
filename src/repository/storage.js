/**
 * LandSentry — Repository & Persistence Layer (ES Module)
 */

import {
  SEED_PARCELS,
  SEED_DEEDS,
  SEED_REGISTRATIONS,
  SEED_MUTATIONS,
  SEED_FINGERPRINTS,
  SEED_TRANSFERS,

  SEED_AUDIT_LOGS,
  INITIAL_SETTINGS
} from '../data/seedData.js';
import { deepClean } from './sanitize.js';
import { evaluateParcelRisk, fingerprintKey } from '../rules/riskEngine.js';

export class LandRepository {
  constructor() {
    this.parcels = [];
    this.deeds = [];
    this.registrations = [];
    this.mutations = [];
    this.fingerprints = [];
    this.transfers = [];
    this.alerts = [];
    this.auditLogs = [];
    this.uploadedDocs = [];
    this.settings = { ...INITIAL_SETTINGS };

  }



  resetToSeed() {
    this.parcels = JSON.parse(JSON.stringify(SEED_PARCELS));
    this.deeds = JSON.parse(JSON.stringify(SEED_DEEDS));
    this.registrations = JSON.parse(JSON.stringify(SEED_REGISTRATIONS));
    this.mutations = JSON.parse(JSON.stringify(SEED_MUTATIONS));
    this.fingerprints = structuredClone(SEED_FINGERPRINTS).map(f => ({...f, syntheticParcelKey: fingerprintKey(f)}));
    this.transfers = JSON.parse(JSON.stringify(SEED_TRANSFERS));
    this.uploadedDocs = [];
    this.alerts = [];
    this.auditLogs = [...this.auditLogs, ...structuredClone(SEED_AUDIT_LOGS)];
    this.settings = JSON.parse(JSON.stringify(INITIAL_SETTINGS));

    this.recalculateAllAlerts();
    this.addAuditLog('SYSTEM_RESET', 'All demonstration datasets and risk parameters reset to factory seed values.');
  }

  clearAllRecords() {
    this.parcels = [];
    this.deeds = [];
    this.registrations = [];
    this.mutations = [];
    this.fingerprints = [];
    this.transfers = [];
    this.alerts = [];
    this.auditLogs = [];
    this.uploadedDocs = [];
    this.settings = JSON.parse(JSON.stringify(INITIAL_SETTINGS));
    this.settings.currentReviewerRole = 'Sub-Registrar';

    this.addAuditLog('SYSTEM_RESET', 'All records cleared. System ready for live manual file input and dynamic verification.');
  }

  getParcels() { return this.parcels; }
  getDeeds() { return this.deeds; }
  getRegistrations() { return this.registrations; }
  getMutations() { return this.mutations; }
  getFingerprints() { return this.fingerprints; }
  getTransfers() { return this.transfers; }
  getAlerts() { return this.alerts; }
  getAuditLogs() { return this.auditLogs; }
  getUploadedDocs(unitId) {
    if (!unitId) return this.uploadedDocs;
    return this.uploadedDocs.filter(d => d.unitId === unitId);
  }
  addUploadedDoc(doc) {
    doc = deepClean(doc);
    this.uploadedDocs.unshift(doc);
    this.addAuditLog(
      'DOC_VERIFIED',
      `Archived document ${doc.name} (${doc.category}) with SHA-256: ${doc.sha256.substring(0, 16)}...`
    );
  }

  removeUploadedDoc(docSha256) {
    const doc = this.uploadedDocs.find(d => d.sha256 === docSha256);
    this.uploadedDocs = this.uploadedDocs.filter(d => d.sha256 !== docSha256);
    if (doc) this.addAuditLog('DOC_REMOVED', `Removed ${doc.name} from upload list. Records retained.`);
  }

  clearUploadedDocs(unitId = null) {
    this.uploadedDocs = this.uploadedDocs.filter(d => unitId && d.unitId !== unitId);
    this.addAuditLog('DOCS_CLEARED', 'Cleared upload list. Records retained.');
  }

  clearUploadedPdfs() {
    this.uploadedDocs = this.uploadedDocs.filter(d => !d.name?.toLowerCase().endsWith('.pdf'));
    this.addAuditLog('PDFS_CLEARED', 'Cleared PDF upload list. Records retained.');
  }

  removeParcel(parcelId) {
    const parcel = this.parcels.find(p => p.id === parcelId || p.syntheticParcelKey === parcelId);
    if (!parcel) return false;
    const key = parcel.syntheticParcelKey;

    // Clean up baseline/tamperDiff (they live on the parcel object itself)
    delete parcel.registryBaseline;
    delete parcel.tamperDiff;

    this.parcels = this.parcels.filter(p => p.id !== parcel.id && p.syntheticParcelKey !== key);
    this.deeds = this.deeds.filter(d => d.syntheticParcelKey !== key);
    this.registrations = this.registrations.filter(r => r.syntheticParcelKey !== key);
    this.mutations = this.mutations.filter(m => m.syntheticParcelKey !== key);
    this.transfers = this.transfers.filter(t => t.syntheticParcelKey !== key);
    this.alerts = this.alerts.filter(a => a.syntheticParcelKey !== key);
    this.fingerprints = this.fingerprints.filter(f => fingerprintKey(f) !== key);
    this.uploadedDocs = this.uploadedDocs.filter(d => !d.associatedParcelKey || d.associatedParcelKey !== key);

    this.recalculateAllAlerts();
    this.addAuditLog('RECORD_REMOVED', `Removed land parcel record ${key} (Plot ${parcel.plotDagNo}, Mouza: ${parcel.demoMouza}) and all associated records.`);
    return true;
  }

  removeDeed(deedId) {
    const deed = this.deeds.find(d => d.id === deedId || d.deedNo === deedId);
    if (!deed) return false;

    // Clean up tamperDiff if it references this deed
    const linkedParcel = this.parcels.find(p => p.syntheticParcelKey === deed.syntheticParcelKey);
    if (linkedParcel) {
      if (linkedParcel.registryBaseline && linkedParcel.registryBaseline.deedNo === deed.deedNo) {
        delete linkedParcel.registryBaseline;
        delete linkedParcel.tamperDiff;
      } else if (linkedParcel.tamperDiff && linkedParcel.tamperDiff.deedNo === deed.deedNo) {
        delete linkedParcel.tamperDiff;
      }
    }

    if (linkedParcel?.versions) linkedParcel.versions = linkedParcel.versions.filter(v => v.deedNo !== deed.deedNo);
    this.deeds = this.deeds.filter(d => d.id !== deed.id);
    this.fingerprints = this.fingerprints.filter(f => fingerprintKey(f) !== deed.syntheticParcelKey || f.recordId !== deed.deedNo);
    this.registrations = this.registrations.filter(r => r.syntheticParcelKey !== deed.syntheticParcelKey || r.deedNo !== deed.deedNo && r.deedRef !== deed.deedNo);
    this.mutations = this.mutations.filter(m => m.syntheticParcelKey !== deed.syntheticParcelKey || (m.sourceDeedNo ?? m.deedRef) !== deed.deedNo);
    this.transfers = this.transfers.filter(t => t.syntheticParcelKey !== deed.syntheticParcelKey || t.deedNo !== deed.deedNo);
    if (deed.documentHash) {

      this.uploadedDocs = this.uploadedDocs.filter(u => u.sha256 !== deed.documentHash);
    }

    this.recalculateAllAlerts();
    this.addAuditLog('DEED_REMOVED', `Removed deed ${deed.deedNo} and updated fraud risk calculations.`);
    return true;
  }

  clearHistory() {
    this.auditLogs = [];
    this.addAuditLog('HISTORY_CLEARED', 'Program history and audit log trail cleared.');
  }

  registerManualRecord(data) {
    data = deepClean(data);
    const {
      plotDagNo, mouza, district, khatianNo, deedNo, deedDate, seller, buyer, area,
      confirmedRegistered, mutationStatus,
      docFile = null,
      docCategory = 'Registered Sale Deed'
    } = data;

    if (confirmedRegistered !== true || ![plotDagNo,mouza,district,khatianNo,deedNo,seller,buyer,mutationStatus]
      .every(x=>typeof x==='string' && x.trim()) || !Number.isFinite(Date.parse(deedDate)) ||
      new Date(deedDate).toISOString().slice(0,10)!==deedDate) throw new Error('Confirm registered deed fields.');
    const areaNum = Number(area);
    if (!Number.isFinite(areaNum) || areaNum <= 0) throw new Error('Invalid area');
    if(data.sequence!=null&&(!Number.isSafeInteger(data.sequence)||data.sequence<1)) throw new Error('Invalid sequence');
    if(data.totalArea!=null&&(!Number.isFinite(data.totalArea)||data.totalArea<=0)) throw new Error('Invalid total area');
    const cleanDag = String(plotDagNo).trim();
    const cleanMouza = String(mouza).trim();

    // 1. Find or create parcel
    let parcel = this.parcels.find(p => String(p.plotDagNo).trim() === cleanDag && p.demoMouza === cleanMouza && p.demoDistrict === district);
    if (!parcel) {
      const pId = `parcel-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const parcelKey = 'PARCEL-' + [district,cleanMouza,cleanDag].map(encodeURIComponent).join(':');
      parcel = {
        id: pId,
        syntheticParcelKey: parcelKey,
        demoDistrict: district,
        demoMouza: cleanMouza,
        plotDagNo: cleanDag,
        primaryKhatianRef: khatianNo,
        declaredArea: data.totalArea??areaNum,
        areaUnit: 'Decimals',
        status: 'ACTIVE',
        currentOwnerAlias: buyer,
        surveyGenerations: [
          { surveyType: 'RS', dagNo: cleanDag, khatianNo: khatianNo, recordedAreaDecimal: data.totalArea??areaNum, surveyYear: '2024', remarks: 'Manual Registration Record' }
        ]
      };
      this.parcels.push(parcel);
    } else {
      if(data.totalArea!=null && data.totalArea!==parcel.declaredArea) throw new Error('Parcel area differs from the recorded total');
      parcel.currentOwnerAlias = buyer;
    }

    // 2. Add deed
    const dId = `deed-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const deed = {
      id: dId,
      deedNo: deedNo,
      deedRef: deedNo,
      syntheticParcelKey: parcel.syntheticParcelKey,
      subRegistryOffice: `${district} Sub-Registry Office`,
      sourceRegistryOffice: `${district} Sub-Registry Office`,
      deedDate: deedDate, sequence:data.sequence,
      deedType: 'Saf-Kabala (Outright Sale)',
      sellerAlias: seller,
      buyerAlias: buyer,
      conveyedAreaDecimal: areaNum,
      declaredArea: areaNum,
      saleStatus: 'REGISTERED',
      documentHash: docFile?.sha256 || 'SHA256-MANUAL-INTAKE',
      fileName: docFile?.name || ''
    };
    this.deeds.push(deed);

    // 3. Add registration record
    const rId = `reg-${Date.now()}`;
    this.registrations.push({
      id: rId,
      syntheticParcelKey: parcel.syntheticParcelKey,
      deedNo: deedNo,
      deedRef: deedNo,
      transferDate: deedDate,
      sellerAlias: seller,
      buyerAlias: buyer,
      area: areaNum,
      areaUnit: 'Decimals',
      registrationStatus: 'REGISTERED'
    });

    // 4. Add mutation record based on selected status
    const mId = `mut-${Date.now()}`;
    const isPresent = mutationStatus !== 'RECORD_MISSING';
    this.mutations.push({
      id: mId,
      syntheticParcelKey: parcel.syntheticParcelKey,
      caseNo: `MUT-${Date.now().toString().slice(-5)}`,
      sourceDeedNo: deedNo, deedRef: isPresent ? deedNo : 'N/A',
      mutationDate: deedDate,
      applicantAlias: buyer,
      buyerAlias: buyer,
      area: areaNum,
      areaUnit: 'Decimals',
      isRecordPresent: isPresent,
      mutationStatus: isPresent ? mutationStatus : 'RECORD_MISSING'
    });

    // 5. Add transfer entry
    this.transfers.push({
      id: `tr-${Date.now()}`,
      syntheticParcelKey: parcel.syntheticParcelKey,
      eventDate: deedDate, sequence:data.sequence, authority:data.authority,
      deedId: deedNo,
      sellerAlias: seller,
      buyerAlias: buyer,
      area: areaNum,
      status: 'NORMAL_TRANSFER'
    });

    // 6. If document uploaded, add fingerprint
    if (docFile && docFile.sha256) {
      this.fingerprints.push({
        id: `fp-${Date.now()}`, syntheticParcelKey: parcel.syntheticParcelKey, recordId: deedNo,
        documentTitle: `${docCategory} — ${deedNo}`,
        sourceFileSha256: docFile.sha256,
        referenceSha256: docFile.sha256,
        observedSha256: docFile.sha256,
        syntheticContent: `[MANUAL UPLOAD INTAKE: ${docFile.name} | Size: ${docFile.sizeFormatted} | Category: ${docCategory} | SHA-256: ${docFile.sha256}]`,
        integrityStatus: 'UNVERIFIED',
        notes: 'File format checked. No independent reference.'
      });
      this.addUploadedDoc({
        ...docFile,
        unitId: 'parcels',
        category: docCategory,
        uploadedByRole: this.settings.currentReviewerRole
      });
    }

    // 7. Deterministic re-evaluation of fraud rules
    this.recalculateAllAlerts();
    this.addAuditLog('MANUAL_INTAKE', `Manually registered deed ${deedNo} for Dag ${cleanDag} (${cleanMouza}). Real-time fraud analysis executed.`);

    return parcel;
  }
  /**
   * Load a land file that was auto-detected from a PDF (see pdfIngest.js).
   * Idempotent: re-importing the same file preserves previous versions.
   * Pass { recalc:false } when importing a batch, then call recalculateAllAlerts() once.
   */
  importParsedLandFile(parsed, docMeta = null, { recalc = true } = {}) {
    parsed = deepClean(parsed);
    docMeta = docMeta ? deepClean(docMeta) : docMeta;
    if (!parsed?.parcelKey || !parsed.deed?.no || !parsed.deed.buyer || !parsed.deed.seller ||
        !(parsed.deed.area > 0)) throw new Error('Incomplete deed');
    const key = parsed.parcelKey;
    const d = parsed.deed;
    if (!d.date || !Number.isFinite(Date.parse(d.date)) || new Date(d.date).toISOString().slice(0,10)!==d.date || !d.status) {
      throw new Error('Confirm registration date and deed status before importing.');
    }
    const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const SRC = 'PDF_IMPORT';

    const existingParcel = this.parcels.find(p => p.syntheticParcelKey === key);
    const digest = docMeta?.sha256;
    if (digest && existingParcel?.versions?.some(v => v.deedNo === d.no && v.sha256 === digest)) {
      return existingParcel;
    }
    // Keep one active record per deed and retain earlier inputs as versions.
    const keep = x => x.syntheticParcelKey !== key || x.importSource !== SRC ||
      (x.sourceDeedNo ?? x.deedNo ?? x.deedRef) !== d.no;
    this.registrations = this.registrations.filter(keep);
    this.mutations = this.mutations.filter(keep);

    // 2. Parcel (+ survey generations CS/SA/RS/BS)
    let parcel = existingParcel;
    const surveys = ((parsed.porcha && parsed.porcha.rows) || []).map(r => ({
      surveyType: r.type, dagNo: d.plot, khatianNo: parsed.khatian,
      recordedAreaDecimal: r.area, surveyYear: r.year, remarks: r.remarks || ''
    }));
    if (!parcel) {
      parcel = {
        id: `parcel-${uid()}`, syntheticParcelKey: key, demoDistrict: d.district || 'Unknown', demoMouza: d.mouza || 'Unknown',
        plotDagNo: String(d.plot || ''), surveyGenerations: surveys, primaryKhatianRef: parsed.khatian,
        declaredArea: d.totalArea || d.area || 0, areaUnit: 'Decimals', status: 'ACTIVE', currentOwnerAlias: d.buyer,
        scenarioTag: 'Auto-imported from PDF', importSource: SRC
      };
      this.parcels.push(parcel);
    } else {
      if (surveys.length) parcel.surveyGenerations = surveys;
    }
    if(d.totalArea>0) parcel.declaredArea=d.totalArea;
    parcel.versions ??= [];
    const baseline = parcel.versions.find(v => v.deedNo === d.no) ??
      (parcel.registryBaseline?.deedNo === d.no ? parcel.registryBaseline : null);
    const registryOffice = parsed.registryOffice ? `${parsed.registryOffice} Sub-Registry Office` : `${d.district || 'Unknown'} Sub-Registry Office`;

    // 3. Main deed + every other registered deed found by the NEC / Form 52 search
    const addDeed = (deed) => {
      const previous = this.deeds.find(x => x.syntheticParcelKey === key && x.deedNo === deed.deedNo);
      if (previous) {
        if (deed.deedNo === d.no) Object.assign(previous, deed);
        return;
      }
      this.deeds.push({ id: `deed-${uid()}`, parcelId: parcel.id, syntheticParcelKey: key, importSource: SRC, ...deed });
    };
    addDeed({
      deedNo: d.no, deedRef: d.no, deedType: d.type || 'Saf-Kabala (Sale Deed)', deedDate: d.date, sequence:d.sequence, timestamp:d.timestamp,
      sellerAlias: d.seller, buyerAlias: d.buyer, conveyedAreaDecimal: d.area, declaredArea: d.area,
      registryVolumeAreaDecimal: d.volumeArea ?? null, saleStatus: d.status,
      sourceRegistryOffice: registryOffice, subRegistryOffice: registryOffice,
      documentHash: docMeta?.sha256 || 'SHA256-PDF-IMPORT', fileName: docMeta?.name || ''
    });
    ((parsed.nec && parsed.nec.otherDeeds) || []).forEach(o => {
      const leg = (parsed.chain || []).find(c => c.deedNo === o.deedNo);
      addDeed({
        deedNo: o.deedNo, deedRef: o.deedNo, deedType: 'Registered deed (found via NEC / Form 52 search)', deedDate: o.date,
        sellerAlias: leg ? leg.seller : 'Not stated in NEC search', buyerAlias: o.buyer,
        conveyedAreaDecimal: leg?.area ?? null, sequence:leg?.sequence, declaredArea: '—', saleStatus: o.status === 'REGISTERED' ? 'REGISTERED' : o.status,
        sourceRegistryOffice: registryOffice, subRegistryOffice: registryOffice,
        documentHash: '', fileName: ''
      });
    });

    const latest = this.deeds.filter(x=>x.syntheticParcelKey===key && x.saleStatus==='REGISTERED')
      .sort((a,b)=>String(b.deedDate).localeCompare(String(a.deedDate)))[0];
    parcel.latestDate = latest?.deedDate ?? null;
    parcel.currentOwnerAlias = latest?.buyerAlias || 'Unknown';
    if (latest?.deedNo === d.no) {
      parcel.demoDistrict = d.district || 'Unknown';
      parcel.demoMouza = d.mouza || 'Unknown';
      parcel.primaryKhatianRef = parsed.khatian || '';
      parcel.plotDagNo = String(d.plot ?? '');
    }
    // 4. Registration record (what the Sub-Registry scanned copy says)
    this.registrations.push({
      id: `reg-${uid()}`, parcelId: parcel.id, syntheticParcelKey: key, importSource: SRC,
      deedNo: d.no, deedRef: d.no, transferDate: d.date, sellerAlias: d.seller, buyerAlias: d.buyer,
      area: d.area, areaUnit: 'Decimals', registrationStatus: d.status, surveyKhatianRef: parsed.khatian,
      subRegistryOffice: registryOffice
    });

    // 5. Mutation record (AC Land)
    const m = parsed.mutation && parsed.mutation.status ? parsed.mutation : null;
    this.mutations.push({
      id: `mut-${uid()}`, parcelId: parcel.id, syntheticParcelKey: key, importSource: SRC,
      sourceDeedNo: d.no, caseNo: m?.caseNo || 'N/A', deedRef: m ? (m.deedRef || d.no) : 'N/A', mutationDate: d.date,
      applicantAlias: m?.buyer || '', buyerAlias: m?.buyer || '', sellerAlias: d.seller,
      area: m?.area ?? 0, areaUnit: 'Decimals', isRecordPresent: !!m,
      mutationStatus: m ? m.status : 'RECORD_MISSING', dcrNo: m?.dcr || '',
      surveyKhatianRef: parsed.khatian, acLandOffice: parsed.landOffice || ''
    });

    // 6. Chain of title → transfer events (feeds the rapid-transfer rule)
    const chain=[...(parsed.chain||[])];
    if(d.status==='REGISTERED' && !chain.some(c=>c.deedNo===d.no))
      chain.push({date:d.date,deedNo:d.no,seller:d.seller,buyer:d.buyer});
    chain.forEach(c => {
      const prior = this.transfers.find(t=>t.syntheticParcelKey===key && t.deedNo===c.deedNo);
      if (prior) return;
      this.transfers.push({
        id: `tr-${uid()}`, parcelId: parcel.id, syntheticParcelKey: key, importSource: SRC,
        eventDate: c.date, deedId: c.deedNo, deedNo: c.deedNo, sellerAlias: c.seller, buyerAlias: c.buyer,
        sequence:c.sequence, area: c.deedNo === d.no ? d.area : c.area ?? null, status: 'NORMAL_TRANSFER'
      });
    });

    const activeLeg = this.transfers.find(t=>t.syntheticParcelKey===key && t.deedNo===d.no);
    if (activeLeg) {
      const source=chain.find(c=>c.deedNo===d.no);
      const timestamp=source?.date?.startsWith(d.date+'T') ? source.date : null;
      Object.assign(activeLeg,{
        sellerAlias:d.seller, buyerAlias:d.buyer, eventDate:d.timestamp||timestamp||d.date,
        area:d.area, authority:d.authority, sequence:d.sequence??source?.sequence
      });
    }
    // 7. Document fingerprint: printed scanned-copy hash vs registry archive hash
    if (docMeta?.sha256 || d.scannedSha || d.registrySha || d.volumeArea != null) {
      const comparable = !!(d.scannedSha && d.registrySha);
      const same = d.scannedSha === d.registrySha;
      const volDiff = d.volumeArea != null && Math.abs(d.volumeArea - d.area) > 0.01;
      this.fingerprints.push({
        id: `fp-${uid()}`, syntheticParcelKey: key, recordId: d.no, importSource: SRC, sourceFileSha256: docMeta?.sha256 || '',
        documentTitle: `${d.type || 'Deed'} — ${d.no}`,
        syntheticContent: `PDF-INTAKE|PARCEL:${key}|PLOT:${d.plot}|AREA:${d.area}|SELLER:${d.seller}|BUYER:${d.buyer}|DATE:${d.date}|FILE:${docMeta?.name || ''}`,
        referenceSha256: d.registrySha || '', observedSha256: d.scannedSha || '',
        integrityStatus: comparable && !same ? 'MISMATCH' : volDiff ? 'METADATA_INCONSISTENCY' : comparable ? 'MATCH' : 'UNVERIFIED',
        inconsistentFields: volDiff ? [`Scanned copy area ${d.area} dec vs registry volume area ${d.volumeArea} dec`] : undefined,
        notes: !comparable ? 'No pair of printed hashes available. Authenticity unverified.' : same
          ? 'Both printed values match. No independent registry source was queried.'
          : `Scanned-copy SHA-256 printed in the file does not match the registry archive reference hash.${volDiff ? ` Area also differs: scanned copy ${d.area} dec vs registry volume ${d.volumeArea} dec.` : ''} Hash comparison checks against the stored reference only; it does not prove legal validity or ownership.`
      });
    }

    // 8. Archive the uploaded file itself
    if (docMeta && docMeta.sha256) {
      this.uploadedDocs = this.uploadedDocs.filter(x => x.sha256 !== docMeta.sha256);
      this.addUploadedDoc({
        ...docMeta, unitId: docMeta.unitId || 'parcels', category: 'Complete Land File (auto-detected)',
        associatedParcelKey: key, uploadedByRole: this.settings.currentReviewerRole
      });
    }

    // 9. Registry Variance Baseline / Tamper Diff
    const formatBoundaries = (b) => {
      if (!b) return '';
      if (typeof b === 'string') return b;
      return Object.entries(b).map(([dir, desc]) => `${dir}: ${desc}`).join('; ');
    };
    const currentFields = {
      seller: d.seller || '', buyer: d.buyer || '', date: d.date || '',
      plot: String(d.plot || ''), mouza: d.mouza || '',
      khatian: parsed.khatian || '', area: d.area ?? '',
      volumeArea: d.volumeArea ?? '', consideration: d.consideration ?? '',
      boundaries: formatBoundaries(d.boundaries)
    };
    parcel.tamperDiff = null;
    if (baseline) {
      const base = baseline.fields;
      const LABELS = {
        seller: 'Seller', buyer: 'Buyer', date: 'Registration Date',
        plot: 'Plot / Dag No.', mouza: 'Mouza', khatian: 'Khatian',
        area: 'Land Area (scanned)', volumeArea: 'Registry Volume Area',
        consideration: 'Consideration (BDT)', boundaries: 'Boundaries'
      };
      const changes = [];
      for (const [field, label] of Object.entries(LABELS)) {
        const before = String(base[field] ?? '');
        const after = String(currentFields[field] ?? '');
        if (before !== after) changes.push({ field, label, before, after });
      }
      parcel.tamperDiff = {
        deedNo: d.no,
        baselineFile: baseline.fileName,
        suspectFile: docMeta?.name || '',
        comparedAt: new Date().toISOString(),
        changes
      };
    }

    parcel.versions.push({
      deedNo: d.no, fileName: docMeta?.name || '', sha256: digest,
      fields: currentFields, parsed, importedAt: new Date().toISOString(),
      changes: parcel.tamperDiff?.changes || [], trust: 'UNVERIFIED'
    });
    const active = new Map(parcel.versions.map(v=>[v.deedNo,v]));
    parcel.incompleteFields = [...active.values()].flatMap(v=>(v.parsed?.incompleteFields || []).map(k=>v.deedNo+' '+k));
    if (recalc) this.recalculateAllAlerts();
    this.addAuditLog(
      'PDF_AUTO_INTAKE',
      `Auto-detected and imported ${docMeta?.name || 'PDF'}: parcel ${key}, deed ${d.no}, ${(parsed.chain || []).length} chain transfer(s), ${(parsed.nec?.otherDeeds || []).length} other registered deed(s).`
    );
    return parcel;
  }

  getSettings() { return this.settings; }

  updateSettings(newSettings) {
    const prev = { ...this.settings };
    this.settings = { ...this.settings, ...newSettings };
    this.addAuditLog(
      'SETTINGS_UPDATED',
      `Updated detection settings. Rapid threshold: ${this.settings.rapidTransferCountThreshold} transfers in ${this.settings.rapidTransferWindowDays} days. Role: ${this.settings.currentReviewerRole}`
    );

    if (
      prev.rapidTransferCountThreshold !== this.settings.rapidTransferCountThreshold ||
      prev.rapidTransferWindowDays !== this.settings.rapidTransferWindowDays ||
      prev.weightDoubleSelling !== this.settings.weightDoubleSelling ||
      prev.weightDocumentIntegrity !== this.settings.weightDocumentIntegrity ||
      prev.weightRapidTransfer !== this.settings.weightRapidTransfer ||
      prev.weightRegMutationMismatch !== this.settings.weightRegMutationMismatch ||
      prev.weightMissingFields !== this.settings.weightMissingFields ||
      prev.weightSellerNotOwner !== this.settings.weightSellerNotOwner
    ) {
      this.recalculateAllAlerts();
    }
  }

  recalculateAllAlerts() {
    this.parcels.forEach(parcel => {
      const evaluation = evaluateParcelRisk(
        parcel,
        this.deeds,
        this.fingerprints,
        this.transfers,
        this.registrations,
        this.mutations,
        this.settings
      );

      parcel.holdings=evaluation.balances;
      parcel.needsVerification=evaluation.rulesTriggered.some(r=>r.ruleId==='TITLE_REVIEW');
      parcel.ownershipDisputed = evaluation.rulesTriggered.some(r=>['DOUBLE_SELLING','SELLER_NOT_OWNER'].includes(r.ruleId)) ||
        parcel.versions?.some(v=>v.changes?.some(c=>['seller','buyer'].includes(c.field))) || false;
      if (parcel.ownershipDisputed) parcel.currentOwnerAlias = 'Disputed';
      else if(parcel.needsVerification) parcel.currentOwnerAlias='Unconfirmed';
      else if(parcel.holdings.length) parcel.currentOwnerAlias=parcel.holdings.map(([name])=>name).join(', ');
      else if (parcel.currentOwnerAlias === 'Disputed') {
        parcel.currentOwnerAlias = this.deeds.filter(d=>d.syntheticParcelKey===parcel.syntheticParcelKey && d.saleStatus==='REGISTERED')
          .sort((a,b)=>String(b.deedDate).localeCompare(String(a.deedDate)))[0]?.buyerAlias || 'Unknown';
      }
      const existingAlertIndex = this.alerts.findIndex(a => a.syntheticParcelKey === parcel.syntheticParcelKey);

      if (evaluation.rulesTriggered.length > 0) {
        if (existingAlertIndex >= 0) {
          const current = this.alerts[existingAlertIndex];
          const priorEvidence = new Set(current.rulesTriggered.map(r=>JSON.stringify([r.ruleId,r.evidence])));
          const changed = evaluation.rulesTriggered.filter(r=>!priorEvidence.has(JSON.stringify([r.ruleId,r.evidence])));
          if (current.status?.startsWith('Resolved') && changed.length) {
            current.status = 'New';
            current.reopenedFor = changed.map(r=>r.ruleId);
            this.addAuditLog('CASE_REOPENED','New evidence: '+current.reopenedFor.join(', '),current.id);
          }
          this.alerts[existingAlertIndex] = {
            ...current,
            rulesTriggered: evaluation.rulesTriggered,
            score: evaluation.score,
            severity: evaluation.severity,
            evidenceRefs: evaluation.evidenceRefs,
            updatedAt: new Date().toISOString()
          };
        } else {
          const newAlert = {
            id: `alt-gen-${Date.now().toString().slice(-4)}${Math.random().toString(36).slice(2, 5)}`,
            parcelId: parcel.id,
            syntheticParcelKey: parcel.syntheticParcelKey,
            rulesTriggered: evaluation.rulesTriggered,
            score: evaluation.score,
            severity: evaluation.severity,
            evidenceRefs: evaluation.evidenceRefs,
            status: 'New',
            notes: 'Generated automatically by LandSentry rule evaluation engine.',
            assignedReviewerAlias: this.settings.reviewerAlias,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            scenarioTag: parcel.scenarioTag || 'Dynamically Evaluated Record'
          };
          this.alerts.unshift(newAlert);
        }
      } else {
        if (existingAlertIndex >= 0) {
          const existing = this.alerts[existingAlertIndex];
          if (existing.notes === 'Generated automatically by LandSentry rule evaluation engine.' && existing.status === 'New') {
            this.alerts.splice(existingAlertIndex, 1);
          } else {
            this.alerts[existingAlertIndex] = {
              ...existing,
              rulesTriggered: [],
              score: 0,
              severity: 'LOW',
              updatedAt: new Date().toISOString()
            };
          }
        }
      }
    });

  }

  updateAlertStatus(alertId, newStatus, noteAddition, reviewerAlias) {
    noteAddition = deepClean(noteAddition); reviewerAlias = deepClean(reviewerAlias);
    const alert = this.alerts.find(a => a.id === alertId);
    if (!alert) return null;

    const oldStatus = alert.status;
    alert.status = newStatus;
    delete alert.reopenedFor;
    alert.updatedAt = new Date().toISOString();
    if (reviewerAlias) alert.assignedReviewerAlias = reviewerAlias;
    if (noteAddition && noteAddition.trim()) {
      const ts = new Date().toLocaleTimeString();
      const prefix = `[${ts}] ${reviewerAlias || this.settings.reviewerAlias}: ${noteAddition.trim()}`;
      alert.notes = alert.notes ? `${alert.notes}\n${prefix}` : prefix;
    }

    this.addAuditLog(
      'CASE_STATUS_CHANGED',
      `Alert ${alertId} (${alert.syntheticParcelKey}) transitioned from "${oldStatus}" to "${newStatus}". Reviewer: ${reviewerAlias || this.settings.reviewerAlias}`,
      alertId
    );

    return alert;
  }

  simulateTamperDocument(fingerprintId) {
    const doc = this.fingerprints.find(f => f.id === fingerprintId);
    if (!doc) return null;

    if (!doc.syntheticContent.includes('AREA:99.9-TAMPERED')) {
      doc.syntheticContent = doc.syntheticContent.replace(/AREA:\d+\.\d+/, 'AREA:99.9-TAMPERED');
      doc.observedSha256 = '1465375b879146795ce6cf165b1a1b9fab3b0ae70b3d6f74b138d4ce9d1ba758';
      doc.integrityStatus = 'MISMATCH';
      doc.tamperSimulated = true;
      doc.notes = 'Demonstration tamper simulated: Parcel area altered to 99.9 Decimals in unauthorized copy.';
    }

    this.addAuditLog(
      'DOCUMENT_TAMPER_SIMULATED',
      `Simulated deterministic alteration on ${doc.documentTitle}. SHA-256 mismatch created.`
    );
    this.recalculateAllAlerts();
    return doc;
  }

  resetDocument(fingerprintId) {
    const original = SEED_FINGERPRINTS.find(f => f.id === fingerprintId);
    const doc = this.fingerprints.find(f => f.id === fingerprintId);
    if (!original || !doc) return null;

    doc.syntheticContent = original.syntheticContent;
    doc.referenceSha256 = original.referenceSha256;
    doc.observedSha256 = original.observedSha256;
    doc.integrityStatus = original.integrityStatus;
    doc.notes = original.notes;
    doc.tamperSimulated = false;

    this.addAuditLog('DOCUMENT_RESET', `Restored ${doc.documentTitle} to original fingerprint.`);
    this.recalculateAllAlerts();
    return doc;
  }

  addAuditLog(action, details, caseId = 'GLOBAL') {
    details = deepClean(details);
    const entry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      caseId,
      actorAlias: this.settings.reviewerAlias,
      action,
      timestamp: new Date().toISOString(),
      details
    };
    this.auditLogs.unshift(entry);

  }

  exportSyntheticDataJson() {
    const payload = {
      _syntheticNotice: 'DEMO ONLY — Self-generated synthetic demonstration records for LandTech 2026 Hackathon. Contains no real personal or land data.',
      exportedAt: new Date().toISOString(),
      parcels: this.parcels,
      deeds: this.deeds,
      registrations: this.registrations,
      mutations: this.mutations,
      fingerprints: this.fingerprints,
      transfers: this.transfers,
      alerts: this.alerts,
      auditLogs: this.auditLogs,
      uploadedDocs: this.uploadedDocs,
      settings: this.settings
    };
    return JSON.stringify(payload, null, 2);
  }

  exportSyntheticAlertsCsv() {
    const header = [
      'Alert_ID',
      'Synthetic_Parcel_Key',
      'Severity',
      'Score',
      'Status',
      'Triggered_Rules',
      'Reviewer_Alias',
      'Created_At',
      'Disclaimer'
    ].join(',');

    const cell = v => {
      let t = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;      // stop spreadsheet formulas
      return '"' + t.replace(/"/g, '""') + '"';        // keep CSV quoting intact
    };
    const rows = this.alerts.map(a => [
      cell(a.id),
      cell(a.syntheticParcelKey),
      cell(a.severity),
      a.score,
      cell(a.status),
      cell(a.rulesTriggered.map(r => r.name).join('; ')),
      cell(a.assignedReviewerAlias),
      cell(a.createdAt),
      cell('SYNTHETIC DEMO RECORD ONLY - NON-LEGAL TRIAGE SCORE')
    ].join(','));

    return [header, ...rows].join('\n');
  }
}

export async function computeSha256(text) {
  if (!globalThis.crypto?.subtle) throw new Error('SHA-256 requires HTTPS or localhost.');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
