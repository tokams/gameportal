import {cover} from '../public/covers.js';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {join} from 'node:path';
import {z} from 'zod';
import type {Game,Studio} from './module.ts';
import {credentials} from './admin/account.ts';

const token=()=>randomBytes(32).toString('hex');
const environment=(origin:string)=>origin==='https://gameportal.hereme.no'?'production':
  origin==='https://dev-gameportal.hereme.no'?'dev':'local';
export function adminConfig(origin:string) {
  return {data:join(process.env.GAMEPORTAL_DATA??'.gameportal',environment(origin)),account:process.env.GAMEPORTAL_ADMIN_FILE};
}
const strings=(path:URL)=>JSON.parse(readFileSync(path,'utf8')) as Record<string,string>;
const escape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
async function body(req:IncomingMessage,limit:number) {
  const parts:Buffer[]=[];
  let size=0;
  for await(const part of req.iterator({destroyOnReturn:false})) {
    size+=part.length;
    if(size>limit) {req.resume();throw Error('size');}
    parts.push(part);
  }
  return new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(parts));
}

export function admin(origin:string,registered:Game[],options?:{data:string;account?:string}) {
  const operator=credentials(options?.account);
  const studios=new Map<string,Studio>();
  const games=registered.map(g=>{
    if(!g.openStudio || !options) return g;
    const store=join(options.data,g.id+'.sqlite');
    const {game,studio}=g.openStudio(store);
    studios.set(g.id,studio);
    return game;
  });
  const sessions=new Map<string,{csrf:string;expires:number}>();
  let attempts:number[]=[],checking=false;
  const cookie='__Host-gameportal-admin';
  const attributes='; Path=/; HttpOnly; Secure; SameSite=Strict';
  const style=readFileSync(new URL('./admin/style.css',import.meta.url));
  async function handle(req:IncomingMessage,res:ServerResponse) {
    res.setHeader('Referrer-Policy','same-origin');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const url=new URL(req.url!,origin);
    const path=url.pathname;
    const get=req.method==='GET';
    const post=req.method==='POST';
    if(!get && !post) return res.writeHead(405).end();
    if(get && path==='/admin/style.css') return res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'}).end(style);
    if(!operator) return res.writeHead(503).end();
    if(post && req.headers.origin!==origin) return res.writeHead(403).end();
    const lang=url.searchParams.get('lang')==='pl'?'pl':'en';
    const t=strings(new URL('./admin/'+lang+'.json',import.meta.url));
    const home='/admin?lang='+lang;
    const switcher=new URL(url);
    switcher.searchParams.set('lang',lang==='pl'?'en':'pl');
    const now=Date.now();
    for(const [key,s] of sessions) if(s.expires<=now) sessions.delete(key);
    const key=req.headers.cookie?.split(/;\s*/).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1)??'';
    const session=sessions.get(key);
    const [,prefix,id,route,extra]=path.split('/');
    const studio=studios.get(id);
    if(prefix!=='admin'||extra!==undefined||(id&&!studio&&!['login','logout'].includes(id))) return res.writeHead(404).end();
    const page=(content:string,status=200)=>res.writeHead(status,{'Content-Type':'text/html; charset=utf-8'}).end(
      `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="icon" href="/icon.png"><title>Gameportal · ${t.studio}</title><link rel="stylesheet" href="/admin/style.css">
      <header><a href="${home}"><img src="/icon.png" alt="">Gameportal</a><strong>${t[environment(origin)]}</strong>
      <a href="${escape(switcher.pathname+switcher.search)}">${lang==='pl'?'EN':'PL'}</a>
      ${session?`<a href="${home}">${t.all}</a><form method="post" action="/admin/logout?lang=${lang}">
      <input type="hidden" name="csrf" value="${session.csrf}"><button>${t.logout}</button></form>`:''}</header>
      <main>${content}</main></html>`);
    const login=(error='',status=200)=>page(`<form class="panel login" method="post"><h1>${t.login}</h1>
      <label>${t.user}<input name="user" required autocomplete="username"></label>
      <label>${t.password}<input type="password" name="password" required maxlength="256" autocomplete="current-password"></label>
      <button class="primary">${t.enter}</button><output>${error}</output></form>`,status);
    if(path==='/admin/logout' && post) {
      if(!session || new URLSearchParams(await body(req,1024)).get('csrf')!==session.csrf) return res.writeHead(403).end();
      sessions.delete(key);
      return res.writeHead(303,{Location:home,'Set-Cookie':cookie+'=; Max-Age=0'+attributes}).end();
    }
    if(!session) {
      if(route) return res.writeHead(401).end();
      if(get) return login();
      if(req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded') return res.writeHead(415).end();
      attempts=attempts.filter(at=>now-at<60000);
      if(checking||attempts.length>=6) return login(t.throttle,429);
      attempts.push(now);
      checking=true;
      try {
        const form=new URLSearchParams(await body(req,4096));
        if(!await operator.check(form.get('user')??'',form.get('password')??'')) return login(t.failed,401);
      } finally {checking=false;}
      const next=token();
      sessions.set(next,{csrf:token(),expires:now+3600000});
      return res.writeHead(303,{Location:path+url.search,'Set-Cookie':cookie+'='+next+'; Max-Age=3600'+attributes}).end();
    }
    if(studio && route==='action' && post) {
      if(req.headers['x-csrf-token']!==session.csrf || req.headers['content-type']?.split(';')[0]!=='application/json') return res.writeHead(403).end();
      res.setHeader('Content-Type','application/json');
      const input=JSON.parse(await body(req,9*1024*1024));
      if(!sessions.has(key)||session.expires<=Date.now()) return res.writeHead(401).end();
      return res.end(JSON.stringify(await studio.execute(operator.name,input)??{}));
    }
    if(!get) return res.writeHead(405).end();
    if(studio && route==='client.js') return res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'})
      .end(readFileSync(new URL('client.js',studio.client)));
    if(route) return res.writeHead(404).end();
    const labels=(g:Game)=>strings(new URL('./locales/'+g.namespace+'.'+lang+'.json',import.meta.url));
    if(studio) {
      const game=games.find(g=>g.id===id)!;
      const copy={...labels(game),...strings(new URL(lang+'.json',studio.client))};
      return page(`<meta name="csrf" content="${session.csrf}"><h1>${escape(copy.title)}</h1>
        <div id="studio" data-copy="${escape(JSON.stringify(copy))}"></div><script type="module" src="/admin/${id}/client.js"></script>`);
    }
    return page(`<h1>${t.all}</h1><section class="cards">${games.map(g=>`<article class="panel">
      ${cover(g.namespace)}<h2>${escape(labels(g).title)}</h2>
      ${studios.has(g.id)?`<a class="primary" href="/admin/${g.id}?lang=${lang}">${t.open} →</a>`:`<button disabled>${t.later}</button>`}</article>`).join('')}</section>`);
  }
  return {games,close(){for(const s of studios.values()) s.close();},
    route(req:IncomingMessage,res:ServerResponse) {
      handle(req,res).catch(error=>{
        const code=error instanceof z.ZodError||error instanceof SyntaxError?'invalid':error.message;
        const known=/^(invalid|incomplete|label|source|alias|initial|stale|busy|versions|size|empty|missing|terms|protected|Invalid label|No playable prompts for (en|pl))$/.test(code);
        if(!known) console.error('Admin request failed',error.name,error.code);
        res.writeHead(known?400:500,{'Content-Type':'application/json'}).end(JSON.stringify({error:known?code:'server'}));
      });
    }};
}
