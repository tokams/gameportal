import {chromium} from 'playwright';
import {once} from 'node:events';
import {createPortal} from '../server/main.ts';
import {games} from '../server/registry.ts';

const server=createPortal('http://127.0.0.1:8080','benchmark',games).listen(0,'127.0.0.1');
await once(server,'listening');
try {
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    console.log('Chrome',browser.version(),'SwiftShader');
    for(const kind of ['single','split','roam']) {
      const page=await browser.newPage({viewport:{width:960,height:540}});
      await page.goto('http://127.0.0.1:'+server.address().port+'/fjord-run/playground?mode=worlds');
      await page.locator('#hud[aria-label*="WEBGL"]').waitFor();
      const stats=await page.evaluate(async kind=>{
        const [{IslandRace},{loadWorld},{createScene},{createHud},{language},{default:R}]=await Promise.all(
          ['island-race','world','scene','hud','language','rapier'].map(m=>import('./'+m+'.js')));
        const labels=await language(),world=await loadWorld('solvik');
        const roam=kind==='roam';
        if(roam)world.spawns[1]={road:'shelf',station:550,lane:2};
        const race=new IslandRace(R,480,world,[world],roam?'roam':'beaconLoop');
        race.count=kind==='single'?1:2;
        race.seats[1].auto=true;
        const scene=createScene(document.querySelector('#scene'),labels.t,race.sim.road);
        const hud=createHud(document.querySelector('#hud'),scene.webgl,labels);
        race.start();
        const intervals=[],steps=[],frames=[];
        const next=()=>new Promise(requestAnimationFrame);
        const start=await next();
        let previous=start;
        race.advance(start);
        while(previous-start<24000) {
          const now=await next(),sample=previous-start>=4000;
          const before=race.steps.length;
          race.advance(now);
          if(sample)steps.push(...race.steps.slice(before));
          const last=race.metrics;
          scene.render(race);hud(race);
          if(sample) {
            intervals.push(now-previous);
            if(race.metrics!==last)frames.push(race.metrics);
          }
          previous=now;
        }
        race.sim.dispose();scene.dispose();
        const p95=values=>values.sort((a,b)=>a-b)[Math.ceil(.95*values.length)-1];
        const peak=k=>Math.max(...frames.map(d=>d[k]));
        const ms=intervals.reduce((a,b)=>a+b,0);
        return {mode:kind,gl:scene.webgl,frames:intervals.length,ms,fps:intervals.length*1000/ms,
          frameP95:p95(intervals),physicsP95:p95(steps),over40:intervals.filter(ms=>ms>40).length,
          maxLoaded:peak('loaded'),maxVisible:peak('visible'),maxTriangles:peak('triangles'),maxDraws:peak('calls'),
          maxGeometryMB:peak('geometryBytes')/1048576,textureMB:peak('textureBytes')/1048576,maxLoadMs:peak('loadMs')};
      },kind);
      console.log(stats);
      await page.close();
    }
  }finally{await browser.close();}
}finally{server.close();}
