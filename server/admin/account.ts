import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {z} from 'zod';

const account=z.strictObject({name:z.string().regex(/^[\w.-]{1,64}$/),salt:z.string().regex(/^[a-f0-9]{32}$/),
  hash:z.string().regex(/^[a-f0-9]{128}$/)});
export function derive(password:string,salt:string) {
  return new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:32768,r:8,p:3,maxmem:48*1024*1024},
    (error,key)=>error?reject(error):resolve(key)));
}
export function credentials(file?:string) {
  if(!file) return;
  const {name,salt,hash}=account.parse(JSON.parse(readFileSync(file,'utf8')));
  return {name,async check(user:string,password:string) {
    return timingSafeEqual(await derive(password,salt),Buffer.from(hash,'hex')) && user===name;
  }};
}
if(import.meta.main) {
  const [name,path]=process.argv.slice(2);
  if(!path || process.stdin.isTTY) throw Error('Supply operator, output path and a password via stdin');
  const password=readFileSync(0,'utf8').replace(/\r?\n$/,'');
  if(password.length<14||password.length>256||/[\r\n]/.test(password)) throw Error('Use 14–256 characters on one line');
  const salt=randomBytes(16).toString('hex'),hash=(await derive(password,salt)).toString('hex');
  writeFileSync(path,JSON.stringify(account.parse({name,salt,hash})),{mode:0o600,flag:'wx'});
}
