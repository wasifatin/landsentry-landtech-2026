/**
 * LandSentry — Deterministic Rules Engine (ES Module)
 */

export function calculateSeverity(score) {
  if (score >= 60) return 'HIGH';
  if (score >= 30) return 'MEDIUM';
  return 'LOW';
}

export function checkDoubleSelling(parcel, deeds, weight = 40) {
  const conflicts = conflictingDeeds(parcel, deeds);
  if (!conflicts.length) return null;
  return {
    ruleId: 'DOUBLE_SELLING', name: 'Possible Double-Selling Conflict', weight,
    description: 'Registered sales to different buyers may overlap. Check title and parcel boundaries.',
    evidence: conflicts.map(d => `Deed ${d.deedNo}: ${d.sellerAlias} to ${d.buyerAlias} on ${d.deedDate}`)
  };
}

export function conflictingDeeds(parcel, deeds) {
  const sales = deeds.filter(d => d.syntheticParcelKey === parcel.syntheticParcelKey &&
    d.saleStatus === 'REGISTERED' && d.buyerAlias)
    .sort((a,b) => String(a.deedDate).localeCompare(String(b.deedDate)));
  const conflicts = new Set();
  const sellers = new Map();
  for (const sale of sales) {
    // A subsequent purchase starts a new ownership period for that buyer.
    sellers.delete(sale.buyerAlias);
    const seller = sale.sellerAlias;
    if (!seller || seller === 'Not stated in NEC search') {
      for (const other of sales) {
        if (other.buyerAlias !== sale.buyerAlias && other.sellerAlias !== sale.buyerAlias) {
          conflicts.add(other);
          conflicts.add(sale);
        }
      }
      continue;
    }
    const group = sellers.get(seller) || [];
    group.push(sale);
    sellers.set(seller, group);
    if (new Set(group.map(d => d.buyerAlias)).size < 2) continue;
    const total = group.reduce((sum,d) => sum + Number(d.conveyedAreaDecimal), 0);
    if (group.every(d => d.conveyedAreaDecimal > 0) && total <= parcel.declaredArea) continue;
    group.forEach(d => conflicts.add(d));
  }
  return [...conflicts];
}

export function fingerprintKey(f) {
  return f.syntheticParcelKey ?? f.syntheticContent?.match(/(?:^|[|])PARCEL:([^|]+)/)?.[1] ?? f.syntheticContent;
}

function mismatches(parcel, fingerprints) {
  return fingerprints.filter(f => fingerprintKey(f) === parcel.syntheticParcelKey &&
    (f.integrityStatus === 'MISMATCH' || f.integrityStatus === 'METADATA_INCONSISTENCY' ||
     (f.referenceSha256 && f.observedSha256 && f.referenceSha256 !== f.observedSha256)));
}

export function checkDocumentIntegrity(parcel, fingerprints, weight = 25) {
  const docs = mismatches(parcel, fingerprints);
  const changes = (parcel.versions || []).filter(v => v.changes?.length);
  if (!docs.length && !changes.length) return null;
  return {
    ruleId: 'DOCUMENT_INTEGRITY', name: 'Document discrepancy', weight,
    description: 'Document values disagree. Uploaded copies are unverified.',
    evidence: [
      ...docs.map(f => `${f.documentTitle || f.id}: ${f.notes || f.integrityStatus} ${f.referenceSha256} / ${f.observedSha256}`),
      ...changes.map(v => `${v.deedNo} (${v.fileName}): ${v.changes.map(c => c.label).join(', ')} changed since first upload`)
    ]
  };
}

export function checkRapidTransfers(parcel, transfers, countThreshold = 3, windowDays = 90, weight = 15) {
  const parcelTransfers = transfers
    .filter(t => t.syntheticParcelKey === parcel.syntheticParcelKey && Number.isFinite(Date.parse(t.eventDate)))
    .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());

  if (parcelTransfers.length < countThreshold) {
    return null;
  }

  for (let i = 0; i <= parcelTransfers.length - countThreshold; i++) {
    const firstDate = new Date(parcelTransfers[i].eventDate).getTime();
    const lastDate = new Date(parcelTransfers[i + countThreshold - 1].eventDate).getTime();
    const diffDays = Math.round((lastDate - firstDate) / (1000 * 60 * 60 * 24));

    if (diffDays <= windowDays) {
      const windowTransfers = parcelTransfers.slice(i, i + countThreshold);
      const evidence = windowTransfers.map(
        (t, idx) => `Leg ${idx + 1}: ${t.eventDate} (${t.sellerAlias} -> ${t.buyerAlias}, Deed: ${t.deedId})`
      );
      evidence.push(`Time Span: ${diffDays} days (Configured Threshold: >= ${countThreshold} transfers in ${windowDays} days)`);

      return {
        ruleId: 'RAPID_TRANSFER', spanDays: diffDays, windowTransfers,
        name: 'Rapid Succession Transfer Pattern',
        weight,
        description: `Parcel underwent ${countThreshold} recorded transfers within ${diffDays} calendar days, meeting prototype rapid-velocity criteria.`,
        evidence
      };
    }
  }

  return null;
}

