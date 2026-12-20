/** Stateless markup shared by TV, phone and keyboard. Only the portal dispatches room actions. */
export function button(id,label,kind='',disabled=false,domId=''){
  return `<button type="button" data-act="${id}" class="${kind}" ${domId?'id="'+domId+'"':''} ${disabled?'disabled':''}>${label}</button>`;
}
export function iconButton(id,art,label,kind=''){
  return `<button type="button" class="gp-icon ${kind}" data-act="${id}" aria-label="${label}" title="${label}">${art}</button>`;
}
export function panel(content,kind=''){
  return `<section class="gp-panel ${kind}">${content}</section>`;
}
export function dialog(title,content,actions){
  return `<h2 id="question">${title}</h2>${content}<nav>${actions}</nav>`;
}
export function questionDialog(message,cancel,accept,initial){
  const root=document.createElement('dialog');
  root.className='confirmation';
  root.setAttribute('aria-labelledby','question');
  const edit=initial!==undefined;
  root.innerHTML=dialog('',edit?'<input aria-labelledby="question" maxlength="20">':'',
    '<button id="decline"></button><button id="approve" class="'+(edit?'primary':'danger')+'"></button>');
  root.querySelector('h2').textContent=message;
  const [no,yes]=root.querySelectorAll('button');
  no.textContent=cancel;
  yes.textContent=accept;
  const input=root.querySelector('input');
  if(input){
    input.value=initial;
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){e.preventDefault();yes.click();}
      if(e.key==='ArrowDown'){e.preventDefault();no.focus();}
    };
  }
  return {root,no,yes,input};
}

export function confirmOnPhone(parent,message,cancel,accept,run){
  const {root,no,yes}=questionDialog(message,cancel,accept);
  parent.append(root);
  root.onclose=()=>root.remove();
  no.onclick=()=>root.close();
  yes.onclick=()=>{root.close();run();};
  root.showModal();
}
export function playerCard(member,portrait,details='',actions=''){
  return `<div class="member gp-member" data-player="${member.id}">${portrait}<div><strong>${member.name}</strong>${details}</div>${actions}</div>`;
}
export function roster(v,t,avatar,render){
  return v.players.map(p=>render?render(p,avatar(p.avatar)):playerCard(p,avatar(p.avatar),
    '<small>'+t(p.online?'online':'away')+'</small>')).join('');
}
export const lobbyBack=(t,id)=>button('games','‹  '+t('games'),'gp-back',false,id);
export const startButton=(v,t,label=t('start'),id)=>button('start',label,'primary',!v.canStart,id);
export function resultActions(v,t,{label=t('again'),extra='',kind='',prefix=''}={}){
  if(!v.host)return '';
  const id=key=>prefix?prefix+key:'';
  return `<nav class="gp-results ${kind}">${startButton(v,t,label,id('start'))}${extra}${button('lobby',t('lobby'),'',false,id('lobby'))}${button('games',t('games'),'',false,id('games'))}</nav>`;
}
export function pauseScreen(title,detail,extra=''){
  return `<section class="center gp-pause" data-phase="paused"><h2>${title}</h2><h1>${detail}</h1>${extra}</section>`;
}
export function countdown(ms){return Math.max(0,Math.ceil(ms/1000));}
export function renderCountdown(target,ms,go=''){
  const n=countdown(ms);
  const text=n?String(n):go;
  if(target.textContent!==text)target.textContent=text;
}
export function uiPalette(){
  const styles=getComputedStyle(document.documentElement);
  const color=key=>styles.getPropertyValue('--'+key).trim();
  return {mint:color('mint'),gold:color('gold'),white:color('cream'),soft:color('lavender'),
    plate:color('plate'),rim:color('line')};
}
export function feedback(target){
  let timer;
  return (message,duration=3000)=>{
    clearTimeout(timer);
    target.textContent=message;
    if(message)timer=setTimeout(()=>target.textContent='',duration);
  };
}
