export const palette=['#71e8c2','#ffd354','#92c6ff','#ff795f','#c6abff','#ff9ccc','#c4ec68','#83e9fa'];
export const label=(e,t)=>`<strong class="sc-seat s${e.slot}">${e.slot+1}</strong><span class="sc-name">${e.name}</span>`;
export const mode=(s,t)=>t(s.mode==='pack'?'snout.packHunt':'snout.freeForAll');
const key=id=>id.replace(/(^|-)([a-z])/g,(_,dash,c)=>c.toUpperCase());
export const item=(id,t)=>t('snout.item'+key(id));
export const room=(id,t)=>t('snout.room'+key(id));
export const picture=id=>`<img class="sc-item" alt="" src="/snout/item.${id}.png">`;
export const clock=tick=>[Math.floor(tick/3600),Math.floor(tick/60)%60].map(n=>String(n).padStart(2,'0')).join(':');
export function card(c,s,t){
  return c.item?`${picture(c.item)}<span>${item(c.item,t)}</span><b>${c.count}/${s.finds}</b>`:t('snout.listDone');
}
export function hint(c,t){
  return c.hint?`<strong>${{cold:'▮',warm:'▮▮',hot:'▮▮▮'}[c.hint.heat]} ${t('snout.'+c.hint.heat)}</strong> ${c.hint.room?t('snout.roomHint',{room:room(c.hint.room,t)}):''}`:'';
}
export function results(ctx,v){
  const {screen,t,phone,button,action}=ctx;
  const {complete,winners,rows}=v.end;
  const pack=v.settings.mode==='pack';
  const title=pack?t(complete?'snout.packWin':'snout.packLoss'):!winners.length?t('snout.noFinds'):
    winners.length>1?t('snout.tie'):t('snout.wins',{name:v.grid[winners[0]].name});
  const order=rows.map((r,i)=>({...r,i})).sort((a,b)=>b.count-a.count);
  screen.innerHTML=`<section class="sc-results scroll scores">
    <b>${mode(v.settings,t)} · ${clock(v.tick)} · ${v.total}/${rows.length*v.settings.finds}</b>
    <h1>${title}</h1>
    ${winners.length>1?`<p>${t(complete?'snout.tiedFinish':'snout.tiedScore')}</p>`:''}
    <div>${order.map(({i,finish,count,missing})=>`<div class="sc-result ${winners.includes(i)?'winner':''}">
      ${label(v.grid[i],t)}<span>${t('snout.dog'+v.grid[i].dog)}</span>
      <b>${count}/${v.settings.finds}</b><span>${finish?clock(finish):missing.map(picture).join('')}</span></div>`).join('')}</div>
    ${v.host?`<nav>${button('start',t('snout.replay'),'primary',!v.canStart)}${button('lobby',t('snout.lobby'))}</nav>`:''}
  </section>`;
  if(!phone)for(const el of screen.querySelectorAll('button'))el.onclick=()=>action(el.dataset.act);
}
