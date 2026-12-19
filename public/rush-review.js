// The view owns every award and vote. Only the display's presentation has a timeline.
export function review({screen,t,avatar,send,icon,header,saveTime,cue},initial,live) {
  const phone=initial.role==='player';
  const find=selector=>screen.querySelector(selector);
  const label=(key,values)=>t('rush.'+key,values);
  const prompt='<div class="review-prompt">'+icon(initial.category)+label(initial.category)+' <span class="rush-tile">'+initial.letter+'</span></div>';
  const example=initial.answer && !initial.winner;
  const award=initial.awards?.[0];
  const rows=new Map();
  const list=new Intl.ListFormat(initial.locale);
  let view=initial,pending,timeout,frame;

  function personal(a) {
    return `<article class="receipt">
      <small>${label(a.answer?'validAnswer':'answer')}</small>
      <h2 class="word"></h2>
      ${a.answer?'<p>'+label('typedHeading')+' · <span class="typed"></span></p>':''}
      ${example?'<p>'+label('example')+' · <strong class="example"></strong></p>':''}
      <div class="breakdown ${a.reason}">${icon(a.reason)}${label(a.reason==='duplicate'?'sharedAnswer':a.reason)} <strong>+${a.base}</strong></div>
      ${a.bonus?'<div class="breakdown gold">'+icon('bolt')+label('firstCorrect')+' · '+saveTime(a.elapsed)+'<strong>+'+a.bonus+'</strong></div>':''}
      <div class="sums"><div>${label('earnedThisRound')}<b>+${a.points}</b></div>
        <div>${label('runningTotal')}<strong>${a.score}</strong></div></div>
    </article>`;
  }
  function rush() {
    return `<div class="rush-reveal">${prompt}
      ${example?'<strong>'+label('timeout')+' · '+label('example')+'</strong>':''}
      <h1 class="rush-answer-word ${initial.answer.length>16?'long':''}"></h1>
      ${initial.winner?`<div class="rush-point">${avatar(initial.winnerAvatar)}<span>${initial.winner}</span><b>+1</b></div>`:''}
      ${phone?'':'<div class="rush-standing"></div>'}
    </div>`;
  }
  const progress='<strong class="ready-progress"></strong><span class="waiting-names"></span>';
  if(phone) {
    screen.innerHTML=`<section class="rush rush-mobile rush-review" data-phase="result">
      <div class="scroll">${header(initial)}${award?prompt+personal(award):rush()}</div>
      <footer><div role="status"><b class="confirmed"></b>${progress}</div>
        <div class="vote-track"></div><small class="hint"></small>
        <button type="button" class="vote"></button></footer></section>`;
    if(award) {
      find('.word').textContent=award.answer??award.typed??'—';
      if(award.answer) find('.typed').textContent=award.typed;
      if(example) find('.example').textContent=initial.answer;
    }
    find('.vote').onclick=()=>{
      if(pending) return;
      const ready=view.canContinue || !view.readyIds.includes(view.self);
      pending={ready,eligibility:view.eligibility};
      find('.vote').disabled=true;
      send({type:'roundReady',round:view.round,...pending});
    };
  } else {
    screen.innerHTML=`<section class="rush rush-stage rush-review" data-phase="result">
      ${header(initial)}
      ${award?`<div class="scenes"></div><div class="review-board" hidden>
        <div class="review-title"><h1>${label('roundResults')}</h1>
          ${example?'<span>'+label('example')+' · <b class="example"></b></span>':''}${prompt}</div>
        <table class="awards"><thead><tr>${['reasonHeading','answerHeading','player','typedHeading','roundHeading','total','readyHeading']
          .map(key=>'<th scope="col">'+label(key)+'</th>').join('')}</tr></thead></table></div>`:rush()}
      <footer>${progress}<small>${label('readyOnPhone')}</small></footer></section>`;
    if(award && example) find('.example').textContent=initial.answer;
  }
  if(!award) find('.rush-answer-word').textContent=initial.answer;

  const groups=[];
  if(award && !phone) {
    const shared=new Map();
    for(const a of initial.awards) {
      if(a.reason!=='duplicate') continue;
      if(!shared.has(a.group)) shared.set(a.group,[]);
      shared.get(a.group).push(a);
    }
    groups.push(...shared.values());
    for(const reason of ['unique','only','incorrect','blank'])
      for(const a of initial.awards) if(a.reason===reason) groups.push([a]);
    const table=find('.awards');
    for(const group of groups) {
      const a=group[0];
      const body=table.createTBody();
      body.className=a.reason;
      for(const [i,p] of group.entries()) {
        const row=body.insertRow();
        row.dataset.player=p.id;
        if(!i) {
          const reason=row.insertCell(),word=row.insertCell();
          reason.rowSpan=word.rowSpan=group.length;
          const key={duplicate:'sharedReason',unique:'uniqueReason',incorrect:'wrongReason'}[a.reason]??a.reason;
          reason.innerHTML=icon(a.reason)+label(key);
          word.className='matched';
          word.textContent=a.answer??'—';
        }
        const player=row.insertCell();
        player.className='player';
        player.innerHTML=avatar(p.avatar)+'<span>'+p.name+'</span>'+(p.bonus?'<b>'+icon('bolt')+'+'+p.bonus+'</b>':'');
        const typed=row.insertCell();
        typed.className='typed';
        typed.textContent=p.typed??'—';
        const points=row.insertCell(),total=row.insertCell();
        points.className='points';
        points.textContent='+'+p.points;
        total.className='total';
        total.textContent=p.score;
        rows.set(p.id,{status:row.insertCell(),total,award:p});
      }
    }
  } else if(!phone) {
    for(const p of initial.ranking) {
      const item=document.createElement('div');
      item.classList.toggle('leader',p.name===initial.winner);
      item.innerHTML=avatar(p.avatar)+'<span>'+p.name+'</span><b>'+p.score+'</b><strong></strong>';
      find('.rush-standing').append(item);
      rows.set(p.id,{status:item.lastElementChild});
    }
  }

  function update(next) {
    if(!phone && next.eligibility===view.eligibility && next.readyIds.length>view.readyIds.length) cue('ready');
    view=next;
    const {readyIds,required,canContinue,players}=view;
    const waiting=players.filter(p=>p.online && !readyIds.includes(p.id));
    const names=waiting.length && waiting.length<=4?label('waitingNames',{names:list.format(waiting.map(p=>p.name))}):'';
    find('.ready-progress').textContent=label('readyProgress',{count:readyIds.length,total:required});
    find('.waiting-names').textContent=canContinue?label('rosterChange'):names;
    if(phone) {
      const ready=readyIds.includes(view.self),undo=ready && !canContinue;
      if(pending && (pending.eligibility!==view.eligibility || pending.ready===ready)) pending=undefined;
      const button=find('.vote');
      button.disabled=!!pending;
      button.classList.toggle('primary',!undo);
      button.textContent=label(canContinue?'readyContinue':undo?'undoReady':'roundReady');
      find('.confirmed').textContent=ready?'✓ '+label('readyConfirmed'):'';
      find('.hint').textContent=canContinue || (ready && names)?'':label(view.round===view.total?'lastRoundHint':'waitingHint');
      const track=find('.vote-track');
      while(track.childElementCount>required) track.lastElementChild.remove();
      while(track.childElementCount < required) track.append(document.createElement('i'));
      [...track.children].forEach((el,i)=>el.classList.toggle('on',i<readyIds.length));
    } else for(const p of players) {
      const {status}=rows.get(p.id);
      const ready=readyIds.includes(p.id);
      status.className='vote-status'+(!p.online?' offline':ready?' voted':'');
      status.textContent=!p.online?label('offlineSeat'):ready?'✓':'○';
      status.setAttribute('aria-label',p.online?label(ready?'seatReady':'seatWaiting',p):label('offlineSeat'));
    }
  }

  function cards(sets,shared) {
    const scene=find('.scenes');
    const title=shared?label('sameWord'):label('uniquesTitle',{count:sets.length});
    const cols=shared?Math.min(2,sets.length):Math.min(4,sets.length);
    scene.innerHTML=prompt+'<h1>'+title+'</h1><div class="reveal-cards"></div>';
    const grid=find('.reveal-cards');
    grid.style.setProperty('--cols',cols);
    grid.classList.toggle('double',sets.length>cols);
    for(const group of sets) {
      const card=document.createElement('article');
      const badge=shared && group.length!==2?'':icon(shared?'duplicate':'unique');
      card.innerHTML=`<b>${shared?label('pointsEach',{points:group[0].base}):'+'+group[0].base}</b>
        <h2></h2><div class="faces-row">${group.map(p=>'<div>'+avatar(p.avatar)+'<strong>'+p.name+'</strong></div>').join('')}${badge}</div>`;
      card.querySelector('h2').textContent=group[0].answer;
      grid.append(card);
    }
  }
  function bonus(a) {
    const scene=find('.scenes');
    scene.innerHTML=`${prompt}<h1>${label(a.reason==='only'?'onlyTitle':'firstCorrectTitle')}</h1>
      <div class="spotlight">${avatar(a.avatar)}<div><h2>${a.name}</h2><strong></strong> · ${saveTime(a.elapsed)}</div>
      <span class="rush-tile">+${a.bonus}</span></div>
      <div class="arithmetic">${label(a.reason)} <strong>${a.base}</strong> + ${label('speedBonus')} <strong>${a.bonus}</strong> = <b>+${a.points}</b></div>`;
    scene.querySelector('.spotlight strong').textContent=a.answer;
  }
  function board(animate) {
    find('.scenes').hidden=true;
    find('.review-board').hidden=false;
    if(!animate) return;
    const start=performance.now();
    function roll() {
      const fraction=Math.min(1,(performance.now()-start)/1100);
      for(const {total,award:a} of rows.values()) total.textContent=a.score-a.points+Math.round(a.points*fraction);
      if(fraction<1) frame=requestAnimationFrame(roll);
    }
    roll();
  }
  function reveal() {
    if(phone) return;
    if(!award) return;
    const first=initial.awards.find(a=>a.bonus);
    if(!live || !first || initial.elapsed>350 || matchMedia('(prefers-reduced-motion: reduce)').matches) return board(false);
    const shared=groups.filter(g=>g[0].reason==='duplicate');
    const uniques=groups.filter(g=>g[0].reason==='unique');
    const beats=[];
    if(shared.length) beats.push(['shared',2800,()=>cards(shared,true)]);
    if(uniques.length) beats.push(['unique',2800,()=>cards(uniques,false)]);
    beats.push(['bonus',3000,()=>bonus(first)],['totals',0,()=>board(true)]);
    const next=()=>{
      const [key,ms,paint]=beats.shift();
      find('.scenes').dataset.beat=key;
      paint();
      cue(key);
      if(ms) timeout=setTimeout(next,ms);
    };
    find('.scenes').innerHTML=prompt;
    timeout=setTimeout(next,380-initial.elapsed);
  }
  update(initial);
  if(!phone && live) cue(initial.winner?'unique':'close');
  reveal();
  return {update,stop(){clearTimeout(timeout);cancelAnimationFrame(frame)}};
}
