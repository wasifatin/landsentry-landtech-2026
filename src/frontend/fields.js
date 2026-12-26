import {getLanguage} from '../i18n/translations.js';
const labels={
  'Parcel Key':'জমির আইডি','Deed No.':'দলিল নম্বর','Date':'তারিখ','Registration date':'নিবন্ধনের তারিখ',
  'Registration Date':'নিবন্ধনের তারিখ','Seller':'বিক্রেতা','Buyer':'ক্রেতা','Mouza':'মৌজা','Khatian':'খতিয়ান',
  'Plot (Dag) No.':'দাগ নম্বর','Plot / Dag No.':'দাগ নম্বর','Plot / Khatian':'দাগ ও খতিয়ান','Land area':'জমির পরিমাণ',
  'Area (scanned copy)':'স্ক্যানে জমির পরিমাণ','Registry volume area':'রেজিস্টারে জমির পরিমাণ',
  'Mutation':'নামজারি','Survey rows':'জরিপের তথ্য','Other deeds (NEC)':'অন্যান্য দলিল','Chain of title':'মালিকানার ইতিহাস',
  'Printed hashes (unverified)':'মুদ্রিত হ্যাশ (অযাচাইকৃত)','Deed status':'দলিলের অবস্থা','Boundaries':'সীমানা',
  'Consideration (BDT)':'দলিলের মূল্য (টাকা)','Land Area (scanned)':'স্ক্যানে জমির পরিমাণ','Registry Volume Area':'রেজিস্টারে জমির পরিমাণ',
  'Scanned copy reviewed after OCR. Authenticity unverified.':'ওসিআর থেকে পাওয়া তথ্যের সত্যতা যাচাই হয়নি।',
  'No survey (CS/SA/RS/BS) rows found.':'জরিপের তথ্য পাওয়া যায়নি।',
  'No AC Land mutation record found in this file — treated as RECORD_MISSING.':'নামজারির তথ্য পাওয়া যায়নি।',
  'Scanned/registry SHA-256 values not found — integrity comparison skipped.':'হ্যাশ না থাকায় তুলনা করা যায়নি।'
};
export const fieldLabel=value=>getLanguage()==='bn'?(labels[value]||value):value;
export function validationMessage(message){
  if(getLanguage()!=='bn')return message;
  if(/exceeds/.test(message))return 'ফাইলের আকার ১৫ এমবির বেশি।';
  if(/file name/.test(message))return 'ফাইলের নাম পরিবর্তন করে আবার দিন।';
  if(/small|empty/.test(message))return 'ফাইলটি খালি বা অসম্পূর্ণ।';
  if(/extension/.test(message))return 'পিডিএফ বা ওয়ার্ড ফাইল নির্বাচন করুন।';
  return 'নির্বাচিত ফাইলটি যাচাই করা যায়নি। ফাইলের ধরন ও বিষয়বস্তু পরীক্ষা করুন।';
}
