// Export the portal before a room exists. Use the actual display host, water,
// sky and wordmark. Keep the web app and its room credentials out of the APK.
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const site=new URL('../../public/',import.meta.url);
const play=new URL('dist/play/',root);
await mkdir(play,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({viewport:{width:1672,height:941},reducedMotion:'no-preference'});
  await page.route('http://artwork.local/**',async route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({contentType:'text/html',body:
      '<!doctype html><link rel="stylesheet" href="/style.css"><main id="screen"><button id="retry" hidden></button></main>'});
    const type={css:'text/css',js:'text/javascript',png:'image/png',webp:'image/webp'}[file.split('.').pop()];
    if (!type || !/^[a-z-]+\.[a-z]+$/.test(file)) return route.fulfill({status:404});
    await route.fulfill({body:await readFile(new URL(file,site)),contentType:type});
  });
  await page.goto('http://artwork.local/');
  await page.evaluate(async ()=>{
    const {portal}=await import('/portal-host.js');
    portal(document.querySelector('#screen'));
    const layers=document.getAnimations();
    if (layers.length!==4) throw Error('Expected the four opening water layers');
    for (const animation of layers) {
      animation.pause();
      animation.currentTime=400;
    }
    await Promise.all(['world.png','portal-water.webp','portal-stream.webp','portal-foam.webp','portal-spray.webp'].map(async file=>{
      const img=new Image();
      img.src='/'+file;
      await img.decode();
    }));
  });
  const frame=await page.screenshot();
  const art=await page.evaluate(async data=>{
    const scene=new Image(),title=new Image();
    scene.src='data:image/png;base64,'+data;
    title.src='/wordmark.png';
    await Promise.all([scene.decode(),title.decode()]);
    function render(width,height) {
      const canvas=document.createElement('canvas');
      canvas.width=width;
      canvas.height=height;
      const c=canvas.getContext('2d',{alpha:false});
      c.imageSmoothingQuality='high';
      if (width===height) {
        // A square crop keeps the original circular gate and all five runes.
        c.drawImage(scene,556,334,560,560,0,0,width,height);
      } else {
        const h=810,w=h*width/height;
        c.drawImage(scene,(1672-w)/2,941-h,w,h,0,0,width,height);
        const span=1.28*height;
        c.drawImage(title,(width-span)/2,.05*height,span,span*title.height/title.width);
      }
      return canvas.toDataURL().split(',')[1];
    }
    return [render(320,320),render(320,180),render(512,512),render(1280,720),render(1024,500)];
  },frame.toString('base64'));
  const names=['res/mipmap-xxxhdpi/launcher.png','res/drawable-xhdpi/banner.png',
    'dist/play/icon.png','dist/play/tv-banner.png','dist/play/feature-graphic.png'];
  for(const [i,file] of names.entries()) {
    const png=PNG.sync.read(Buffer.from(art[i],'base64'));
    const bytes=PNG.sync.write(png,{colorType:png.width===png.height?6:2});
    await writeFile(new URL(file,root),bytes);
    console.log(file,png.width,png.height,bytes.length);
  }
} finally {await browser.close();}
