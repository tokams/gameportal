import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {Dictionary} from './dictionary.ts';
import {enqueue,request,runWorker} from './imports.ts';
import {maxBytes} from './sources.ts';
import {join} from 'node:path';
import {adminConfig} from '../../../server/admin.ts';

const {positionals,values:v}=parseArgs({allowPositionals:true,options:{
  bundle:{type:'string'},db:{type:'string'},csv:{type:'string'},manifest:{type:'string'},category:{type:'string'},
  locale:{type:'string'},initial:{type:'string'},source:{type:'string'},stage:{type:'boolean'},'dry-run':{type:'boolean'}
}});
const path=v.db??join(adminConfig(process.env.PORTAL_ORIGIN??'http://127.0.0.1:8080').data,'category-rush.sqlite');
const d=new Dictionary(path,false);
const read=(file:string,max:number)=>{
  if(statSync(file).size>max) throw Error('size');
  return new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(readFileSync(file));
};
try {
  const [op]=positionals;
  if(positionals.length!==1) throw Error('Expected one command');
  if(op==='init') console.log(path);
  else if(op==='import-bundle') {
    if(!v.bundle||!!v.stage===!!v['dry-run']||!d.version) throw Error('Initialize first and choose --bundle <folder> with --stage or --dry-run');
    console.log(JSON.stringify({path,active:d.version,...await runWorker(path,{folder:v.bundle,dry:!!v['dry-run'],actor:'cli'})},null,2));
  } else if(op==='migrate-legacy' && !v['dry-run'] && !v.stage) {
    const active=d.seed();
    console.log({active,path,...JSON.parse(String(d.one("SELECT details FROM audit WHERE action='migrate'").details))});
  } else if(op==='import'||op==='migrate-legacy') {
    if(!!v.stage===!!v['dry-run']) throw Error('Choose --stage or --dry-run');
    const input=request.parse({dry:!!v['dry-run'],categories:v.category?.split(','),locales:v.locale?.split(','),
      file:op==='import'?{csv:read(v.csv!,maxBytes),manifest:JSON.parse(read(v.manifest!,65536))}:undefined});
    const id=enqueue(d,'cli',input);
    console.log({id,...await runWorker(path,id)});
  } else if(op==='validate') {
    const start=performance.now(),index=d.validate();
    console.log('Build (ms)',performance.now()-start,'active',d.version);
    console.table(d.coverage(index,0));
  } else if(op==='export' && v.csv && v.manifest && v.category && (v.locale==='pl'||v.locale==='en')) {
    const out=d.export(v.source??'legacy',v.locale,v.category,v.initial??'');
    writeFileSync(v.csv,out.csv,{flag:'wx'});
    writeFileSync(v.manifest,JSON.stringify(out.manifest,null,2)+'\n',{flag:'wx'});
  } else throw Error('Expected init, migrate-legacy, import, validate or export with paths and membership');
} finally {d.close();}
