import {roomLabel} from './televisions.js';
import {roster,playerCard,panel,iconButton} from './ui.js';
const trigger='[data-act=matchPlayers],[data-act=roster],[data-act=seats]';
const people=`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8m2 2q4 1 4 7"/></svg>`;

export function playerControls(v,t) {
  const occupancy=v.players.length+' / '+v.capacity;
  const players=t('players')+' '+occupancy;
  if(!v.match)return iconButton('roster',people+occupancy,players);
  const {code,requests}=v.playerControls;
  const count=requests?.length??0;
  const label=count?players+' · '+t('seatRequests',{count}):players;
  return (code?`<div class="return-code"><span>${t('code')}<small>${location.host}/join</small></span>
    <b>${code.slice(0,3)} ${code.slice(3)}</b></div>`:'')+
    iconButton('matchPlayers',people+occupancy+(count?'<b>'+count+'</b>':''),label);
}

export function matchPlayers({screen,avatar,button,action,controllers,nav,t,markSpeakers}) {
  const root=document.createElement('div');
  root.className='tv-shade match-players';
  root.hidden=true;
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-labelledby','players-title');
  document.body.append(root);
  let v;
  function role(p){
    const e=v.setup?.entries?.find(e=>e.id===p.id);
    return e&&controllers[v.game].seat?.(e,t);
  }
  function render() {
    const {requests}=v.playerControls;
    const scroll=root.firstElementChild?.scrollTop??0;
    const list=roster(v,t,avatar,(p,face)=>{
      const status=t(p.online?'online':'offline');
      const assigned=roomLabel(v.rooms.find(d=>d.number===p.room),v,t);
      const decisions=(requests??[]).filter(r=>r.player===p.id).map(r=>
        '<div class="seat-request"><strong>'+r.number+'</strong>'+button('allow-'+r.id,t('allowSeat'),'primary')+
        button('deny-'+r.id,t('denySeat'))+'</div>').join('');
      const seat=role(p);
      const toggle=!v.match&&seat&&v.host?button('role-'+p.id,seat.label,'role',!seat.allowed):'';
      const info=seat?.status;
      return playerCard(p,face,'<small>'+status+' · '+assigned+'</small>'+(info?'<small>'+info+'</small>':''),
        toggle+(v.host?button('kick-'+p.id,t('removePlayer')):''))+decisions;
    });
    const heading='<header><h2 id="players-title">'+t('players')+' · '+v.players.length+'</h2>'+
      iconButton('back','×',t('close'))+'</header>';
    root.innerHTML=panel(heading+(requests?.length?'<p>'+t('checkNumber')+'</p>':'')+
      (list||'<p>'+t('waiting')+'</p>'),'televisions scroll roster');
    root.firstElementChild.scrollTop=scroll;
    for(const p of v.players) {
      const row=root.querySelector('[data-player="'+p.id+'"]');
      row.querySelector('[data-act^=kick-]')?.setAttribute('aria-label',t('removeNamedPlayer',p));
      if(!v.host){row.id='member-'+p.id;row.tabIndex=0;}
    }
    markSpeakers();
  }
  screen.addEventListener('click',e=>{
    const opener=e.target.closest(trigger);
    if(!opener) return;
    render();
    nav.openPanel({root,trigger:'[data-act="'+opener.dataset.act+'"]',
      initial:v.playerControls.requests?.length?'[data-act^="allow-"]':'[data-act=back]',
      onClose:()=>root.replaceChildren()});
  });
  root.onclick=e=>{
    const cmd=e.target.closest('button')?.dataset.act;
    if(e.target===root || cmd==='back') return nav.closePanel();
    if(!cmd || !v.host) return;
    const {match,rosterRev,playerControls,rev}=v;
    if(cmd.startsWith('role-')){
      const p=v.players.find(p=>'role-'+p.id===cmd);
      return action('configure',{input:role(p).input});
    }
    if(cmd.startsWith('kick-')) {
      const p=v.players.find(p=>'kick-'+p.id===cmd);
      const message=t('confirmRemovePlayer',{name:p.name,n:p.room})+(playerControls.endsFor.includes(p.id)?' '+t('endSmallMatch'):'');
      return nav.confirmAction(message,t('cancel'),t('removePlayer'),
        ()=>action('removePlayer',{match,rosterRev,rev,player:p.id}));
    }
    const request=playerControls.requests.find(r=>cmd==='allow-'+r.id || cmd==='deny-'+r.id);
    const decide=accept=>action('decideSeat',{match,request:request.id,accept});
    if(cmd.startsWith('deny-')) return decide(false);
    const player=v.players.find(p=>p.id===request.player);
    nav.confirmAction(t('confirmSeat',{name:player.name,number:request.number}),t('cancel'),t('allowSeat'),()=>decide(true));
  };
  return next=>{
    const changed=!root.hidden && (JSON.stringify(v.players)!==JSON.stringify(next.players) ||
      JSON.stringify(v.setup)!==JSON.stringify(next.setup)||JSON.stringify(v.playerControls)!==JSON.stringify(next.playerControls) || JSON.stringify(v.rooms)!==JSON.stringify(next.rooms)||v.locale!==next.locale||v.localRoom!==next.localRoom||v.host!==next.host);
    v=next;
    if(changed) {
      render();
      nav.refresh();
    }
  };
}
