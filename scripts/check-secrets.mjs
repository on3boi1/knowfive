import {execFileSync} from 'node:child_process';
import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseEnv} from 'node:util';
const configured=parseEnv(await readFile('.dev.vars','utf8'));
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
if(tracked.some(p=>p.split('/').at(-1).startsWith('.dev.vars')))throw Error('Private configuration tracked');
async function files(dir){const items=await readdir(dir,{withFileTypes:true});const result=[];for(const item of items){const p=join(dir,item.name);if(item.isDirectory())result.push(...await files(p));else result.push(p)}return result}
const secrets=Object.entries(configured).filter(([name,v])=>v&&/KEY|SECRET|SIGNER|TOKEN|PRIVY_APP_ID/.test(name)).map(([,v])=>Buffer.from(v));
for(const p of [...tracked,...await files('dist')]){
 const data=await readFile(p);
 if(secrets.some(key=>data.includes(key)))throw Error('Private configuration value detected in '+p);
}
console.log('Git exclusion and exact-value scan passed for tracked files and dist.');
