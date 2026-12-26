import {accounts} from '../../accounts.js';
import {loadExamples} from './scenarios.js';

// Published sample identities only. The static edition has no access to the SQLite API.
export const examples = {
  'Sub-Registrar':['registry26','Plot-2681'],
  'AC Land Officer':['mutation26','Survey-4726'],
  'Land Auditor':['review26','Case-8531']
};

export async function signIn(role,name,password) {
  const identity=examples[role];
  if(!identity || identity[0]!==name || identity[1]!==password) return {success:false,message:'Check the role, username and password.'};
  const user={...accounts[role],role,username:name};
  try {
    const state=await loadExamples(user);
    return {success:true,state,user};
  }catch {return {success:false,message:'Could not open example files. Please retry.'};}
}

export function setupLogin() {
  const role=document.getElementById('loginRole');
  const fill=()=>{
    const account=examples[role.value];
    if(!account)return;
    document.getElementById('loginUsername').value=account[0];
    document.getElementById('loginPassword').value=account[1];
  };
  role.addEventListener('change',fill);

  fill();
}
