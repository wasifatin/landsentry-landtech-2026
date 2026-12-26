import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { mkdirSync,writeFileSync,copyFileSync } from 'node:fs';
import {createHash} from 'node:crypto';
import {parseLandFilePdf} from '../src/repository/pdfIngest.js';
import {LandRepository} from '../src/repository/storage.js';

const root = 'demo-examples/';
mkdirSync(root,{recursive:true});
const digest = s=>createHash('sha256').update(s).digest('hex');
const ink=rgb(.09,.19,.16), muted=rgb(.32,.39,.36), shade=rgb(.955,.948,.91);
const repo=new LandRepository();
for (const [id,scenario,points,reason] of [
 ['6','SELLER_NOT_OWNER',30,'The seller is not the last recorded buyer. Check the authority to sell.'],
 ['7A','REFERENCE_COPY',0,'Import this file before 7B. This first copy is a comparison baseline only.'],
 ['7B','ALTERED_COPY',25,'Compare the amount, east boundary and printed hashes against file 7A.'],
 ['8','FORKED_CHAIN',85,'The same seller transfers the full plot twice. Three sales occur in 20 days.'],
 ['10','PARTIAL_SALES',0,'Each buyer receives five decimals. Together they account for the ten-decimal parcel.'],
 ['11','EXCESS_SALE',70,'The first buyer received six decimals. The next five exceed the remaining four.'],
 ['12','SAME_DAY',0,'Both transfers share a date. Obtain registration sequence numbers before assigning title.'],
 ['13','INHERITANCE',0,'Review the succession documents and each heir interest before drawing conclusions.'],
 ['14','POWER_OF_ATTORNEY',0,'Check the representative authority and the scope of the instrument.'],
 ['9','LAWFUL_RESALE',0,'Each seller is the previous buyer. Two sequential sales do not conflict.']
]) {
 const extra=Number(id)>=10;
 if(process.argv.includes('--new')&&!extra) continue;
 const split=['10','11'].includes(id);
 const amount=split?'5.00 decimal':'10.00 decimal';
 const n=200+(extra?Number(id):Number(id[0])), key='PARCEL-SYN-DH-'+n, no='DEED-SYN-2026-'+n;
 const changed=id==='7B', seller='SELLER-SYN-'+n, buyer='BUYER-SYN-'+n;
 const hash=digest(no+'|2450000|Lane 4');
 const doc=await PDFDocument.create();
 doc.setTitle('LandSentry | '+scenario.replaceAll('_',' '));
 doc.setAuthor('Code Inferno X');
 const regular=await doc.embedFont(StandardFonts.Helvetica), bold=await doc.embedFont(StandardFonts.HelveticaBold);
 let page,y;
 function text(t,x,top,size=10,font=regular,color=ink){
   page.drawText(String(t),{x,y:842-top,size,font,color});
 }
 function section(title){
   page=doc.addPage([595,842]);
   text('LANDSENTRY    /    PHASE 2                                     FICTIONAL EXAMPLE    /    NOT A LEGAL RECORD',52,46,8,bold,muted);
   text(title,52,93,17,bold);
   text('Parcel Key: '+key+'  |  Sub-Registry Office: Dhaka Sadar',52,117,10,regular,muted);
   text('CODE INFERNO X     /     LANDTECH 2026',52,795,8,bold,muted);
   text('FILE '+id+'     /     '+doc.getPageCount()+' OF 6',446,795,8,bold,muted);
   y=135;
 }
 function row(k,v){
   page.drawRectangle({x:52,y:842-y-26,width:180,height:26,color:shade});
   page.drawRectangle({x:52,y:842-y-26,width:491,height:26,borderColor:rgb(.72,.75,.73),borderWidth:.6});
   text(k,60,y+17,10,bold);text(v,241,y+17);y+=26;
 }
 function line(t,size=10){y+=24;text(t,54,y,size);}
 section('Sub-Registry Registered Deed (Saf-Kabala)');
 row('Deed Type','Saf-Kabala (Sale Deed)');row('Deed No.',no);
 row('Registration Date','2026-04-11');row('Seller (Alias)',seller);row('Buyer (Alias)',buyer);
 row('District / Mouza','Dhaka / Mouza-SYN-Mirpur');
 row('Plot (Dag) No. / Khatian',(n+500)+' / K-SYN-'+n);
 if(split) row('Parcel total','10 decimal');
 if(id==='13'||id==='14') row('Authority basis',id==='13'?'Inheritance':'Power of attorney');
 row('Land Area per this Scanned Copy',amount);row('Deed Status','REGISTERED');
 row('Registry Volume Reference Area',amount);
 row('Consideration Amount (BDT)',changed?'3,850,000':'2,450,000');
 row('Boundary (East)',changed?'Plot 999':'Lane 4');row('Boundary (West)','Canal');
 row('Boundary (North)','Plot '+(n+501));row('Boundary (South)','Public road');
 line('Scanned copy SHA-256: '+(changed?digest(no+'|3850000|Plot 999'):hash),8);
 line('Registry archive reference SHA-256: '+hash,8);
 line('Values above are simulated for comparison. No registry has verified this document.',9);
 section('Record-of-Rights / Porcha');
 for(const [type,year] of [['CS',1920],['SA',1962],['RS',1988],['BS',2015]]) row(type+' (c. '+year+')','10.00    Recorded area in decimals');
 line('Survey generations are consistent.');
 section('AC Land Mutation Order Sheet');
 row('Mutation Case No.','MUT-SYN-'+n+'/2026');row('Deed Reference',no);
 row('Buyer on Mutation Record',buyer);row('Area Mutated',amount);
 row('Mutation Status','MUTATION_APPROVED');row('DCR (Reference)','DCR-SYN-'+n);
 section('Non-Encumbrance Certificate / Form 52 Search');
 const other='DEED-SYN-2026-'+n+'B';
 if(split) line(other+'    FIRST-BUYER    2026-01-01    REGISTERED');
 else if(id==='8') {
  line('Additional registered deed    /    buyer    /    date    /    status');
  line(other+'    SECOND-BUYER    2026-04-21    REGISTERED');
 } else line('Search result: no competing registered deed found for this parcel.');
 section('Chain of Title / Baya Dalil');
 line('Date                      Seller                         Buyer                         Deed');
 if(split) line('2026-01-01    '+seller+'    FIRST-BUYER    '+other+'    area='+(id==='10'?5:6));
 if(id==='12') line('2026-04-11    ORIGINAL-HOLDER    '+seller+'    DEED-PRIOR-'+n);
 if(id==='13'||id==='14') line('2024-01-11    ORIGINAL-HOLDER    PRINCIPAL    DEED-PRIOR-'+n);
 if(['6','8','9'].includes(id)) line((id==='8'?'2026-04-01':'2023-03-08')+'    ORIGINAL-HOLDER    '+(id==='6'?'OTHER-OWNER':seller)+'    DEED-PRIOR-'+n);
 line('2026-04-11    '+seller+'    '+buyer+'    '+no);
 if(id==='8') line('2026-04-21    '+seller+'    SECOND-BUYER    '+other);
 section('Test Sheet / Expected Triage Outcome');
 row('File Category',scenario);row('Expected Score',points);row('Expected Severity',points>=60?'HIGH':points>=30?'MEDIUM':'LOW');
 line(reason);
 line('Scores use the default rules. Test sheet values are excluded from scoring.',9);
 const name=id+'_'+scenario+'_land_file.pdf';
 const bytes=await doc.save({useObjectStreams:false});
 writeFileSync(root+name,bytes);
 const parsed=await parseLandFilePdf({arrayBuffer:async()=>bytes.buffer});
 if(!parsed.ok) throw Error(JSON.stringify(parsed).slice(0,700));
 const p=repo.importParsedLandFile(parsed,{name,sha256:digest(bytes)});
 const score=repo.alerts.find(a=>a.syntheticParcelKey===key)?.score||0;
 console.log(name,score,p.tamperDiff?.changes.map(c=>c.label));
 if(score!==points) throw Error(JSON.stringify(parsed).slice(0,800));
}

// An exact second copy tests byte-level duplicate detection.
copyFileSync(root+'9_LAWFUL_RESALE_land_file.pdf',root+'16_DUPLICATE_COPY_land_file.pdf');