export function reconciliationRows(parcel, registrations, mutations, weight = 20) {
  const key = parcel.syntheticParcelKey;
  return registrations.filter(r => r.syntheticParcelKey === key).map(reg => {
    const mut = mutations.find(m => m.syntheticParcelKey === key &&
      (m.sourceDeedNo ?? m.deedRef) === reg.deedRef);
    return {reg, mut, issue: reconcile(reg, mut, parcel, weight)};
  });
}

export function checkReconciliation(parcel, registrations, mutations, weight = 20) {
  const rows = reconciliationRows(parcel,registrations,mutations,weight).filter(r=>r.issue);
  if (!rows.length) return null;
  return {...rows[0].issue, refs: rows.map(r=>r.reg.deedRef),
    evidence: rows.flatMap(({reg,issue})=>issue.evidence.map(e=>reg.deedRef+' · '+e))};
}

function reconcile(reg, mut, parcel, weight) {
  if (!reg) return null;

  if (!mut || !mut.isRecordPresent) {
    return {
      ruleId: 'REG_MUTATION_MISMATCH',
      name: 'Mutation Record Absent from Dataset',
      weight,
      description: `Deed ${reg.deedRef} is registered at Sub-Registry, but no corresponding AC Land mutation was found. Verification required.`,
      evidence: [
        `Sub-Registry Deed: ${reg.deedRef} (Registered: ${reg.transferDate})`,
        `AC Land Record: Not found in demo dataset (Pending mutation or separate jurisdiction archive)`
      ]
    };
  }

  const conflicts = [];
  if (mut.deedRef && mut.deedRef !== reg.deedRef) conflicts.push('Mutation references '+mut.deedRef);
  if (reg.buyerAlias !== mut.buyerAlias) {
    conflicts.push(`Buyer Alias Conflict: Registration lists '${reg.buyerAlias}' vs Mutation lists '${mut.buyerAlias}'`);
  }
  if (Math.abs(reg.area - mut.area) > 0.01) {
    conflicts.push(`Area Conflict: Registration recorded ${reg.area} ${reg.areaUnit} vs Mutation recorded ${mut.area} ${mut.areaUnit}`);
  }
  if (mut.mutationStatus === 'OBJECTION_FILED') {
    conflicts.push(`Mutation Dispute: AC Land records show active objection/caveat filed`);
  }

  if (conflicts.length > 0) {
    return {
      ruleId: 'REG_MUTATION_MISMATCH',
      name: 'Registration vs Mutation Field Discrepancy',
      weight,
      description: `Critical fields mismatch between Sub-Registry deed and AC Land mutation record for parcel ${parcel.syntheticParcelKey}.`,
      evidence: conflicts
    };
  }

  return null;
}

export function checkMissingFields(parcel, mutations, weight = 10) {
  const conflicts = [];
  if (parcel.incompleteFields?.length) conflicts.push('Missing: '+parcel.incompleteFields.join(', '));

  if (parcel.surveyGenerations && parcel.surveyGenerations.length >= 2) {
    const cs = parcel.surveyGenerations.find(s => s.surveyType === 'CS');
    const bs = parcel.surveyGenerations.find(s => s.surveyType === 'BS');
    if (cs && bs && Math.abs(cs.recordedAreaDecimal - bs.recordedAreaDecimal) > 0.1) {
      conflicts.push(
        `Cadastral Generation Variance: CS recorded ${cs.recordedAreaDecimal} dec, BS recorded ${bs.recordedAreaDecimal} dec (Delta: ${Math.abs(cs.recordedAreaDecimal - bs.recordedAreaDecimal).toFixed(1)} dec)`
      );
    }
  }

  const mut = mutations.find(m => m.syntheticParcelKey === parcel.syntheticParcelKey && !m.isRecordPresent);
  if (mut && !mut.isRecordPresent) {
    conflicts.push('Missing Cadastral Khatian linkage between Sub-Registry volume and AC Land mutation khatian.');
  }

  if (conflicts.length > 0) {
    return {
      ruleId: 'MISSING_FIELDS',
      name: 'Inconsistent / Missing Field Metrics',
      weight,
      description: `Survey generation variances or unlinked khatian records require reconciliation across land office archives.`,
      evidence: conflicts
    };
  }

  return null;
}

