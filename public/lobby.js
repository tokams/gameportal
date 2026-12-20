import {button,startButton} from './ui.js';
import {cover} from './covers.js';
import {symbol} from './lobby-icons.js';

const format=(field,value)=>field.format?field.format(value):value;
const current=f=>format(f,f.value);
const modes=(f,editable)=>f.values.map((value,i)=>
  `<button id="${f.id+value}" data-field="${f.key}" data-index="${i}" ${editable?'':'disabled'} aria-pressed="${value===f.value}">${format(f,value)}</button>`).join('');

function row(f,editable) {
  const label=`<span>${symbol(f.icon??'grid')}${f.label}</span>`;
  const arrow=dir=>{
    const inc=dir>0;
    const disabled=!editable || f.disabled?.(dir) || (f.min!=null && (inc?f.value>=f.max:f.value<=f.min));
    const name=f.values&&!f.count?(inc?'more':'less'):(inc?'plus':'minus');
    return `<button id="${f.id}${inc?'Plus':'Minus'}" data-field="${f.key}" data-dir="${dir}"
      aria-label="${f.label} ${inc?'+':'−'} · ${current(f)}" ${disabled?'disabled':''}>${symbol(name)}</button>`;
  };
  let control;
  if(f.open)control=button(f.open,'<b>'+current(f)+'</b>'+symbol('more'),'openrow',!editable&&!f.local,f.id);
  else if(f.fixed || f.values?.length===1)control='<b>'+current(f)+'</b>';
  else control=`<div class="value-step">${arrow(-1)}<output>${current(f)}</output>${arrow(1)}</div>`;
  return `<div class="option-row" data-row="${f.key}">${label}${control}</div>`;
}
export function change(field,target) {
  const dir=Number(target.dataset.dir);
  const {values,value}=field;
  if(target.hasAttribute('data-index')){
    const index=Number(target.dataset.index);
    if(values[index]===value)return;
    return {value:values[index],dir:(values.indexOf(value)+1)%values.length===index?1:-1};
  }
  return {value:values?values[(values.indexOf(value)+dir+values.length)%values.length]:value+dir,dir};
}

export function panel(spec,v,t,saving) {
  const status=saving?t('lobbySaving'):!v.host?t('lobbyWaiting'):
    v.canStart?t('players')+' '+v.players.length+' / '+v.capacity:
    v.players.some(p=>!p.online)?t('away'):spec.blocked||
    t(v.players.length?'oneMore':'waiting');
  const title=t(v.namespace+'.title');
  const setup=`
    <h1 class="${title.length>12?'long':''}">${title}</h1>
    <p class="description">${spec.description}</p>
    ${spec.mode?'<div role="group" class="tabs" aria-label="'+spec.mode.label+'">'+modes(spec.mode,v.host)+'</div>':''}
    <div class="fields">${spec.rows.map(f=>row(f,v.host)).join('')}</div>
    `;
  const launch=`<div class="readiness">
      <b role="status">${symbol('users')}<span></span></b>${button('rules',symbol('book')+t('lobbyRules'))}</div>
      ${startButton({canStart:false},t,symbol('go')+t('start'))}`;
  return {setup,launch,status,canStart:v.canStart&&!saving};
}

export function picker(field,draft,t) {
  const count=draft.selected.size;
  const items=field.items.map(({id,disabled,caption})=>{
    const checked=draft.selected.has(id);
    return `<button type="button" id="pick-${id}" data-choice="${id}" aria-pressed="${checked}" ${disabled?'disabled':''}>
      ${caption}${disabled?'<small>'+symbol('lock')+field.locked+'</small>':'<i>'+(checked?symbol('check'):'')+'</i>'}</button>`;
  });
  return `<div class="pick-tools"><strong>${t('lobbySelected',{selected:count,total:field.total})}</strong>
    ${button('all',t('selectAll'),' ',false,'all')}${button('clear',t('clearAll'),' ',false,'clear')}</div>
    <div class="pick-grid scroll">${items.join('')}</div>
    <footer><span role="alert">${!count?field.invalid:draft.changed?t('lobbyChanged'):t('lobbyUnavailable')}</span>
    ${button('cancel',t('cancel'))}${button('apply',symbol('check')+t('apply'),'primary',!count,'apply')}</footer>`;
}

export function detail(spec,id,draft,v,t) {
  const field=spec.rows.find(f=>f.items);
  const title=id==='categories'?field.label:id==='advanced'?spec.rows.find(f=>f.open===id).label:t('lobbyRules');
  const content=id==='categories'?picker(field,draft,t):id==='advanced'?
    spec.extra.map(f=>row(f,v.host)).join(''):'<div class="rule-text scroll" tabindex="0">'+spec.rules+'</div>';
  return `<section class="detail ${id}"><header><h2>${title}</h2>
    <button data-act="back" aria-label="${t('close')}">${symbol('x')}</button></header>${content}</section>`;
}

export function preview(root,game) {
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=false,frame,scene,elapsed=0,last,html;
  const canvas=root.querySelector('.art');
  function tick(now){
    if(last!=null)elapsed+=now-last;
    last=now;
    scene.draw(elapsed/1000);
    frame=requestAnimationFrame(tick);
  }
  function refresh(){
    cancelAnimationFrame(frame);
    last=null;
    const freeze=paused||document.hidden;
    root.classList.toggle('paused',freeze);
    if(!scene?.draw || freeze)return;
    if(quiet.matches)scene.draw(1.3);
    else frame=requestAnimationFrame(tick);
  }
  quiet.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  return {
    render(v,t,spec,moving){
      if(game.preview && (!moving||!spec.deferPreview||scene)){
        if(!scene){canvas.replaceChildren();scene=game.preview(canvas,refresh);}
        scene.update(v,t);
        if(moving)scene.draw(0);
      }else{
        const next=spec.art??cover(v.namespace);
        if(next!==html){canvas.innerHTML=next;html=next;}
      }
      root.querySelector('.cue').innerHTML=`<strong>${spec.goal??''}</strong>${spec.tip??spec.description}`;
      refresh();
    },
    pause(value){if(paused!==value){paused=value;refresh();}},
    destroy(){
      cancelAnimationFrame(frame);
      quiet.removeEventListener('change',refresh);
      document.removeEventListener('visibilitychange',refresh);
      scene?.destroy?.();
      canvas.replaceChildren();
    }
  };
}
