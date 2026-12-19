// Compile the unchanged Orbit artwork without using any invitation secrets.
// Every particle follows the same path for all codes of the same size. Render
// light, dark and the bits of the module address to recover which module owns
// each pixel. At overlaps use the dominant particle. The server chooses its
// actual colour from the live invitation, then encodes the GIF.
import {open,readFile} from 'node:fs/promises';
import lz4 from 'lz4js';
import {chromium} from 'playwright';
import {clips,introMs,side,template} from '../server/orbit-format.ts';

const browser = await chromium.launch({channel:'chrome'});
try {
  for (const n of [37,41]) {
    const page = await browser.newPage();
    await page.route('http://orbit.local/**',async route=>{
      const path = new URL(route.request().url()).pathname;
      if (path==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if (!/^\/(portal-(orbit|paths|spiral)|gifenc)\.js$/.test(path)) return route.fulfill({status:404});
      const file = path==='/gifenc.js' ? '../node_modules/gifenc/dist/gifenc.esm.js' : 'orbit'+path;
      await route.fulfill({contentType:'text/javascript',body:await readFile(new URL(file,import.meta.url))});
    });
    await page.goto('http://orbit.local/');
    const palette = await page.evaluate(async ({n,side,introMs})=>{
      const {default:orbit} = await import('/portal-orbit.js');
      const {quantize,nearestColorIndex} = await import('/gifenc.js');
      if (orbit.settledAt*1000!==introMs) throw Error('Orbit timing mismatch');
      const out = new OffscreenCanvas(side,side).getContext('2d',{willReadFrequently:true});
      function scene(bit) {
        const matrix = Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>bit(y*n+x)));
        const canvas = new OffscreenCanvas(640,640);
        const renderer = orbit.create(canvas,matrix);
        return t=>{
          renderer.draw(t);
          out.clearRect(0,0,side,side);
          out.drawImage(canvas,0,0,side,side);
          return out.getImageData(0,0,side,side).data;
        };
      }
      const light = scene(()=>0), dark = scene(()=>1);
      const bits = Array.from({length:Math.ceil(Math.log2(n*n))},(_,k)=>scene(i=>(i>>k)&1));
      // GIF has one transparent index. Feather the remaining edges against
      // the water so the thin tails and highlights survive quantization.
      function rgb(p,i) {
        const a = p[i+3]/255;
        return [0,1,2].map(c=>Math.round(a*p[i+c]+(1-a)*[24,53,113][c]));
      }
      const sample = [];
      for (const t of [0,1.5,2.9,3.8,5.2]) for (const draw of [light,dark]) {
        const p = draw(t);
        for (let i=0;i<p.length;i+=12) if (p[i+3]>=64) sample.push(...rgb(p,i),255);
      }
      const colors = quantize(Uint8Array.from(sample),255);
      if (colors.length!==255) throw Error('Incomplete palette');
      const table = new Uint8Array(65536);
      function index(p,i) {
        if (p[i+3]<64) return 0;
        const col = rgb(p,i);
        const key = (col[0]>>3)<<11 | (col[1]>>2)<<5 | col[2]>>3;
        return table[key] ||= 1+nearestColorIndex(colors,col);
      }
      function distance(a,b,i) {
        return Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
      }
      window.frame = async t=>{
        const a=light(t), b=dark(t);
        const pixels = new Uint8Array(a.length);
        const changes = [];
        for (let i=0;i<a.length;i+=4) {
          const l=index(a,i), d=index(b,i);
          pixels[i]=l;
          pixels[i+1]=d;
          if (l!==d) changes.push(i);
        }
        if (changes.length) for (const [k,draw] of bits.entries()) {
          const mask = draw(t);
          for (const i of changes) if (distance(mask,b,i)<distance(mask,a,i)) {
            pixels[i+2+(k>>3)] |= 1<<(k&7);
          }
        }
        // At the intersection of several antialiased edges the majority
        // bits can name a nonexistent module. Bake a fixed midtone there.
        for (const i of changes) {
          const address = pixels[i+2] | pixels[i+3]<<8;
          if (address<n*n) continue;
          const mid = rgb(a,i).map((value,c)=>(value+rgb(b,i)[c])/2);
          pixels[i]=pixels[i+1]=1+nearestColorIndex(colors,mid);
          pixels[i+2]=pixels[i+3]=0;
        }
        const reader = new FileReader();
        const ready = new Promise((resolve,reject)=>{
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.onerror=()=>reject(reader.error);
        });
        reader.readAsDataURL(new Blob([pixels]));
        return ready;
      };
      return [0,0,0,...colors.flat()];
    },{n,side,introMs});
    for (const [name,clip] of Object.entries(clips)) {
      const file = await open(template(n,name),'w');
      try {
        await file.writeFile(Buffer.from(palette));
        for (let i=0;i<clip.frames;i++) {
          const time = (i*clip.delay+(name==='intro'?0:introMs))/1000;
          const data = await page.evaluate(time=>window.frame(time),time);
          const encoded = lz4.compress(Buffer.from(data,'base64'));
          const count = Buffer.alloc(4);
          count.writeUInt32LE(encoded.length);
          await file.writeFile(Buffer.concat([count,encoded]));
        }
        console.log(n,name,(await file.stat()).size);
      } finally { await file.close(); }
    }
    await page.close();
  }
} finally { await browser.close(); }
