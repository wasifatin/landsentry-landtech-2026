// Synthetic text-layer PDF fixtures. Each scenario exercises the actual PDF reader.
export function samplePdf(score, additionalLines = []) {
  const lines = [
    'Sub-Registry Registered Deed','Parcel Key: P1','Deed No. DEED-1',
    'Registration Date 2025-01-01','Seller A','Buyer B','District / Mouza Dhaka / Lake','Plot / Khatian 1 / K1',
    'Land Area Scanned Copy 10','Deed Status REGISTERED',
    'Scanned copy SHA-256: '+ 'a'.repeat(64),
    'Registry archive reference SHA-256: '+(score>=55?'b':'a').repeat(64)
  ];
  if (score === 10 || score === 0) lines.push('AC Land Mutation','Deed Reference DEED-1',
    'Buyer on Mutation Record B','Area Mutated 10','Mutation Status APPROVED');
  if (score === 10) lines.push('Porcha','CS (c. 1910) 11','BS (c. 2000) 10');
  if (score === 100) lines.push('Form 52 Search','DEED-2 C 2025-01-02 REGISTERED',
    'Chain of Title','2025-01-01 A B DEED-1','2025-01-02 A C DEED-2');
  lines.push(...additionalLines);
  const stream = 'BT /F1 11 Tf 30 750 Td 16 TL\n' + lines.map(line =>
    '('+line+') Tj T*').join('\n') + '\nET';
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'];
  let pdf = '%PDF-1.4\n';
  let table = 'xref\n0 6\n0000000000 65535 f \n';
  objects.forEach((obj,i)=>{
    table += String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf += (i+1)+' 0 obj\n'+obj+'\nendobj\n';
  });
  return Buffer.from(pdf+table+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n');
}
