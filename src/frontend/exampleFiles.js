export const files = [
  ['1_HIGH_RISK_land_file','Multiple conflicts','একাধিক অমিল'],
  ['2_JUST_MEDIUM_RISK_land_file','Area mismatch','জমির পরিমাণে অমিল'],
  ['3_MEDIUM_RISK_land_file','Document mismatch','নথিতে অমিল'],
  ['4_LOW_RISK_land_file','Survey variance','জরিপে অমিল'],
  ['Clean_Risk_Free_Land_File','Clean record','অমিল নেই'],
  ['6_SELLER_NOT_OWNER_land_file','Seller mismatch','বিক্রেতার তথ্যে অমিল'],
  ['7A_REFERENCE_COPY_land_file','Original copy','প্রথম কপি'],
  ['7B_ALTERED_COPY_land_file','Revised copy','পরিবর্তিত কপি'],
  ['8_FORKED_CHAIN_land_file','Competing sales','এক জমি, দুই ক্রেতা'],
  ['9_LAWFUL_RESALE_land_file','Sequential resale','ধারাবাহিক বিক্রয়'],
  ['10_PARTIAL_SALES_land_file','Two partial sales','দুই অংশে বিক্রয়'],
  ['11_EXCESS_SALE_land_file','Excess area sold','অতিরিক্ত জমি বিক্রয়'],
  ['12_SAME_DAY_land_file','Same-day transfers','এক দিনে দুই হস্তান্তর'],
  ['13_INHERITANCE_land_file','Inheritance review','ওয়ারিশ যাচাই'],
  ['14_POWER_OF_ATTORNEY_land_file','Power of attorney','আমমোক্তারনামা'],
  ['15_BANGLA_SCAN_land_file','Bangla scan · OCR','বাংলা স্ক্যান · ওসিআর'],
  ['16_DUPLICATE_COPY_land_file','Duplicate of 9','৯ নম্বরের অনুলিপি']
].map(([id,en,bn],i)=>({id,en,bn,phase:i<5?1:2,url:'/samples/phase'+(i<5?1:2)+'/'+id+'.pdf'}));
