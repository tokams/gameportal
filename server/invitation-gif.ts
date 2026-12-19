import {open} from 'node:fs/promises';
import type {IncomingMessage, ServerResponse} from 'node:http';
import {pipeline} from 'node:stream/promises';
import lz4 from 'lz4js';
import gifenc from 'gifenc';
import {clips,side,template,type Clip} from './orbit-format.ts';

// Only the template is on disk. Stream the private GIF one frame at a time
// and yield between frames so room input continues during encoding.
export async function* renderInvitation(matrix:number[][],clip:Clip) {
  const file = await open(template(matrix.length,clip),'r');
  const chunk = Buffer.allocUnsafe(side*side*4);
  async function read(length:number) {
    if (length>chunk.length) throw Error('Oversized Orbit frame');
    let offset = 0;
    while (offset<length) {
      const {bytesRead} = await file.read(chunk,offset,length-offset);
      if (!bytesRead) throw Error('Truncated Orbit template');
      offset+=bytesRead;
    }
    return chunk.subarray(0,length);
  }
  try {
    const colors = await read(256*3);
    const palette = Array.from({length:256},(_,i)=>[...colors.subarray(i*3,i*3+3)]);
    const cells = matrix.flat();
    const indices = new Uint8Array(side*side);
    const pixels = new Uint8Array(indices.length*4);
    const gif = gifenc.GIFEncoder({auto:false});
    const {frames,delay} = clips[clip];
    gif.writeHeader();
    for (let frame=0;frame<frames;frame++) {
      const length = (await read(4)).readUInt32LE();
      if (lz4.decompressFrame(await read(length),pixels)!==pixels.length)
        throw Error('Invalid Orbit frame');
      for (let i=0,p=0;i<indices.length;i++,p+=4) {
        const module = pixels[p+2] | pixels[p+3]<<8;
        indices[i] = cells[module] ? pixels[p+1] : pixels[p];
      }
      const first = frame===0;
      gif.writeFrame(indices,side,side,{
        first,palette:first?palette:undefined,repeat:clip==='intro'?-1:0,delay,transparent:true
      });
      if (frame===frames-1) gif.finish();
      yield Buffer.from(gif.bytesView());
      gif.reset();
    }
  } finally { await file.close(); }
}

// Bound CPU and memory across displays. A ticket can expire while queued.
export function invitationGifs(lookup:(ticket:string)=>number[][] | undefined) {
  const queue = new Map<string,{res:ServerResponse;clip:Clip}>();
  let active:string | undefined;
  async function drain() {
    if (active) return;
    for (const [ticket,{res,clip}] of queue) {
      queue.delete(ticket);
      const matrix = lookup(ticket);
      if (!matrix) {
        res.writeHead(404).end();
        continue;
      }
      active = ticket;
      res.setHeader('Content-Type','image/gif');
      try {
        await pipeline(renderInvitation(matrix,clip),res,{signal:AbortSignal.timeout(12000)});
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code!=='ERR_STREAM_PREMATURE_CLOSE')
          console.error('Invitation GIF failed',error);
      } finally { active = undefined; }
    }
  }
  return (req:IncomingMessage,res:ServerResponse,clip:Clip)=>{
    const ticket = /^Bearer ([\w-]{32})$/.exec(req.headers.authorization ?? '')?.[1];
    if (!ticket || !lookup(ticket)) return res.writeHead(404).end();
    if (queue.has(ticket) || queue.size>=8) return res.writeHead(503).end();
    queue.set(ticket,{res,clip});
    res.once('close',()=>{ if (queue.get(ticket)?.res===res) queue.delete(ticket); });
    void drain();
  };
}
