import {lines} from './navigation.js';

const icon=path=>`<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none"
  stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
const headphones=icon('M3 16v-4a9 9 0 0 1 18 0v4M3 13h4v8H5a2 2 0 0 1-2-2zM21 13h-4v8h2a2 2 0 0 0 2-2z');
const tv='M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM8 21h8';

export function tvControls(v,t) {
  if(v.rooms.length===1) return v.match?'':`<button data-act="tvs" aria-label="${t('connectTV')}">${icon(tv+'M12 8v6m-3-3h6')}</button>`;
  const count=v.rooms.filter(d=>d.online).length;
  const label=t('tvCount',{count})+(count===1?' · '+t('away'):'');
  return `<button data-voice="menu" aria-label="${t('voice')}">${headphones}</button>
    <button data-act="tvs" aria-label="${label}">${icon(tv)}<span>${count===1?'↻ ':''}${count}</span></button>`;
}

export function roomLabel(d,v,t) {
  return [t('roomLabel',{n:d.number}),v.setup?.names?.[d.number],d.host?t('hostTV'):'',d.number===v.localRoom?t('ownTV'):''].filter(Boolean).join(' · ');
}

export function televisions({screen,button,action,nav,confirmRemoval,t}) {
  const root=document.createElement('div');
  root.className='tv-shade';
  root.hidden=true;
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-labelledby','tv-title');
  document.body.append(root);
  let v,entry='',rosterRev,request,deadline,timer,error,connecting=false,expired=false;
  const keypad=()=>!request && !expired && !v.match && v.rooms.length===1;
  const invite=()=>button('inviteTV',t(expired?'newTVCode':'inviteTV'),'primary',connecting);

  function contents() {
    if(expired) return `<p>${t('expiredTV')}</p>${invite()}`;
    if(request) {
      const p=v.pairing;
      if(p?.request!==request) return `<p>${t('loading')}</p>`;
      return `<strong class="tv-code">${p.code.slice(0,4)} ${p.code.slice(4)}</strong>
        <time></time><p>${t('tvAccess')}</p>${button('back',t('close'))}`;
    }
    if(keypad()) {
      const warning=v.players.length?t('pairWarning',{n:v.players.length}):'';
      const key=(id,label)=>button(id,label,'',connecting);
      return `<div class="tv-columns">
        <section>${invite()}<p>${t('tvExplain')}</p></section>
        <section><h3>${t('enterTV')}</h3>
          ${warning?`<p class="warning">${warning}</p>`:''}
          <div role="status" class="${error?'tv-error':''}">${error?t(error):connecting?t('loading'):entry.padEnd(8,'·')}</div>
          <div class="remote">${[...'123456789'].map(n=>key('digit'+n,n)).join('')}
            ${key('clear',t('clearTV'))}${key('digit0','0')}${key('erase',t('deleteTV'))}</div>
        </section></div>`;
    }
    return (v.host && !v.match?invite():'')+v.rooms.map(d=>{
      const count=v.players.filter(p=>p.room===d.number).length;
      const remove=!d.host && (v.host || d.number===v.localRoom);
      return `<div class="tv-row"><div>${roomLabel(d,v,t)}
        <small>${t(d.online?'online':'away')} · ${t('count',{count})}</small></div>
        ${remove?button('remove-'+d.number,t(v.host?'removeTV':'leaveTV')):''}</div>`;
    }).join('');
  }
  function render() {
    clearInterval(timer);
    const scroll=root.firstElementChild?.scrollTop??0;
    const title=t(v.rooms.length===1 || request || expired?'connectTV':'tvs');
    const showing=request && v.pairing?.request===request;
    root.innerHTML=`<section class="televisions scroll">
      <header><h2 id="tv-title">${title}</h2>${showing?'':`<button data-act="back" aria-label="${t('close')}">×</button>`}</header>
      ${contents()}</section>`;
    if(!v.match && !request && v.setup?.names){
      const rename=document.createElement('button');
      rename.id='race-name';
      rename.textContent=t('race.editRoom');
      rename.onclick=()=>nav.confirmAction(t('race.roomPrompt'),t('cancel'),t('apply'),
        name=>action('configure',{input:{op:'name',name}}),v.setup.names[v.localRoom]??'');
      root.firstElementChild.append(rename);
    }
    root.firstElementChild.scrollTop=scroll;
    if(showing) {
      const clock=root.querySelector('time');
      const update=()=>{
        const seconds=Math.ceil((deadline-performance.now())/1000);
        if(seconds<=0) {
          action('cancelTV',{request});
          request=null;
          expired=true;
          return render();
        }
        clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      };
      timer=setInterval(update,250);
      update();
    }
    if(!root.hidden) nav.refresh();
  }

  function enter(id) {
    if(!keypad() || connecting) return;
    error=null;
    if(!entry) rosterRev=v.rosterRev;
    entry=id==='clear'?'':id==='erase'?entry.slice(0,-1):entry+id.slice(-1);
    connecting=entry.length===8;
    render();
    if(connecting) action('pair',{code:entry,rosterRev});
  }
  root.onclick=e=>{
    const id=e.target.closest('button')?.dataset.act;
    if(e.target===root || id==='back') return nav.closePanel();
    if(!id || connecting) return;
    if(id.startsWith('remove-')) return confirmRemoval(Number(id.slice(7)));
    if(id==='inviteTV') {
      request=crypto.randomUUID();
      expired=false;
      render();
      return action('inviteTV',{request});
    }
    enter(id);
  };
  screen.addEventListener('click',e=>{
    if(!e.target.closest('[data-act=tvs]')) return;
    render();
    nav.openPanel({root,trigger:'[data-act=tvs]',initial:'[data-act=inviteTV], [data-act^=remove-]',
      shortcut(key,repeat) {
        if(!keypad() || !/^\d$/.test(key)) return;
        if(!repeat) enter('digit'+key);
        return true;
      },
      rows(items) {
        if(!keypad() || connecting) return lines(items);
        const [back,show,...keys]=items.filter(el=>el.id!=='race-name');
        const rename=items.filter(el=>el.id==='race-name');
        return [[back],[show,...keys.slice(0,3)],keys.slice(3,6),keys.slice(6,9),keys.slice(9),rename].filter(row=>row.length);
      },
      vertical(row,from) {
        if(!keypad() || connecting) return;
        const col=[...root.querySelectorAll('.remote button')].indexOf(from)%3;
        return row.length===1?row[0]:row.at(-3+Math.max(0,col));
      },
      onClose() {
        clearInterval(timer);
        if(request) action('cancelTV',{request});
        root.replaceChildren();
        entry='';
        request=error=null;
        expired=connecting=false;
      }
    });
  });
  return {
    update(next,previous) {
      v=next;
      if(root.hidden) return;
      if((previous.host && !v.host) || (request && previous.pairing?.request===request && v.rooms.length>previous.rooms.length)) {
        request=null;
        return nav.closePanel();
      }
      if(request && v.pairing?.request===request) deadline=performance.now()+v.pairing.remaining;
      else if(request && previous.pairing?.request===request) {
        request=null;
        expired=true;
      }
      if(entry && v.rosterRev!==rosterRev) {
        entry='';
        error='rosterChanged';
      }
      render();
    },
    notice(key) {
      if(root.hidden || (!connecting && !request)) return false;
      connecting=false;
      entry='';
      request=null;
      error=key;
      render();
      return true;
    }
  };
}
