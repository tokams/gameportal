import {createReadStream, readdirSync, statSync} from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import {pipeline} from 'node:stream';

// Only serve files inventoried at startup. Keep the recordings out of the in-memory asset cache.
const root=new URL('../public/music/',import.meta.url);
const tracks=new Map(readdirSync(root,{withFileTypes:true})
  .filter(entry=>entry.isFile() && entry.name.endsWith('.m4a'))
  .map(({name})=>{
    const path='/music/'+encodeURIComponent(name);
    const file=new URL(encodeURIComponent(name),root);
    return [path,{file,size:statSync(file).size}] as const;
  }));

function byteRange(header:string,size:number) {
  const match=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!match || (!match[1] && !match[2])) return;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1] && match[2]?Math.min(Number(match[2]),size-1):size-1;
  if(start<=end) return {start,end};
}

export function serveMusic(path:string,req:IncomingMessage,res:ServerResponse) {
  if(path==='/music.json') {
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify([...tracks.keys()]));
    return;
  }
  const track=tracks.get(path);
  if(!track) return res.writeHead(404).end();
  const {file,size}=track;
  const range=req.method==='GET' && req.headers.range;
  const bytes=range?byteRange(range,size):{start:0,end:size-1};
  res.setHeader('Accept-Ranges','bytes');
  if(!bytes) return res.writeHead(416,{'Content-Range':'bytes */'+size}).end();
  const {start,end}=bytes;
  if(range) res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
  res.writeHead(range?206:200,{'Content-Type':'audio/mp4','Content-Length':end-start+1});
  if(req.method==='HEAD') return res.end();
  pipeline(createReadStream(file,bytes),res,error=>{
    // Browsers cancel open range requests on seek or when the display closes.
    if(error && error.code!=='ERR_STREAM_PREMATURE_CLOSE') console.error('Music stream failed',path,error);
  });
}
