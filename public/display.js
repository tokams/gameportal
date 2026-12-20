import {playerControls} from './match-players.js';
import {edits} from './settings.js';
import {change,panel,detail,preview} from './lobby.js';
import {symbol} from './lobby-icons.js';
import {cover} from './covers.js';
import {lines} from './navigation.js';
import {privacyArticle,privacyPath} from './privacy.js';
import {tvControls} from './televisions.js';

const glyph=path=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
const gear=glyph('M9 1h6l.5 2.2 2 .9 2-1.1 3 4-1.8 1.8.6 2.1L24 12l-1 5-2.6-.2-1.4 2 .8 2.3-4.8 2.2-1.1-2-3.1.1-1.2 2-5-2 .9-2.6L4 17l-2.6.2L0 12l2.7-1 .5-2L1.4 7l3.1-4 2 1 2-.7zM6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0');
const lock=glyph('M5 10V8a7 7 0 0 1 14 0v2q3 0 3 3v7q0 3-3 3H5q-3 0-3-3v-7q0-3 3-3m2.5 0h9V8a4.5 4.5 0 0 0-9 0zM10 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0');
const scan=glyph('M1 1h9v9H1zm2 2v5h5V3zm11-2h9v9h-9zm2 2v5h5V3zM1 14h9v9H1zm2 2v5h5v-5zm11-2h4v4h-4zm6 0h3v6h-3zm-6 6h4v3h-4zm6 1h3v2h-3z');
const digits=v=>`<b class="game-code">${v.code.slice(0,3)} ${v.code.slice(3)}</b>`;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

function placePlayers(container,v,previous,t,avatar,left) {
  const motion=!reduced() && previous?.phase===v.phase && previous.game===v.game;
  for(const el of container.querySelectorAll('.seat')) {
    if(v.players.some(p=>p.id===el.dataset.id)) continue;
    if(!motion) el.remove();
    else if(!el.classList.contains('leaving')) {
      el.classList.add('leaving');
      el.animate({opacity:0},200).onfinish=()=>el.remove();
    }
  }
  const stagger=[0,0];
  for(const [i,p] of v.players.entries()) {
    let el=container.querySelector(`[data-id="${p.id}"]`);
    const fresh=!el;
    if(fresh) {
      el=document.createElement('div');
      el.dataset.id=p.id;
      el.className='seat spot'+p.slot;
      container.append(el);
    }
    const row=Math.floor(i/4),size=Math.min(4,v.players.length-row*4);
    const x=v.game?(left?232:1368)+(i%4-(size-1)/2)*91:
      800+(i%2?1:-1)*[352,518,345,525][Math.floor(i/2)];
    const y=v.game?(v.players.length>4?159+row*99:218):[494,578,696,755][Math.floor(i/2)];
    el.style.setProperty('--x',x+'px');
    el.style.setProperty('--y',y+'px');
    el.title=p.name;
    el.classList.toggle('away',!p.online);
    if(!el.querySelector('.a'+p.avatar) || el.lang!==v.locale || el.dataset.online!==String(p.online)) {
      el.lang=v.locale;
      el.dataset.online=p.online;
      el.innerHTML=`${avatar(p.avatar)}<strong>${p.name}</strong>${p.online?'':`<small>${t('away')}</small>`}`;
    }
    if(v.game || !motion || !fresh || previous.players.some(old=>old.id===p.id)) continue;
    const delay=stagger[p.slot%2]++*100;
    const a=el.getBoundingClientRect();
    const rim=container.parentElement.querySelector('.gate').getBoundingClientRect();
    const dx=(p.slot%2?rim.right:rim.left)-a.left-a.width/2;
    const dy=rim.top+rim.height*.46-a.top-el.firstElementChild.offsetHeight/2;
    const point=document.createElement('i');
    el.append(point);
    point.style.transform=`translate(${dx}px,${dy}px)`;
    point.animate([{opacity:0},{opacity:1},{opacity:0}],{delay,duration:350,fill:'both'}).onfinish=()=>point.remove();
    el.firstElementChild.animate([
      {opacity:0,transform:`translate(${dx}px,${dy}px) scale(.88)`},
      {opacity:1,transform:`translate(${dx*.95}px,${dy*.95}px) scale(.88)`,offset:.11},
      {opacity:1,transform:`translate(${dx*.4}px,${dy*.4-a.height*.22}px) scale(.96)`,offset:.5},
      {opacity:1,transform:'none'}
    ],{delay:delay+100,duration:750,fill:'backwards',easing:'ease-out'});
    el.querySelector('strong').animate([{opacity:0},{opacity:1}],{delay:delay+600,duration:250,fill:'backwards'});
  }
}

