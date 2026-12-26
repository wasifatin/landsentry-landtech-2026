const labels = {
  'নিবন্ধিত দলিল':'Sub-Registry Registered Deed','পার্সেল কী':'Parcel Key:', 'পার্সেল আইডি':'Parcel Key:',
  'দলিল নম্বর':'Deed No.', 'দলিল নং':'Deed No.', 'নিবন্ধনের তারিখ':'Registration Date',
  'বিক্রেতার নাম':'Seller','বিক্রেতা':'Seller','ক্রেতার নাম':'Buyer','ক্রেতা':'Buyer',
  'জেলা / মৌজা':'District / Mouza','দাগ নম্বর':'Plot / Khatian','দাগ নং':'Plot / Khatian',
  'জমির পরিমাণ':'Land Area Scanned Copy','দলিলের অবস্থা':'Deed Status',
  'নামজারি আদেশ':'AC Land Mutation','দলিলের সূত্র':'Deed Reference','নামজারিতে ক্রেতা':'Buyer on Mutation Record',
  'নামজারির পরিমাণ':'Area Mutated','নামজারির অবস্থা':'Mutation Status',
  'খতিয়ান নম্বর':'Khatian','খতিয়ান নং':'Khatian','জেলা':'District','মৌজা':'Mouza','মোজা':'Mouza'
};
export function normalizeLabel(input) {
  const line = input.normalize().trim().replace(/[০-৯]/g,n=>String(n.charCodeAt(0)-0x9e6));
  for (const [key,label] of Object.entries(labels)) {
    const re = new RegExp('^'+key.normalize()+'(?:\\s*[:ঃ]\\s*|\\s+|$)');
    if (!re.test(line)) continue;
    const text = line.replace(re,label+' ').trim().replace(/^Deed Status নিবন্ধিত$/,'Deed Status REGISTERED')
      .replace(/^Mutation Status অনুমোদিত$/,'Mutation Status APPROVED');
    return label==='Registration Date' ? text.replace(/(\d{2})[-/](\d{2})[-/](\d{4})/,'$3-$2-$1') : text;
  }
  return line;
}
