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
  ['9_LAWFUL_RESALE_land_file','Sequential resale','ধারাবাহিক বিক্রয়']
].map(([id,en,bn],i)=>({id,en,bn,phase:i<5?1:2,url:'/samples/phase'+(i<5?1:2)+'/'+id+'.pdf'}));
