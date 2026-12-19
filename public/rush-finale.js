import {icon,awardIcon} from './rush-icons.js';

const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const unique=items=>[...new Set(items)];
const crown=`<svg viewBox="0 0 64 44" class="crown" aria-hidden="true"><path fill="currentColor" d="m6 9 14 13L32 4l12 18L58 9l-5 27H11zM11 39h42v4H11z"/>
  <g fill="#fff1ac"><circle cx="5" cy="8" r="4"/><circle cx="59" cy="8" r="4"/><circle cx="32" cy="4" r="4"/></g></svg>`;

const branch=`<svg class="laurel" aria-hidden="true" viewBox="0 0 50 108" fill="currentColor">
  <path d="M48 106Q-4 81 15 18Q1 79 48 103Z"/>
  ${[0,1,2,3,4,5].map((n)=>`<path transform="translate(${[14,11,10,14,21,32][n]} ${25+n*14}) rotate(${n*13-17})"
    d="M0 1Q-12-9-7-20Q2-13 0 1M2 2Q2-12 14-17Q11-4 2 2"/>`).join('')}</svg>`;
const crest=content=>`<div class="crest">${branch}<div>${content}</div>${branch}</div>`;
const scene=`<div class="scenery" aria-hidden="true"><div class="lights"></div><div class="floor"></div></div>
  <div class="wings" aria-hidden="true"></div><div class="valance" aria-hidden="true"></div>`;

function stars(backdrop) {
  for(let i=0;i<26;i++) {
    const star=document.createElement('i');
    star.style.left=(10+i*51%81)+'%';
    star.style.top=(13+i*17%49)+'%';
    star.style.setProperty('--n',i%7);
    backdrop.append(star);
  }
}

