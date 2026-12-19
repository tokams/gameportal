import {createServer} from 'node:http';
import {readdirSync,readFileSync} from 'node:fs';
import {extname} from 'node:path';

export function editor() {
  const root=new URL('./',import.meta.url);
  const definitions=readdirSync(root).filter(name=>name.endsWith('.json')).sort();
  const files=new Map(['editor.html','editor.css','editor.js','generate.js',...definitions]
    .map(name=>['/worlds/'+name,new URL(name,root)]));
  for(const file of ['materials.js','world.js']) {
    const path='/public/fjord-run/'+file;
    files.set(path,new URL('..'+path,root));
  }
  const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'};
  return createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'");
    if(req.method!=='GET')return res.writeHead(405).end();
    if(req.url==='/favicon.ico')return res.writeHead(204).end();
    if(req.url==='/')return res.writeHead(302,{Location:'/worlds/editor.html'}).end();
    if(req.url==='/definitions')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(definitions));
    const file=files.get(req.url);
    if(!file)return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':mime[extname(req.url)]+'; charset=utf-8'}).end(readFileSync(file));
  });
}

if(import.meta.main)
  editor().listen(8091,'127.0.0.1',()=>console.log('World editor http://127.0.0.1:8091/'));
