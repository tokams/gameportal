// Film the original Orbit simulation once per grid size. Only the server
// knows which cells to darken for an actual invitation.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import ffmpeg from '@ffmpeg-installer/ffmpeg';

const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage();
  await page.route('http://orbit.local/**',async route=>{
    const path = new URL(route.request().url()).pathname;
    if (path==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
    if (!/^\/portal-(orbit|paths|spiral)\.js$|^\/portal-(water|stream)\.webp$/.test(path))
      return route.fulfill({status:404});
    const js = path.endsWith('.js');
    const body = await readFile(new URL((js?'orbit':'../public')+path,import.meta.url));
    await route.fulfill({contentType:js?'text/javascript':'image/webp',body});
  });
  await page.goto('http://orbit.local/');
  for (const n of [37,41]) {
    await page.evaluate(async n=>{
      const {default:orbit} = await import('/portal-orbit.js');
      const layers = await Promise.all(['water','stream'].map(async name=>{
        const image = new Image();
        image.src = '/portal-'+name+'.webp';
        await image.decode();
        return image;
      }));
      const particles = new OffscreenCanvas(640,640);
      const scene = orbit.create(particles,Array.from({length:n},()=>Array(n).fill(0)));
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 640;
      const c = canvas.getContext('2d',{willReadFrequently:true});
      function paint(t,opacity) {
        c.globalAlpha = 1;
        c.fillStyle = '#03102c';
        c.fillRect(0,0,640,640);
        for (const [i,image] of layers.entries()) {
          c.save();
          c.translate(320,320);
          c.rotate(2*Math.PI*((i ? .09 : 0)-t/(i?7.9:18.5)));
          c.drawImage(image,-320,-320,640,640);
          c.restore();
        }
        scene.draw(t);
        c.drawImage(particles,0,0);
        if (opacity<1) {
          c.globalAlpha = 1-opacity;
          c.drawImage(previous,0,0);
        }
      }
      const previous = new OffscreenCanvas(640,640);
      const copy = previous.getContext('2d',{willReadFrequently:true});
      window.frame = index=>{
        const t = index/30;
        // End with the frames immediately preceding the first settled frame.
        paint(t,1);
        if (t>5.6) {
          copy.drawImage(canvas,0,0);
          paint(t-2.4,(t-5.6)/.6);
        }
        return canvas.toDataURL('image/jpeg',.97).split(',')[1];
      };
    },n);
    const file = fileURLToPath(new URL('../server/orbit-'+n+'.mp4',import.meta.url));
    const encoder = spawn(ffmpeg.path,['-loglevel','error','-y','-f','image2pipe','-framerate','30',
      '-vcodec','mjpeg','-i','pipe:0','-an','-pix_fmt','yuv420p','-c:v','libx264',
      '-crf','21','-tune','fastdecode','-profile:v','baseline','-threads','3',
      '-g','114','-movflags','+faststart',file],
      {stdio:['pipe','ignore','inherit'],windowsHide:true});
    const done = once(encoder,'close');
    for (let i=0;i<186;i++) {
      const data = await page.evaluate(index=>window.frame(index),i);
      if (!encoder.stdin.write(Buffer.from(data,'base64'))) await once(encoder.stdin,'drain');
    }
    encoder.stdin.end();
    const [code] = await done;
    if (code!==0) throw new Error('Orbit encoding failed: '+code);
    console.log(file);
  }
} finally { await browser.close(); }
