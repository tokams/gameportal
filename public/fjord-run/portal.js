import {loadWorld} from './world.js';
import {miniature} from './miniature.js';
import {colours,controller} from './garage.js';
import {television} from './television.js';
export {garage as phoneSetup} from './garage.js';

const styles=document.createElement('link');
styles.rel='stylesheet';
styles.href=new URL('./portal.css',import.meta.url);
document.head.append(styles);
let island;
function world(id){
  if(island?.id!==id)island={id,promise:loadWorld(id).catch(error=>{island=null;throw error;})};
  return island.promise;
}
export function mount(options) {
  return options.phone?controller(options):television(options,world);
}
export function lobby(v,t){
  const r=k=>t('race.'+k),{settings:s,options,entries,track,bots,failure}=v.setup;
  const fields=Object.keys(options).map(key=>({key,id:'race-'+key,label:r(key),
    icon:({track:'flag',laps:'rounds',opponents:'users',time:'timer'})[key],
    value:s[key],values:options[key],count:key==='laps',
    disabled:dir=>key==='laps'&&s.laps===(dir<0?options.laps[0]:options.laps.at(-1)),
    format:x=>typeof x==='number'?x:r(typeof x==='boolean'?x?'on':'off':x),
    command:(_,dir)=>({op:'step',key,dir})}));
  const mode=fields.shift();
  mode.id='race-';
  mode.format=x=>r(({circuitRace:'circuitTab',pointToPoint:'sprintTab'})[x]??x);
  const primary=f=>['track','laps','opponents'].includes(f.key);
  const rows=fields.filter(primary);
  rows.push({key:'advanced',id:'race-options',icon:'settings',label:r('options'),value:t('lobbyMore'),open:'advanced',local:true});
  const drivers=entries.filter(e=>e.driver).length;
  return {mode,rows,deferPreview:true,extra:fields.filter(f=>!primary(f)),description:r(s.mode==='roam'?'roamTip':'setupTip'),
    rules:r('rules')+' '+r('chooseSeat')+(track?'<p>'+r(track.key)+' · '+(track.length/1000).toFixed(2)+' km · '+
      r(track.difficulty)+' · '+track.surfaces.map(r).join(' / ')+'</p>':''),
    blocked:failure?r(failure):v.rooms.some(d=>!d.online)?t('tvAway'):!drivers?r('chooseSeat'):r('getReady'),
    goal:r('grid'),tip:r('driverCount')+' '+drivers+' · '+r('botCount')+' '+bots};
}
export function seat(e,t){
  const kart=t('race.'+colours[e.build.paint])+' '+t('race.'+e.build.body);
  return {status:e.driver?kart+' · '+t('race.driver')+' · '+t(e.ready?'race.ready':'race.customizing'):t('race.spectator'),
    label:t(e.driver?'race.watchOnly':'race.takeSeat'),allowed:e.canDrive,input:{op:'role',id:e.id}};
}
export function preview(root,refresh){
  root.innerHTML='<strong class="world-label"></strong><canvas class="miniature"></canvas><strong class="route-label"></strong>';
  let id,track,draw,disposed=false;
  return {
    update(v,t){
      const s=v.setup.settings;
      track=v.setup.track?.key;
      root.firstChild.textContent=t('race.'+s.world);
      root.lastChild.textContent=t('race.'+(track??'roam'));
      if(id===s.world)return;
      id=s.world;
      draw=null;
      world(id).then(w=>{
        if(disposed||id!==s.world)return;
        draw=miniature(root.querySelector('canvas'),w);
        refresh();
      }).catch(error=>{
        if(disposed||id!==s.world)return;
        console.error('Race preview failed',error);
        root.lastChild.textContent=t('race.loadFailed');
      });
    },
    draw(seconds){draw?.(track,seconds);},
    destroy(){disposed=true;draw=null;}
  };
}
