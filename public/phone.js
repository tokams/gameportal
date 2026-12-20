import {mountEntry} from './entry.js';
import {readCode,zoomLevels} from './scanner.js';
import {privacyPath} from './privacy.js';

const themes=['animals','characters','halloween','newYear','christmas'];
const group=id=>id<8?0:Math.floor(id/4)-1;
const ids=Array.from({length:24},(_,i)=>i);

export function controller({screen,brand,avatar,button,controllers,action,transport,language,translate}) {
  let scanner;
  function destroy(){scanner?.destroy();scanner=null;}
  let v,t,code='',draft='',choice,theme=0,editing=false,pending=false;
  const find=selector=>screen.querySelector(selector);
  const self=()=>v.players.find(p=>p.id===v.self);
  const owners=()=>v.owners??v.players.filter(p=>p.id!==v.self);
  const owner=id=>owners().find(p=>p.avatar===id);
  function privacyLink() {
    const link=find('.entry a');
    link.href=privacyPath(document.documentElement.lang);
    link.textContent=t('privacy');
  }
  function entry(reason,auto=false) {
    destroy();
    screen.innerHTML=`<section class="entry scanner scroll">${brand}
      <div class="camera">
        <h1>${t('scanHeading')}</h1><p>${t('scanHelpTV')}</p>
        <div class="mini-portal" aria-hidden="true" hidden></div>
        <div class="lens"><video muted autoplay playsinline></video></div>
        <div class="zoom" role="group" aria-label="${t('scanZoom')}" hidden>
          ${zoomLevels.map(level=>`<button type="button" data-zoom="${level}">${level}×</button>`).join('')}
        </div>
        <div role="status"></div>
      </div>
      <form novalidate>
        <label for="code">${t('scanOr')}</label>
        <input id="code" inputmode="numeric" autocomplete="off" placeholder="000 000" aria-describedby="code-error">
        <small id="code-error" role="alert">${reason?t(reason):''}</small>
        <button class="primary" type="submit">${t('join')} ›</button>
      </form>
      <small>${t('scanLocal')}</small>
      <button type="button" id="scan"></button>
      <nav><button type="button" id="switch-lang">${t(document.documentElement.lang==='pl'?'en':'pl')}</button>
        <a target="_blank" rel="noopener"></a></nav>
      <a class="display-link" href="/?tv">${t('scanDisplay')}</a></section>`;
    privacyLink();
    const input=find('#code'),scanButton=find('#scan'),submit=find('[type=submit]');
    input.value=code;
    function validate(){
      code=input.value;
      submit.disabled=!readCode(code);
      find('#code-error').textContent=code && submit.disabled?t('scanDigits'):'';
    }
    submit.disabled=!readCode(code);
    input.oninput=validate;
    find('#switch-lang').onclick=()=>{
      language(document.documentElement.lang==='pl'?'en':'pl');
      t=translate();
      entry(reason);
    };
    const labels={pending:'scanAllow',scanning:'scanActive',denied:'scanDenied',busy:'scanBusy',
      unavailable:'scanUnavailable',unsupported:'scanUnsupported',paused:'scanPaused',wrong:'scanWrong',
      multiple:'scanMultiple',tap:'scanTap',manual:'scanManual'};
    const connecting=()=>{
      screen.innerHTML=`<section class="center" role="status">${brand}<h2>${t('connecting')}</h2></section>`;
    };
    scanner=mountEntry({video:find('video'),zoomGroup:find('.zoom'),form:input.form,input,scanButton,auto,origin:location.origin,
      async loadFallback(){await import('/jsqr.js');return globalThis.jsQR;},
      setState(state,live,editing){
        const panel=find('.scanner');
        panel.classList.toggle('editing',live&&editing);
        if(live&&editing)panel.scrollTop=0;
        find('label').textContent=t(state==='denied'?'scanManual':'scanOr');
        find('.mini-portal').hidden=state!=='denied';
        find('.lens').hidden=!live;
        find('[role=status]').textContent=t(live&&editing?'scanManual':labels[state]);
        scanButton.textContent=t(state==='paused'?'scanResume':'scanTap');
        scanButton.hidden=live;
      },
      submitCode(digits){connecting();transport.code(digits);},
      resolveInvite({room,key}){connecting();location.replace('/join#'+room+'.'+key);}
    });
    if(reason){input.focus({preventScroll:true});input.select();}
  }
  function full() {
    return `<section class="center recovery"><div class="friends">${[0,1,2,3].map(avatar).join('')}</div>
      <h1>${t('full')}</h1><p>${t('noSeats')}</p>${button('check',t('check'),'primary')}
      ${button('manual',t('expired'),'back')}</section>`;
  }
  function manual() {
    if(location.hash) history.replaceState(null,'','/join');
    if(v) transport.cancel();
    v=null;
    code='';
    entry();
  }
  function end(reason,translate) {
    t=translate;
    v=null;
    pending=editing=false;
    if(reason==='fullCode') {
      screen.innerHTML=full();
      find('[data-act=check]').onclick=transport.retry;
      find('[data-act=manual]').onclick=manual;
    } else if(reason==='invalid') {
      screen.innerHTML=`<section class="center recovery"><span class="clock"></span>
        <h1>${t('invalid')}</h1><p>${t('scanAgain')}</p>${button('manual',t('expired'),'primary')}</section>`;
      find('button').onclick=manual;
    } else entry(reason,!reason);
  }
  function collection() {
    return `<nav>${button('prev','‹','back')}<b>${t(themes[theme])}</b>${button('next','›','back')}</nav>
      <div class="faces">${ids.filter(id=>group(id)===theme).map(id=>{
        const taken=owner(id);
        return button('pick-'+id,avatar(id)+(taken?`<small>${taken.name}</small>`:''),choice===id?'selected':'',!!taken);
      }).join('')}</div>`;
  }
  function refresh() {
    const block=find('.collection');
    block.innerHTML=collection();
    for(const [dir,key] of [['prev','previousSet'],['next','nextSet']]) find('[data-act='+dir+']').setAttribute('aria-label',t(key));
    for(const el of block.querySelectorAll('.faces button')) el.setAttribute('aria-pressed',String(el.classList.contains('selected')));
    const submit=find('.picker .primary');
    submit.innerHTML=avatar(choice)+t(editing?'save':'join');
    submit.disabled=pending || !!owner(choice);
    find('form>small').textContent=owner(choice)?t('taken'):'';
  }
  function picker() {
    const old=find('#nickname');
    if(!old || editing) {
      screen.innerHTML=`<section class="entry picker scroll">${brand}<form>
        <h1></h1><strong class="warning"></strong>
        ${editing?'':'<label for="nickname"></label><input id="nickname" required maxlength="16" autocomplete="nickname" autocorrect="off">'}
        <div class="collection"></div><small role="alert"></small>
        <button class="primary"></button>${editing?button('cancel',t('cancel'),'back'):''}</form>
        <a target="_blank" rel="noopener"></a></section>`;
      const input=find('#nickname');
      if(input) {
        input.value=draft;
        input.oninput=()=>draft=input.value;
      }
      find('form').onsubmit=e=>{
        e.preventDefault();
        if(pending || owner(choice)) return;
        if(!editing && !draft.trim()) {find('form>small').textContent=t('badName');return}
        pending=true;
        find('form .primary').disabled=true;
        if(editing) action('avatar',{avatar:choice});
        else action('join',{name:draft,avatar:choice});
      };
      let start;
      const block=find('.collection');
      block.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null};
      block.ontouchend=e=>{
        if(!start) return;
        const dx=e.changedTouches[0].clientX-start.clientX;
        const dy=e.changedTouches[0].clientY-start.clientY;
        if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) {
          if(e.cancelable) e.preventDefault();
          cycle(dx<0?1:-1);
        }
        start=null;
      };
    }
    find('h1').textContent=!editing && v.localRoom?t('joiningTV',{n:v.localRoom}):t('avatar');
    find('.warning').textContent=v.adult?t('draw.adultInfo'):'';
    privacyLink();
    if(!editing) find('label').textContent=t('name');
    refresh();
  }
  function cycle(step) {
    theme=(theme+step+themes.length)%themes.length;
    refresh();
  }
  function recover() {
    const {number}=v.rejoin;
    if(number) {
      screen.innerHTML=`<section class="center recovery">${brand}<h2>${t('rejoinSeat')}</h2>
        <strong class="tv-code">${number}</strong><p>${t('showNumber')}</p>
        ${button('manual',t('cancel'),'back')}</section>`;
      return;
    }
    if(find('#return-name')) return;
    screen.innerHTML=`<section class="entry scroll">${brand}<form>
      <h2>${t('rejoinSeat')}</h2><label for="return-name">${t('originalName')}</label>
      <input id="return-name" required maxlength="16" autocomplete="nickname" autocorrect="off">
      <button class="primary">${t('requestSeat')}</button></form>${button('manual',t('cancel'),'back')}</section>`;
    find('form').onsubmit=e=>{
      e.preventDefault();
      action('requestSeat',{name:find('#return-name').value,match:v.rejoin.match});
    };
  }
  function waiting() {
    const me=self();
    const portrait=button('identify',avatar(me.avatar)+(v.game?me.name:''),'identity back');
    screen.innerHTML=`<section class="waiting scroll">${brand}
      ${v.game?`<img class="cover" src="/${v.namespace}.png" width="268" height="144" alt="">
      <h1>${t(v.namespace+'.title')}</h1>${controllers[v.game].summary(v,t,button)}
      <b>${t(v.displayOnline?'waitStart':'tvAway')}</b>${portrait}`:
      `${portrait}<h1>${t('joined',{name:me.name})}</h1><p>${t(v.displayOnline?'watch':'tvAway')}</p>`}
      <nav>${button('edit',t('edit'),'edit')}${button('leave',t('leave'),'back')}</nav></section>`;
    find('.identity').setAttribute('aria-label',t('identify'));
  }
  function click(e) {
    const id=e.target.closest('button')?.dataset.act;
    if(!id) return;
    if(id==='prev'||id==='next') return cycle(id==='next'?1:-1);
    if(id.startsWith('pick-')) {choice=Number(id.slice(5));return refresh()}
    if(id==='edit') {
      editing=true;
      choice=self().avatar;
      theme=group(choice);
      return picker();
    }
    if(id==='cancel') {editing=false;return waiting()}
    if(id==='manual') return manual();
    if(id==='check') return transport.recheck();
    if(id==='yes'||id==='no') return action('consent',{accept:id==='yes'});
    action(id);
  }
  function render(next,translate) {
    if(v?.phase!==next.phase || v?.game!==next.game) pending=editing=false;
    v=next;
    t=translate;
    screen.onclick=click;
    if(v.phase==='waiting') {
      if(v.rejoin) return recover();
      screen.innerHTML=`<section class="center">${brand}<h2>${t(v.displayOnline?'inProgress':'tvAway')}</h2>
        <p>${t('waitLobby')}</p>${button('manual',t('cancel'),'back')}</section>`;
    } else if(v.phase==='join' && !v.open) screen.innerHTML=full();
    else if(v.phase==='join'||editing) {
      if(choice===undefined) {
        choice=ids.find(id=>!owner(id));
        theme=group(choice);
      }
      picker();
    } else waiting();
  }
  return {render,end,destroy,
    unlock(saved) {
      pending=false;
      if(saved) editing=false;
      else if(find('.picker')) refresh();
    }
  };
}