export function checkSellerOwnership(parcel, transfers, weight = 30) {
  const parcelTransfers = transfers
    .filter(t => t.syntheticParcelKey === parcel.syntheticParcelKey)
    .sort((a, b) => {
      const da = new Date(a.eventDate).getTime();
      const db = new Date(b.eventDate).getTime();
      return da - db;
    });

  if (parcelTransfers.length < 2) return null;

  const violations = [];
  for (let i = 1; i < parcelTransfers.length; i++) {
    const prev = parcelTransfers[i - 1];
    const curr = parcelTransfers[i];
    if (typeof curr.sellerAlias !== 'string' || !curr.sellerAlias.trim()) continue;
    if (curr.sellerAlias !== prev.buyerAlias) {
      violations.push({
        deedNo: curr.deedNo || curr.deedId,
        seller: curr.sellerAlias,
        expectedSeller: prev.buyerAlias,
        date: curr.eventDate
      });
    }
  }

  if (violations.length > 0) {
    const evidence = violations.map(v =>
      `Deed ${v.deedNo}: seller ${v.seller}, but the previous buyer was ${v.expectedSeller}.`
    );
    evidence.push('Heirs, powers of attorney and court orders are not modelled, so a flagged sale needs human review.');
    return {
      triggered: true,
      ruleId: 'SELLER_NOT_OWNER',
      name: 'Seller–Owner Chain Break',
      weight,
      description: `${violations.length} transfer(s) where the seller does not match the previous buyer in the chain of title for parcel ${parcel.syntheticParcelKey}.`,
      evidence
    };
  }

  return null;
}

export function evaluateParcelRisk(parcel, deeds, fingerprints, transfers, registrations, mutations, settings) {
  const rulesTriggered = [];
  const evidenceRefs = [];

  // 1. Double Selling
  const doubleSelling = checkDoubleSelling(parcel, deeds, settings.weightDoubleSelling);
  if (doubleSelling) {
    rulesTriggered.push(doubleSelling);
    const relatedDeeds = conflictingDeeds(parcel, deeds);
    relatedDeeds.forEach(d => evidenceRefs.push(d.deedNo));
  }

  // 2. Document Integrity
  const docIntegrity = checkDocumentIntegrity(parcel, fingerprints, settings.weightDocumentIntegrity);
  if (docIntegrity) {
    rulesTriggered.push(docIntegrity);
    mismatches(parcel, fingerprints).forEach(f => evidenceRefs.push(f.id));
    parcel.versions?.filter(v => v.changes?.length).forEach(v => evidenceRefs.push(v.deedNo));
  }

  // 3. Reg vs Mutation
  const regMut = checkReconciliation(parcel, registrations, mutations, settings.weightRegMutationMismatch);
  if (regMut) {
    rulesTriggered.push(regMut);
    evidenceRefs.push(...regMut.refs);
  }

  // 4. Rapid Transfer
  const rapid = checkRapidTransfers(
    parcel,
    transfers,
    settings.rapidTransferCountThreshold,
    settings.rapidTransferWindowDays,
    settings.weightRapidTransfer
  );
  if (rapid) {
    rulesTriggered.push(rapid);
    rapid.windowTransfers.forEach(t => evidenceRefs.push(t.deedId || t.deedNo));
  }

  // 5. Missing / Inconsistent fields
  const missing = checkMissingFields(parcel, mutations, settings.weightMissingFields);
  if (missing) {
    rulesTriggered.push(missing);
  }

  // 6. Seller–Owner Chain Break
  const sellerOwner = checkSellerOwnership(parcel, transfers, settings.weightSellerNotOwner ?? 30);
  if (sellerOwner) {
    rulesTriggered.push(sellerOwner);
    const relatedTransfers = transfers.filter(t => t.syntheticParcelKey === parcel.syntheticParcelKey);
    relatedTransfers.forEach(t => evidenceRefs.push(t.deedId || t.deedNo));
  }

  const rawScore = rulesTriggered.reduce((sum, r) => sum + r.weight, 0);
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, rawScore)) : 0;
  const severity = calculateSeverity(score);

  return {
    rulesTriggered,
    score,
    severity,
    evidenceRefs: Array.from(new Set(evidenceRefs))
  };
}