export function finaleUI({screen,t,button,avatar,phone,displaySend,cue,silence}) {
  const label=(key,values)=>t('rush.'+key,values);
  const find=s=>screen.querySelector(s);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let v,frame,chime,last,personalPage='standings';
  const who=id=>v.roster.find(p=>p.id===id);
  const name=id=>safe(who(id).name);
  const face=id=>avatar(who(id).avatar);
  const names=ids=>safe(new Intl.ListFormat(v.locale).format(ids.map(id=>who(id).name)));
  const time=ms=>label('saveTime',{seconds:(ms/1000).toLocaleString(v.locale,{minimumFractionDigits:2,maximumFractionDigits:3})});
  const title=key=>label('award_'+key);
  const plus=(n,awards=[])=>`<b class="prize">${awards.map(({key})=>
    `<span class="earned" title="${title(key)}">${awardIcon(key)}<span class="sr-only">${title(key)} </span></span>`).join('')}+${n}</b>`;
  const category=key=>`<span class="category">${icon(key)}${label(key)}</span>`;
  const movement=n=>`<strong class="movement ${n>0?'up':n<0?'down':''}" aria-label="${
    label(n>0?'positionChange':n<0?'positionDown':'equalPosition',{n:Math.abs(n)})}">${n>0?'↑ '+n:n<0?'↓ '+(-n):'–'}</strong>`;
  const heading=text=>`<h1 class="show-title">${text}</h1>`;
  function proof(key,e,short=false) {
    const metric=label('proof_'+key,{...e,n:e.value,time:time(e.value)});
    const detail=[e.word && safe(e.word),e.category && category(e.category),e.letter,
      e.times?.map(time).join(' / '),e.round && label('lettersTile',{n:e.round})].filter(Boolean);
    if(e.categories && !short) detail.push(e.categories.map(category).join(' · '));
    return `<strong>${metric}</strong>${detail.length?`<small>${detail.join(' · ')}</small>`:''}`;
  }
  function podium(rows,final=false,landing) {
    return `<div class="podium">${[2,1,3].map(rank=>{
      const seats=rows.filter(p=>p.rank===rank);
      return `<div class="step level-${rank} ${rank===landing?'landing':''}" data-size="${seats.length}">
        <div class="occupants">${seats.map(p=>`<div class="honouree" data-id="${p.id}">${final && rank===1 && p.score?crown:''}
          ${face(p.id)}<strong>${name(p.id)}</strong></div>`).join('')}</div>
        <div class="plinth"><span>${rank}</span>${seats.length?`<b>${seats[0].score}</b>`:''}</div>
      </div>`;
    }).join('')}</div>`;
  }


  const pageCount=()=>v.pages>1?`<div class="page-count">${v.pageNumber} / ${v.pages}</div>`:'';
  function metrics(s) {
    return v.settings.mode==='rush'?[['wins',s.success,icon('trophy')]]:[
      ['success',s.success,awardIcon('perfect')],['firstLabel',s.firsts,awardIcon('firsts')],
      ['unique',s.unique,awardIcon('uniqueWords')],['soleLabel',s.sole,awardIcon('lone')]];
  }
  function profiles() {
    return heading(label('matchStats'))+`<div class="profiles">${v.stats.map(s=>`<article>
      <div class="cameo">${face(s.id)}</div><h2>${name(s.id)}</h2>
      <div class="metrics">${metrics(s).map(([key,n,art])=>`<div>${art}<span>${label(key)}</span><b>${n}</b></div>`).join('')}</div>
      ${s.partners.length?`<small>${label('partnersLabel')}</small><div class="matches">${s.partners.map(p=>
        `<span><span class="sr-only">${name(p.id)}</span>${face(p.id)} ×${p.count}</span>`).join('')}</div>`:''}
      </article>`).join('')}</div>`+pageCount();
  }
  function collection() {
    return heading(label('browseAwards'))+`<div class="collection">${v.collection.map(a=>{
      const people=unique(a.leaders.flatMap(l=>l.ids));
      return `<article>${crest(awardIcon(a.key))}<h2>${title(a.key)}</h2>
        <div class="recipients">${people.map(face).join('')}</div>
        <strong>${names(people)}</strong><div class="proof">${proof(a.key,a.leaders[0],true)}</div></article>`;
    }).join('')}</div>`+pageCount();
  }
  function seats(rows,landing) {
    return `<div class="lower-places">${rows.filter(p=>p.rank>3).map(p=>
      `<div data-id="${p.id}" class="${p.rank===landing?'landing':''}"><span>${p.rank}</span>${face(p.id)}<strong>${name(p.id)}</strong><b>${p.score}</b></div>`).join('')}</div>
      ${podium(rows,false,landing)}`;
  }
  function podiumChange() {
    return heading(label('podiumChange'))+`<div class="placing prior" aria-hidden="true" hidden>${seats(v.before)}</div>
      <div class="placing revised">${seats(v.ranking)}</div>
      <div class="decisions">${v.decisions.map(a=>`<div>${awardIcon(a.key)}${title(a.key)}
        ${unique(a.leaders.flatMap(l=>l.ids)).map(face).join('')}</div>`).join('')}</div>`;
  }

  function places() {
    const {beat,rank,revealed}=v,land=beat==='reveal',count=beat==='count';
    const onStage=land?revealed.filter(p=>p.rank===rank):[];
    const announced=land?label('landed',{n:rank,names:names(onStage.map(p=>p.id)),score:onStage[0].score}):'';
    const rankText=rank && label('rankNumber',{n:rank});
    return `${heading(label(beat==='intro'?'ceremony':'beforeBonus'))}
      <div class="placing">
        <div class="rank-portal">
          ${v.letters?`<div class="match-letters">${beat==='intro'?crest(icon('trophy')):''}
            <strong>${label('length',{count:v.total})}</strong>
            <div>${v.letters.map(letter=>`<span class="rush-tile">${safe(letter)}</span>`).join('')}</div></div>`:''}
          ${land?`<div class="arriving ${onStage.length>4?'many':''}">
            <div class="calling">${rankText}<b>${onStage[0].score}</b></div>
            <div class="cast">${onStage.map(p=>`<div class="soloist" data-id="${p.id}">
              <div class="cameo">${face(p.id)}</div><strong>${name(p.id)}</strong></div>`).join('')}</div>
          </div>`:''}
          ${beat==='podium'?'':'<div class="drapes" aria-hidden="true"><i></i><i></i></div>'}
          ${count?`<div class="mystery">${crest(`<b class="counter" aria-hidden="true">${v.target}</b>`)}
            <div class="rank-label">${rankText}</div></div>`:''}
        </div>
        ${beat==='intro'?'':seats(revealed,land?rank:undefined)}
      </div><div class="sr-only" role="status">${announced}</div>`;
  }

  function awardBadge(a) {
    return `<span class="ribbon ${a.points||a.bonus?'paid':''}">${label(a.points?'awardBonus':a.bonus?'prize':a.shared?'sharedAward':'ribbon')}${a.points?' +'+a.points:''}</span>`;
  }
  function spotlight() {
    const a=v.award,people=unique(a.leaders.flatMap(l=>l.ids)),e=a.leaders[0];
    const twins=a.key==='twins';
    return `${heading(label('highlights'))}<article class="feature ${twins?'paired':''}" data-award="${a.key}">
      <div class="citation">${crest(awardIcon(a.key))}<div>${awardBadge(a)}<h2>${title(a.key)}</h2></div></div>
      <div class="spot-portraits ${people.length>4?'many':''}">${people.map(id=>`<div>${face(id)}
        <strong>${name(id)}</strong></div>`).join('')}</div>
      <div class="proof">${proof(a.key,e,true)}</div>
      ${twins && !a.shared?`<div class="spellings">${e.samples.map(s=>`<div><span>${safe(s.typed[0])}</span>
          <span>${safe(s.typed[1])}</span><b>${safe(s.word)}</b></div>`).join('')}</div>`:''}
      ${e.partners?`<div class="companions">${e.partners.map(face).join('')}</div>`:''}
    </article>`;
  }

  function ledger(rows,stage=false) {
    const settled=!stage || v.beat==='move';
    return `<div class="ledger ${stage?'wide':''}">
      <div class="columns"><span>#</span><span>${label('player')}</span>
        <span>${label('before')}</span><span>${label('awardBonus')}</span><span>${label('after')}</span><span>${label('delta')}</span></div>
      ${rows.map(p=>`<div class="ledger-row ${p.id===v.self?'me':''}" data-id="${p.id}">
        <strong>${p.rank}</strong><span>${face(p.id)}<strong>${name(p.id)}</strong></span>
        <span>${settled?p.before:p.score}</span><div class="tiles">
          ${stage && p.bonuses.length?p.bonuses.map(b=>plus(b.points,[b])).join(''):plus(p.bonus,phone?[]:p.bonuses)}</div>
        <b class="final-value">${p.score}</b>${settled?movement(p.movement):'<span>·</span>'}</div>`).join('')}
    </div>`;
  }
  function addScores() {
    const paid=v.breakdown.some(p=>p.bonus);
    return heading(label(paid?'awardBonus':'noBonus'))+ledger(v.ranking??v.breakdown,true);
  }
  function awardRows(awards,remote) {
    return awards.flatMap(a=>a.leaders.map((e,i)=>`<article class="award-entry" ${remote?`tabindex="0" id="award-${a.key}-${i}"`:''}>
      <header><span class="seal">${awardIcon(a.key)}</span><strong>${title(a.key)}</strong>${awardBadge(a)}</header>
      <div class="recipients">${e.ids.map(face).join('')} <span>${names(e.ids)}</span></div>
      <div class="evidence">${proof(a.key,e)}</div>
      ${e.samples?`<small>${e.samples.map(s=>safe(s.typed.join(' + ')+' → '+s.word)).join(' · ')}</small>`:''}
      ${e.partners?`<div class="companions">${e.partners.map(face).join('')} ${names(e.partners)}</div>`:''}
    </article>`)).join('')||`<p>${label('noHighlights')}</p>`;
  }
  function personalStats() {
    return v.stats.map(s=>`<article class="player-stats" ${v.host?`tabindex="0" id="stats-${s.id}"`:''}>
      <header>${face(s.id)}<strong>${name(s.id)}</strong></header>
      <div>${metrics(s).map(([k,n,art])=>`<span>${art}${label(k)} <b>${n}</b></span>`).join(' · ')}</div>
      ${s.partners.length?`<small>${label('partnersLabel')}</small><div class="companions">${s.partners.map(p=>
        `<span>${face(p.id)} ${name(p.id)} × ${p.count}</span>`).join('')}</div>`:''}
      </article>`).join('');
  }

  function ending() {
    const best=v.ranking[0],tied=v.ranking[1].rank===1;
    const headline=!best.score?label('noPoints'):tied?label('tie'):label('win',{name:name(best.id)});
    const story=!best.score?'noScore':tied?'sharedLead':best.rank+best.movement>1?'newLeader':'defended';
    const page=phone?personalPage:v.page;
    const self=phone && v.ranking.find(p=>p.id===v.self);
    const tabs=phone || v.host?`<nav class="results-tabs">${[['standings','standings'],['awards','browseAwards'],['stats',phone?'individual':'matchStats']]
      .map(([id,key])=>button('results-'+id,label(key),page===id?'selected':'')).join('')}</nav>`:'';
    const summary=phone?`<div class="my-score">${face(self.id)}<strong>${name(self.id)} · ${label('yourPlace',{n:self.rank})}</strong>
      <div>${self.before} + ${self.bonus} = <b>${self.score}</b> ${movement(self.movement)}</div>
      ${self.bonuses.map(b=>`<small>${awardIcon(b.key)}${title(b.key)} +${b.points}</small>`).join('')}</div>`:podium(v.ranking,true);
    const content=page==='standings'?`<div class="winners"><div class="victory">
      <strong>${label(story)}</strong><h2>${headline}</h2>${summary}</div>${ledger(v.ranking)}</div>`:
      `<div class="scroll results-list">${page==='stats'?personalStats():''}${awardRows(v.awards,!phone)}</div>`;
    return `${heading(label(page==='standings'?'final':page==='awards'?'browseAwards':'matchStats'))}${tabs}${content}
      ${v.host?`<nav class="results-actions">${button('start',t('again'),'primary',!v.canStart)}${button('lobby',t('lobby'))}${button('games',t('games'))}</nav>`:''}`;
  }

  function phoneShow() {
    return `<div class="personal-show scroll">${heading(label('ceremony'))}
      ${v.spot?`<div class="my-score">${face(v.self)}<strong>${label('yourPlace',{n:v.spot.rank})}</strong>
        <span>${label('before')} · <b>${v.spot.score}</b></span></div>`:''}
      ${v.stats?.length?personalStats():''}<p>${t('watch')}</p>${v.shown.length?awardRows(v.shown,false):''}</div>`;
  }

  function draw() {
    const final=v.phase==='scores';
    const content=final?ending():phone?phoneShow():v.stats?profiles():v.collection?collection():
      v.beat==='change'?podiumChange():v.award?spotlight():v.beat==='highlights'?
      `<h1 class="interlude">${crest(icon('unique'))}${label('highlights')}</h1>`:v.breakdown?addScores():places();
    const section=document.createElement('section');
    section.className='rush finale '+(phone?'pocket scroll ':'')+(final?'scores rush-scores':'');
    section.dataset.phase=v.phase;
    section.dataset.beat=v.beat??'final';
    if(v.rank) section.dataset.rank=v.rank;
    if(!final) {
      section.style.setProperty('--seek',-v.elapsed+'ms');
      section.style.setProperty('--duration',v.duration+'ms');
    }
    section.innerHTML=(phone?'':scene)+content+(!final && v.host?button('skipFinale',label('skip'),'skip-show'):'');
    if(!phone) stars(section.querySelector('.scenery'));
    section.onclick=e=>{
      const id=e.target.closest('button')?.dataset.act;
      if(!id || (id!=='skipFinale' && !id.startsWith('results-'))) return;
      e.stopPropagation();
      if(id==='skipFinale') return displaySend({type:id});
      const page=id.slice(8);
      if(phone) {
        personalPage=page;
        draw();
      } else displaySend({type:'resultsPage',page});
    };
    const previous=find('.rush-review');
    screen.replaceChildren(section);
    if(previous && !phone && v.beat==='intro' && !motion.matches) {
      previous.inert=true;
      previous.classList.add('outgoing');
      section.append(previous);
      previous.animate([{opacity:1},{opacity:0}],400).onfinish=()=>previous.remove();
    }
  }


  // Measure both portraits before animating. Tied players each land in their own seat.
  function entrance() {
    const options={duration:v.duration,delay:-v.elapsed,fill:'both'};
    const ease='cubic-bezier(.24,.75,.25,1)';
    for(const el of screen.querySelectorAll('.soloist')) {
      const seat=find(`.landing [data-id="${el.dataset.id}"],.landing[data-id="${el.dataset.id}"]`);
      const a=el.querySelector('.portrait').getBoundingClientRect(),b=seat.querySelector('.portrait').getBoundingClientRect();
      const dx=b.left-a.left+(b.width-a.width)/2,dy=b.top-a.top+(b.height-a.height)/2;
      el.querySelector('.cameo').animate([
        {transform:'translateY(25%) scale(.56)',opacity:0,offset:.03,easing:ease},
        {transform:'scale(1.08)',opacity:1,offset:.31},
        {transform:'none',offset:.44},
        {transform:'none',offset:.76,easing:ease},
        {transform:`translate(${dx}px,${dy}px) scale(${b.width/a.width})`,opacity:1,offset:.96},
        {transform:`translate(${dx}px,${dy}px) scale(${b.width/a.width})`,opacity:0}
      ],options);
    }
    find('.landing').animate([{opacity:0},{opacity:0,offset:.92},{opacity:1}],options);
  }


  function swapPlaces() {
    const options={duration:v.duration,delay:-v.elapsed,fill:'both'};
    const prior=find('.prior'),revised=find('.revised');
    prior.hidden=false;
    // Both layouts use the server ranks, including tied ranks and moves from below third.
    for(const player of v.ranking) {
      const selector=`[data-id="${player.id}"] .portrait`;
      const a=prior.querySelector(selector).getBoundingClientRect();
      const to=revised.querySelector(selector),b=to.getBoundingClientRect();
      const x=a.left-b.left+(a.width-b.width)/2,y=a.top-b.top+(a.height-b.height)/2;
      const from=`translate(${x}px,${y}px) scale(${a.width/b.width})`;
      to.animate([{transform:from},{transform:from,offset:.18,easing:'ease-in-out'},
        {transform:`translate(${x*.5}px,${y*.5-(player.movement>0?b.height:0)}px) scale(${player.movement>0?1.2:1})`,offset:.41,easing:'ease-in-out'},
        {transform:'none',offset:.65},{transform:'none'}],options);
    }
    prior.animate([{opacity:1},{opacity:1,offset:.17},{opacity:0,offset:.24},{opacity:0}],options);
    for(const el of revised.querySelectorAll('.plinth,.lower-places>div,.honouree strong')) {
      el.animate([{opacity:0},{opacity:0,offset:.17},{opacity:1,offset:.36},{opacity:1}],options);
    }
  }

  function animate(clip) {
    const start=performance.now()-v.elapsed;
    if(v.beat==='count' && v.target) {
      const counter=find('.counter');
      let previous=-1;
      const tick=()=>{
        const elapsed=performance.now()-start;
        const f=Math.min(1,elapsed/v.countMs);
        const value=Math.floor(v.target*(1-(1-f)**2));
        if(!motion.matches) counter.textContent=value;
        if(f<1 && clip && elapsed<v.countMs-85 && value!==previous) cue('tick');
        previous=value;
        if(f<1) frame=requestAnimationFrame(tick);
      };
      tick();
    } else if(v.beat==='award') {
      if(clip) cue(v.award.key==='twins'?'twins':v.award.bonus?'bonus':'shared');
      const samples=[...screen.querySelectorAll('.spellings>div')];
      if(samples.length) {
        const length=v.duration/samples.length;
        for(const [i,el] of samples.entries()) {
          if(motion.matches) {
            el.lastElementChild.hidden=false;
            el.classList.add('still');
            continue;
          }
          const options={duration:length,delay:length*i-v.elapsed,fill:'both'};
          el.animate([{opacity:0},{opacity:1,offset:.08},{opacity:1,offset:.94},{opacity:0}],options);
          [...el.children].forEach((tile,j)=>tile.animate(j===2?
            [{opacity:0,transform:'rotateX(90deg)',offset:.42},{opacity:1,transform:'none',offset:.58},{opacity:1}]:
            [{opacity:1},{opacity:1,offset:.35},{opacity:0,transform:'translateX('+(j?'-':'')+'50%)',offset:.5},{opacity:0}],options));
        }
      }
    } else if(v.beat==='change') {
      if(!motion.matches) swapPlaces();
      if(clip) chime=setTimeout(()=>cue('land'),Math.max(0,v.duration*.63-v.elapsed));
    } else if(v.beat==='add') {
      if(clip) cue('rise');
      const targets=[...screen.querySelectorAll('.final-value')];
      const roll=()=>{
        const f=motion.matches?1:Math.min(1,(performance.now()-start)/v.duration);
        targets.forEach((el,i)=>{
          const row=v.breakdown[i];
          el.textContent=row.score+Math.round(row.bonus*f);
        });
        if(f<1) frame=requestAnimationFrame(roll);
      };
      roll();
    } else if(v.beat==='move' && !motion.matches) {
      const rows=[...screen.querySelectorAll('.ledger-row')];
      rows.forEach((el,i)=>{
        const from=v.breakdown.findIndex(r=>r.id===el.dataset.id);
        const dy=rows[from].offsetTop-el.offsetTop;
        if(dy) el.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],
          {duration:v.duration,delay:-v.elapsed,easing:'cubic-bezier(.2,.85,.25,1)'});
      });
    } else if(v.beat==='reveal') {
      if(!motion.matches) entrance();
      if(clip) chime=setTimeout(()=>cue('land'),Math.max(0,740-v.elapsed));
    }
  }
  function celebrate() {
    if(phone || !v.ranking[0].score) return;
    cue('crown');
    if(motion.matches) return;
    const stage=find('.finale');
    for(let i=0;i<48;i++) {
      const star=document.createElement('i');
      star.className='celebrate';
      star.style.left=(i*37%100)+'%';
      stage.append(star);
      star.animate([{transform:'translateY(-2vh)'},{transform:'translateY(102vh) rotate(600deg)'}],
        {duration:1850+i%7*210,delay:i%9*95,easing:'ease-in'}).onfinish=()=>star.remove();
    }
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(chime);
    last=undefined;
    silence();
  }
  function render(next,live) {
    const key=next.phase==='scores'?JSON.stringify([next.phase,next.page,next.canStart]):next.revision;
    if(key===last) return;
    stop();
    v=next;
    last=key;
    draw();
    if(v.phase==='scores') {
      if(live) celebrate();
    } else if(!phone) animate(live && v.elapsed<450);
  }
  // Scrolled cards can overlap the tabs in layout coordinates. Follow logical rows instead.
  function navigation(view) {
    return {
      initial:view.host?'.scores [data-act=start]:enabled, .scores [data-act=lobby]':'[data-act=tvs]',
      rows(items) {
        const section=selector=>items.filter(el=>el.closest(selector));
        return [section('.matchbar'),section('.results-tabs'),...section('.results-list').map(el=>[el]),
          section('.results-actions')].filter(row=>row.length);
      }
    };
  }
  return {render,stop,navigation};
}