export function display({screen,brand,button,avatar,controllers,action,speaker,joinOther,nav,invitation,message}) {
  let v,t,dialog,selected,fromLarge=false,restore,draft,spec,art,layout,controls,editorMarkup;
  let left=localStorage.getItem('gameportal.portal')==='left';
  let leaving=false,moving=false,modal=false;
  const pending=edits(action,()=>{leaving=false;message('lobbyRejected');});
  function games(){
    if(pending.saving)leaving=true;
    else action('games');
  }
  const find=sel=>screen.querySelector(sel);
  const readingPane=()=>find('.privacy-reader .scroll');
  const act=id=>find(`[data-act="${id}"]`);
  const close=()=>button('back','×','close');
  const canScan=()=>!!v?.link;
  function header() {
    return `<header class="top"><div id="language" role="group" aria-label="${t('language')}">${['en','pl'].map(l=>
      `<button data-act="lang-${l}" aria-label="${t(l)}" aria-pressed="${v.locale===l}">${l.toUpperCase()}</button>`).join('')}</div>
      ${brand}<nav><span class="utilities"></span>
      ${button('gear',gear)}</nav></header>`;
  }
  function shelf() {
    return `<h2 class="eyebrow">${t('choose')}</h2><div class="shelf">${v.catalog.map(g=>{
      const label=!g.available?'only':g.min===g.max?'exact':'range';
      return `<button class="card" data-game="${g.id}" ${g.available?'':'disabled'}>
        ${cover(g.namespace)}<span class="caption"><strong>${t(g.namespace+'.title')}</strong>
        <small aria-label="${t(label,{min:g.min,max:g.max,count:g.max})}">${g.available?symbol("users"):lock}${g.min===g.max?g.max:g.min+"–"+g.max}</small></span></button>`;
    }).join('')}</div>`;
  }
  function overlay() {
    if(!dialog) return '';
    if(['rules','categories','advanced'].includes(dialog))return detail(spec,dialog,draft,v,t);
    if(dialog==='privacy') return `<section class="privacy-reader">
      <header>${button('back','‹  '+t('back'))}<small>${t('privacyScroll')}</small></header>
      <div class="scroll">${privacyArticle(t,false)}</div></section>`;
    if(dialog==='gear') {
      const option=(id,key)=>button(id,t(key)+'<span>›</span>');
      const list=
        `${canScan()?button('plain',scan+`<span>${t('plain')}<small>${t('plainInfo')}</small></span><span>›</span>`):''}
        <a data-act="privacy" href="${privacyPath(v.locale)}">${t('privacy')}<span>›</span></a>
        ${option('mirror',left?'lobbyRight':'lobbyLeft')}
        ${v.host?option('other','otherRoom')+option('reset','resetCode')+option('end','end'):''}`;
      return `<aside class="menu scroll"><header><h2>${t('settings')}</h2>${close()}</header>${list}</aside>`;
    }
    const plain=dialog==='plain';
    return `<section class="expanded invite ${plain?'plain':''}">
      <div>${brand}<h1>${t(plain?'joinRoom':'joinGame')}</h1>${plain?'':`<p>${t('scanHelp')}</p>`}
        <a href="${v.link}" target="_blank" rel="noopener">${location.host}/join</a>${digits(v)}
        ${plain?'':button('plain',t('plain'),'primary')}${button('back',t('back'),plain?'':'back')}</div>
      ${plain||v.game?`<img class="plain-qr" alt="${t('scan')}">`:'<div class="aperture"></div>'}</section>`;
  }

  const groupRows=(items,selector)=>[...screen.querySelectorAll(selector)]
    .map(root=>items.filter(el=>root.contains(el))).filter(row=>row.length);
  function roomRows(items) {
    const group=selector=>items.filter(el=>el.matches(selector));
    return [group('.top button'),group('.card'),...groupRows(items,'.tabs,.option-row'),
      group('.launch button'),group('.steps,.retry-art'),group('[data-act=games]')].filter(row=>row.length);
  }

  function shortcut(key){
    const active=document.activeElement;
    if(!['ArrowLeft','ArrowRight'].includes(key))return false;
    const dir=key==='ArrowLeft'?-1:1;
    const step=active.closest('.value-step');
    if(step){
      step.querySelector('[data-dir="'+dir+'"]').click();
      return true;
    }
    const tabs=active.closest('.tabs');
    if(tabs){
      const choices=[...tabs.children];
      const next=choices[(choices.indexOf(active)+dir+choices.length)%choices.length];
      next.focus({preventScroll:true});
      next.click();
      return true;
    }
    return false;
  }

  function navigation(layer) {
    const base=v.host && v.game?1:0;
    const prefer=restore;
    restore=null;
    if(dialog) {
      const reader=readingPane()||find('.rule-text');
      nav.show({
        root:layer,modal:true,name:dialog,depth:base+({plain:fromLarge?2:1,privacy:2}[dialog]??1),back,prefer,
        initial:dialog==='categories'?'[data-choice]:enabled':dialog==='advanced'?'[data-field]':
          '[data-act=plain], .expanded [data-act=back], .detail [data-act=back]',
        rows:lines,
        shortcut(key) {
          if(reader && ['ArrowUp','ArrowDown'].includes(key)) {
            reader.scrollBy(0,(key==='ArrowDown'?1:-1)*reader.clientHeight/2);
            return true;
          }
          return shortcut(key);
        }
      });
      return;
    }
    const card=items=>items.find(el=>el.dataset.game===selected) || items.find(el=>el.dataset.game);
    let initial='[data-act=tvs]';
    if(v.host && v.game){
      initial=v.setup?.focus==='track'?'[data-field=track]':v.canStart?'[data-act=start]':
        spec.mode?'.tabs [aria-pressed=true]':'[data-act=rules]';
    }else if(v.host){
      const last='[data-game="'+selected+'"]:enabled';
      initial=find(last)?last:'.card';
    }
    nav.show({
      root:find('.room'),name:!v.host?'guest':v.game?'lobby':'shelf',depth:base,prefer,initial,
      defer:()=>v.host && find(v.game?'.editor':'.stage').inert,
      rows:roomRows,shortcut,wrap:el=>el.matches('.card'),
      vertical(row) {
        return card(row) || row.find(el=>el.matches('[data-act=tvs],.tabs [aria-pressed=true],[data-act=start]'));
      },
      back:base?games:null
    });
  }

  function mount(){
    screen.innerHTML=`<section class="home"><div class="room">
      ${invitation.landscape}
      ${header()}<div class="stage"></div>
      <section class="lobby"><div class="editor"><div class="setup"></div><div class="launch"></div></div>
        <div class="preview"><div class="art"></div><div class="cue"></div></div>
      </section>
      <div class="seats"></div>
      <button class="steps plaque" data-act="enlarge"></button>
      <button class="gp-back" data-act="games"></button>
      </div><div class="overlay" role="dialog" aria-modal="true" hidden></div></section>`;
    find('.top nav').prepend(speaker);
    find('.home').onclick=click;
    const room=find('.room');
    function transition(e){
      const el=e.target;
      if(e.propertyName==='transform'&&el.matches('.landscape')&&e.type!=='transitionstart'){
        if(el.getAnimations().some(a=>a.transitionProperty==='transform'))return;
        room.classList.remove('moving');
        moving=false;
        if(!screen.contains(room))return;
        if(spec?.deferPreview && v.game)updateGame();
        art?.pause(modal);
      }
      if(e.propertyName!=='opacity'||!el.inert||!el.matches(v.game?'.editor,.gp-back':'.stage'))return;
      if(e.type==='transitioncancel' && Number(getComputedStyle(el).opacity)===0)return;
      el.inert=false;
      if(!el.matches('.gp-back'))nav.refresh();
    }
    for(const name of ['transitionstart','transitionend','transitioncancel'])room.addEventListener(name,transition);
    find('.home').addEventListener('focusin',e=>{
      const game=e.target.dataset.game;
      if(game && v.host && selected!==game) {
        selected=game;
        action('highlight',{game});
      }
    });
    const resize=()=>{
      const scale=Math.min(screen.clientWidth/1600,screen.clientHeight/900);
      const home=find('.home');
      home.style.setProperty('--scale',scale);
      home.style.setProperty('--spare',Math.min(120,screen.clientHeight/scale-900)+'px');
    };
    resize();
    layout=new ResizeObserver(resize);
    layout.observe(screen);
  }
  function updateHeader(){
    const bar=find('.top');
    bar.querySelector('#language').setAttribute('aria-label',t('language'));
    for(const locale of ['en','pl']){
      const el=act('lang-'+locale);
      el.setAttribute('aria-pressed',v.locale===locale);
      el.setAttribute('aria-label',t(locale));
      el.disabled=!v.host;
    }
    act('gear').setAttribute('aria-label',t('settings'));
    act('gear').classList.toggle('open',dialog==='gear');
    const utilities=bar.querySelector('.utilities');
    const html=tvControls(v,t)+playerControls(v,t);
    if(html!==controls){utilities.innerHTML=html;controls=html;}
  }

  function updateShelf(){
    if(!v.catalog)return;
    const stage=find('.stage');
    const initial=stage.querySelectorAll('.card').length!==v.catalog.length;
    if(initial)stage.innerHTML=shelf();
    const translate=initial||stage.lang!==v.locale;
    if(translate){
      stage.lang=v.locale;
      stage.querySelector('h2').textContent=t('choose');
    }
    for(const [i,el] of stage.querySelectorAll('.card').entries()){
      const g=v.catalog[i],count=el.querySelector('small');
      const label=!g.available?'only':g.min===g.max?'exact':'range';
      const changed=el.classList.contains('locked')===g.available;
      el.disabled=!v.host||!g.available;
      el.classList.toggle('locked',!g.available);
      el.classList.toggle('following',!v.host&&g.id===v.highlight);
      if(translate||changed){
        count.setAttribute('aria-label',t(label,{min:g.min,max:g.max,count:g.max}));
        count.innerHTML=(g.available?symbol('users'):lock)+(g.min===g.max?g.max:g.min+'–'+g.max);
      }
      if(translate){
        const title=el.querySelector('strong');
        title.textContent=t(g.namespace+'.title');
        title.style.fontSize='';
      }
    }
    if(translate){
      const widths=[...stage.querySelectorAll('.caption strong')].map(el=>[el,el.clientWidth,el.scrollWidth]);
      for(const [title,width,needed] of widths)if(needed>width)title.style.fontSize=22*width/needed+'px';
    }
    stage.querySelector('.following')?.scrollIntoView({inline:'nearest',block:'nearest'});
  }

  function updateGame(){
    if(!v.game)return;
    const game=controllers[v.game],projected=pending.project(v);
    spec=game.lobby(projected,t);
    const choice=spec.rows.find(f=>f.items);
    if(draft){
      const eligibility=JSON.stringify([v.locale,choice.items.map(i=>[i.id,i.disabled])]);
      if(draft.eligibility && draft.eligibility!==eligibility)draft.changed=true;
      draft.eligibility=eligibility;
      draft.selected=new Set(choice.items.filter(i=>!i.disabled&&draft.selected.has(i.id)).map(i=>i.id));
    }
    const markup=panel(spec,projected,t,pending.saving);
    for(const key of ['setup','launch']){
      if(editorMarkup?.[key]!==markup[key])find('.editor .'+key).innerHTML=markup[key];
    }
    if(editorMarkup?.launch!==markup.launch||editorMarkup.status!==markup.status){
      find('.readiness [role=status] span').textContent=markup.status;
    }
    act('start').disabled=!markup.canStart;
    editorMarkup=markup;
    art??=preview(find('.preview'),game);
    art.pause(modal||moving);
    art.render(projected,t,spec,moving);
  }
  function reveal(room){
    const stage=find('.stage'),editor=find('.editor'),back=act('games');
    stage.inert=!!v.game;
    editor.inert=back.inert=!v.game;
    // Only the incoming controls with a delayed fade wait for transitionstart.
    for(const el of v.game?[editor,back]:[stage]){
      el.inert=Number(getComputedStyle(el).opacity)===0;
    }
    moving=find('.landscape').getAnimations().some(a=>a.transitionProperty==='transform');
    room.classList.toggle('moving',moving);
  }
  function render(next,previous,translate) {
    v=next;t=translate;
    const fresh=!find('.home .room');
    if(fresh)mount();
    const room=find('.room'),layer=find('.overlay');
    const changed=fresh || previous?.game!==v.game;
    if(changed){
      leaving=false;
      dialog=draft=null;
      art?.destroy();art=null;
      if(v.game)selected=v.game;
    }
    pending.receive(v);
    if(leaving&&!pending.saving){
      leaving=false;
      action('games');
    }
    if(!canScan() && (dialog==='plain'||dialog==='enlarge'))dialog=null;
    room.classList.toggle('in',!!v.game);
    const mirrored=room.classList.contains('left')!==left;
    room.classList.toggle('left',left);
    if(changed||mirrored)reveal(room);
    act('games').disabled=!v.host;
    act('games').innerHTML=symbol('back')+t('games');
    updateHeader();
    updateShelf();
    updateGame();
    placePlayers(find('.seats'),v,previous,t,avatar,left);
    const tag=act('enlarge');
    tag.disabled=!canScan();
    tag.innerHTML=canScan()?t('join')+digits(v)+symbol('expand'):symbol('lock')+t(v.players.length>=v.capacity?'full':'closed');
    find('.gate').classList.toggle('closed',!canScan());
    const scroll=layer.querySelector('.scroll')?.scrollTop??0;
    layer.innerHTML=overlay();
    const reader=layer.querySelector('.scroll');
    if(reader)reader.scrollTop=scroll;
    layer.hidden=!dialog;
    room.inert=!!dialog;
    layer.querySelector('.close')?.setAttribute('aria-label',t('close'));
    invitation.show(v,t,find('.expanded')||find('.gate'));
    navigation(layer);
  }
  function back() {
    if(!dialog)return;
    restore=spec?.rows.find(f=>f.open===dialog)?.id??
      {privacy:'privacy',plain:fromLarge?'plain':'gear',enlarge:'enlarge',gear:'gear',rules:'rules'}[dialog];
    dialog=dialog==='privacy'?'gear':dialog==='plain'&&fromLarge?'enlarge':null;
    draft=null;
    render(v,v,t);
  }
  function apply(key,value){
    const game=controllers[v.game];
    if(!v.host)return;
    const multiple=spec.rows.find(f=>f.items);
    if(!v.available && multiple && key!==multiple.key)return message(multiple.error);
    pending.submit(v,game.buildApply(pending.project(v),key,value));
    render(v,v,t);
  }
  function click(e) {
    if(e.target.classList.contains('overlay'))return back();
    const el=e.target.closest('button,a[data-act],.gate');
    if(!el||el.disabled)return;
    if(el.dataset.game)return action('select',{game:el.dataset.game});
    if(el.dataset.field){
      const f=[spec.mode,...spec.rows,...(spec.extra??[])].find(f=>f?.key===el.dataset.field);
      const result=change(f,el);
      if(!result||!v.host)return;
      if(f.command)return action('configure',{input:f.command(result.value,result.dir)});
      return apply(f.key,result.value);
    }
    const id=el.matches('.gate')?'enlarge':el.dataset.act;
    if(el.dataset.choice || id==='all'||id==='clear'){
      const key=el.dataset.choice;
      if(key)draft.selected.has(key)?draft.selected.delete(key):draft.selected.add(key);
      else draft.selected=new Set(id==='all'?spec.rows.find(f=>f.items).items.filter(i=>!i.disabled).map(i=>i.id):[]);
      return render(v,v,t);
    }
    if(!id||id==='roster'||id==='seats'||id==='tvs')return;
    if(id==='apply'){
      const value=[...draft.selected];
      draft=dialog=null;
      const field=spec.rows.find(f=>f.items);
      restore=field.id;
      return apply(field.key,value);
    }
    if(id==='privacy')e.preventDefault();
    if(id==='cancel'||id==='back')return back();
    if(id==='games')return games();
    if(id==='mirror'){
      left=!left;
      localStorage.setItem('gameportal.portal',left?'left':'right');
      return back();
    }
    if(id.startsWith('lang-')) {
      if(v.locale!==id.slice(5))action('language',{locale:id.slice(5)});
      return;
    }
    if(['other','reset','end'].includes(id)) {
      return nav.confirmAction(t({other:'confirmOther',reset:'confirmReset',end:'confirmEnd'}[id]),
        t('cancel'),t({other:'otherRoom',reset:'resetCode',end:'end'}[id]),()=>{
          if(id==='other')return joinOther();
          dialog=null;
          invitation.stop();
          restore='gear';
          action(id);
        });
    }
    if(id==='more'){dialog=null;restore='rules';return apply('rounds',v.players.length);}
    if(id==='categories'){
      const items=spec.rows.find(f=>f.items).items;
      draft={selected:new Set(items.filter(i=>i.checked).map(i=>i.id)),changed:!v.available};
    }
    if(id==='enlarge'&&!canScan())return;
    if(!['plain','enlarge','gear','rules','advanced','categories','privacy'].includes(id))return action(id);
    fromLarge=dialog==='enlarge';
    dialog=id;
    render(v,v,t);
  }
  function release(){
    moving=modal=false;
    art?.destroy();art=null;
    layout?.disconnect();
    editorMarkup=controls=dialog=draft=null;
    pending.clear();
  }
  return {render,
    modal(value){modal=value;art?.pause(modal||moving);},
    reject(){if(pending.saving){pending.reject();render(v,v,t);}},
    identify(id) {
      if(!reduced())find(`.seat[data-id="${id}"] .portrait`)?.animate(
        [{transform:'none'},{transform:'translateY(-22%)'},{transform:'none'}],{duration:540,easing:'ease-in-out'});
    },
    hide(){release();invitation.hide();},
    offline(){
      leaving=false;
      pending.clear();
      art?.pause(true);
      invitation.hide();
      find('.steps')?.replaceChildren();
      find('.overlay')?.replaceChildren();
    },
    clear(){release();invitation.stop();}
  };
}
