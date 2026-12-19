// Bake only Orbit's opening water. No room, invitation or server is involved.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({channel:'chrome',args:['--disable-accelerated-2d-canvas']});
try {
  const page = await browser.newPage();
  const source = await readFile(new URL('../public/portal-orbit.js',import.meta.url),'utf8');
  const texture = await page.evaluate(async source => {
    const {default:orbit} = await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
    const water = document.createElement('canvas');
    water.width = water.height = 448;
    const blank = Array.from({length:41},()=>Array(41).fill(0));
    const scene = orbit.create(water,blank);
    scene.draw(0);
    scene.dispose();
    return water.toDataURL('image/webp',.8);
  },source);
  if (!texture.startsWith('data:image/webp;base64,')) throw Error('Expected WebP output');
  await writeFile(new URL('../public/portal-current.webp',import.meta.url),Buffer.from(texture.split(',')[1],'base64'));
} finally {
  await browser.close();
}
