import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function validatePublicConfig(config){
  const allowed=new Set(['supabaseUrl','supabaseAnonKey','authEmailTeamOnly']);
  if(Object.keys(config).some(key=>!allowed.has(key)))throw new Error('Unexpected public configuration field.');
  const url=new URL(config.supabaseUrl);
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw new Error('Invalid public database URL.');
  const key=config.supabaseAnonKey;
  if(typeof key!=='string')throw new Error('Missing public database key.');
  if(!key.startsWith('sb_publishable_')){
    let role;try{role=JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role;}catch{}
    if(role!=='anon')throw new Error('The browser must use a publishable key, never a privileged key.');
  }
  if(config.authEmailTeamOnly!==undefined&&typeof config.authEmailTeamOnly!=='boolean')throw new Error('Invalid public authentication setting.');
}

export async function checkDeployment(root){
  let files=0;
  async function inspect(directory){
    for(const entry of await fs.readdir(directory,{withFileTypes:true})){
      const full=path.join(directory,entry.name);
      const relative=path.relative(root,full);
      if(entry.isSymbolicLink()||entry.name.startsWith('.')||/\.(?:map|sql|log|pem|key|zip)$/i.test(entry.name)||/^(?:AGENTS|SKILL)\.md$/i.test(entry.name))throw new Error('Private or debug file in deployment: '+relative);
      if(entry.isDirectory()){await inspect(full);continue;}
      files++;
      if(!/\.(?:js|json|html|css|txt)$/i.test(entry.name))continue;
      const text=await fs.readFile(full,'utf8');
      if(/sb_secret_[A-Za-z0-9_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:ghp_|github_pat_)[A-Za-z0-9_]{30,}/.test(text))throw new Error('Possible secret in deployment: '+relative);
      for(const match of text.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)){
        let role;try{role=JSON.parse(Buffer.from(match[0].split('.')[1],'base64url')).role;}catch{}
        if(role==='service_role')throw new Error('Privileged token in deployment: '+relative);
      }
    }
  }
  await inspect(root);
  validatePublicConfig(JSON.parse(await fs.readFile(path.join(root,'public-config.json'),'utf8')));
  return files;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=fileURLToPath(new URL('../dist/',import.meta.url));
  console.log('Deployment exposure checks passed for '+await checkDeployment(root)+' files.');
}
