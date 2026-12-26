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
    .sort(transferOrder);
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
    .sort(transferOrder);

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

const dateOf = t => String(t.timestamp || t.eventDate || t.deedDate || '');
const numberOf = t => t.deedNo || t.deedId || '';
export function transferOrder(a,b) {
  return dateOf(a).slice(0,10).localeCompare(dateOf(b).slice(0,10)) ||
    (Number(a.sequence)||0)-(Number(b.sequence)||0) ||
    dateOf(a).localeCompare(dateOf(b)) ||
    String(numberOf(a)).localeCompare(String(numberOf(b))) ||
    String(a.sellerAlias).localeCompare(String(b.sellerAlias)) ||
    String(a.buyerAlias).localeCompare(String(b.buyerAlias));
}

// Balances cover recorded interests only. Stop inferring title at an uncertain link.
export function assessTitle(parcel, transfers, weight=30) {
  const events=transfers.filter(t=>t.syntheticParcelKey===parcel.syntheticParcelKey).sort(transferOrder);
  const days=new Map();
  for(const t of events) {
    const day=dateOf(t).slice(0,10);
    if(!days.has(day)) days.set(day,[]);
    days.get(day).push(t);
  }
  const balances=new Map(), issues=[], review=[];
  const size=Number(parcel.declaredArea);
  const precision=n=>Math.round(n*1e6)/1e6;
  let uncertain=false;
  for(const [day,rows] of days) {
    if(rows.length>1) {
      const sequenced=rows.every(t=>Number.isSafeInteger(t.sequence)&&t.sequence>0) &&
        new Set(rows.map(t=>t.sequence)).size===rows.length;
      const timed=rows.every(t=>dateOf(t).includes('T')&&Number.isFinite(Date.parse(dateOf(t)))) &&
        new Set(rows.map(t=>Date.parse(dateOf(t)))).size===rows.length;
      if(sequenced) rows.sort((a,b)=>a.sequence-b.sequence);
      else if(timed) rows.sort((a,b)=>Date.parse(dateOf(a))-Date.parse(dateOf(b)));
      else {
        review.push('Confirm registration order · '+day+' · '+rows.map(numberOf).join(', '));
        uncertain=true;
      }
    }
    for(const t of rows) {
      const seller=t.sellerAlias, buyer=t.buyerAlias;
      if(t.authority) {
        review.push(t.authority+' · '+numberOf(t));
        uncertain=true;
      }
      if(uncertain) continue;
      if(typeof seller!=='string'||!seller.trim()||!buyer) {
        review.push('Confirm parties · '+numberOf(t)); uncertain=true; continue;
      }
      if(!balances.size) balances.set(seller,size);
      const available=balances.get(seller)||0;
      const area=Number(t.area??t.conveyedAreaDecimal??size);
      if(!(area>0)||!Number.isFinite(area)) {
        review.push('Confirm area · '+numberOf(t)); uncertain=true; continue;
      }
      if(precision(area-available)>0) {
        issues.push([numberOf(t),seller,'Available '+available,'Sold '+area].join(' · '));
        continue;
      }
      balances.set(seller,precision(available-area));
      balances.set(buyer,precision((balances.get(buyer)||0)+area));
    }
  }
  const rules=[];
  if(issues.length) rules.push({triggered:true,ruleId:'SELLER_NOT_OWNER',name:'Seller balance exceeded',
    description:'The seller conveyed more than their recorded balance in decimals. Verify the title history.',weight,evidence:issues});
  if(review.length) rules.push({ruleId:'TITLE_REVIEW',name:'Manual verification required',
    description:'Check the registration sequence or authority documents before inferring ownership.',weight:0,evidence:review});
  return {rules,balances:rules.length?[]:[...balances].filter(([,area])=>area>0)};
}

export function checkSellerOwnership(parcel,transfers,weight=30) {
  return assessTitle(parcel,transfers,weight).rules.find(r=>r.ruleId==='SELLER_NOT_OWNER')||null;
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
  const title = assessTitle(parcel, transfers, settings.weightSellerNotOwner ?? 30);
  if (title.rules.length) {
    rulesTriggered.push(...title.rules);
    const relatedTransfers = transfers.filter(t => t.syntheticParcelKey === parcel.syntheticParcelKey);
    relatedTransfers.forEach(t => evidenceRefs.push(t.deedId || t.deedNo));
  }

  const rawScore = rulesTriggered.reduce((sum, r) => sum + r.weight, 0);
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, rawScore)) : 0;
  const severity = calculateSeverity(score);

  return {
    rulesTriggered, balances:title.balances,
    score,
    severity,
    evidenceRefs: Array.from(new Set(evidenceRefs))
  };
}
