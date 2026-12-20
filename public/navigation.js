import {questionDialog} from './ui.js';
const controls='button, input, select, a[href], [tabindex="0"]';
const available=el=>!el.matches(':disabled') &&
  !el.closest('[hidden],[inert]') && el.getClientRects().length;
const targets=root=>[...root.querySelectorAll(controls)].filter(available);
const key=el=>el.id || el.dataset.act || el.dataset.game || el.dataset.step ||
  (el.dataset.voice ? 'voice-'+el.dataset.voice : el.tagName);

// Group controls by their rendered rows, including wrapped options.
export function lines(elements) {
  const rows=[];
  let bottom=-Infinity;
  for(const el of elements) {
    const rect=el.getBoundingClientRect();
    if(rect.top>=bottom) rows.push([]);
    rows.at(-1).push(el);
    bottom=rect.bottom;
  }
  return rows;
}

function focus(el) {
  if(!el) return;
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'nearest',inline:'nearest'});
}

// One owner for keyboard events and same-document history on the display only.
// A screen supplies its current depth, root, initial target and optional directional rules.
export function navigation(screen,modalChanged) {
  screen.classList.add('display');
  const trail=[];
  let page,panel,question,paused=false,traversing=false;
  const active=()=>question || panel || page;
  const depth=()=>active()?.depth??0;
  const current=()=>history.state?.portalDepth??0;
  function syncHistory() {
    if(traversing) return;
    if(current()>depth()) {
      traversing=true;
      history.go(depth()-current());
    } else {
      for(let i=current()+1;i<=depth();i++) history.pushState({portalDepth:i},'');
    }
  }
  window.addEventListener('popstate',()=>{
    if(traversing) {
      traversing=false;
      syncHistory();
    } else if(!paused && current()<depth()) active().back();
    else syncHistory();
  });

  const options=scope=>targets(scope.root);
  document.addEventListener('focusin',e=>{
    const scope=active();
    if(!scope || paused || !e.target.matches(controls)) return;
    const items=options(scope);
    if(!items.includes(e.target)) return;
    scope.focus=key(e.target);
    scope.neighbors=items.map(key);
  });
  function restore(scope) {
    if(scope.defer?.())return;
    const items=options(scope);
    const lookup=id=>items.find(el=>key(el)===id);
    let target=lookup(scope.focus);
    if(!target && scope.focus?.match(/(Minus|Plus)$/)){
      target=lookup(scope.focus.replace(/Minus$|Plus$/,x=>x==='Plus'?'Minus':'Plus'));
    }
    if(!target && scope.neighbors) {
      const old=scope.neighbors, i=old.indexOf(scope.focus);
      for(let n=1;n<old.length && !target;n++) target=lookup(old[i+n]) || lookup(old[i-n]);
    }
    target??=items.find(el=>scope.initial && el.matches(scope.initial)) || items[0];
    if(target!==document.activeElement) focus(target);
  }
  function refresh() {
    if(!page || paused) return;
    screen.inert=!!panel;
    if(panel) panel.root.hidden=false;
    modalChanged(!!active().modal);
    syncHistory();
    restore(active());
  }
  function show(next) {
    paused=false;
    const prior=trail[next.depth];
    if(prior?.name===next.name) {
      next.focus=prior.focus;
      next.neighbors=prior.neighbors;
    }
    if(next.prefer) {
      next.focus=next.prefer;
      next.neighbors=null;
    }
    if(question && page?.name!==next.name) dismiss();
    page=next;
    if(panel) {
      if(page.modal || !page.root.querySelector(panel.trigger)) dropPanel();
      else panel.depth=page.depth+1;
    }
    trail.length=page.depth;
    trail.push(page);
    refresh();
  }

  // A utility panel sits above either the shelf, the lobby or a live game.
  function dropPanel() {
    if(question) dismiss();
    const old=panel;
    panel=null;
    old.root.hidden=true;
    old.onClose?.();
    const trigger=page.root.querySelector(old.trigger);
    if(trigger) page.focus=key(trigger);
  }
  function closePanel() {
    dropPanel();
    refresh();
  }
  function openPanel(scope) {
    panel={...scope,modal:true,depth:page.depth+1,back:closePanel};
    refresh();
  }
  function dismiss() {
    const {root}=question;
    question=null;
    root.close();
    root.remove();
  }
  function confirmAction(message,cancel,accept,run,initial) {
    const {root,no,yes,input}=questionDialog(message,cancel,accept,initial);
    const close=()=>{dismiss();refresh()};
    no.onclick=close;
    yes.onclick=()=>{close();run(input?.value)};
    root.oncancel=e=>{e.preventDefault();close()};
    question={root,depth:depth()+1,modal:true,back:close};
    document.body.append(root);
    root.showModal();
    (input??no).focus();
    refresh();
  }

  function move(scope,from,direction) {
    const items=targets(scope.root);
    const rows=scope.rows?scope.rows(items):lines(items);
    const index=rows.findIndex(row=>row.includes(from));
    if(index<0) return restore(scope);
    const row=rows[index],column=row.indexOf(from);
    const step=direction==='Left'||direction==='Up'?-1:1;
    if(direction==='Left'||direction==='Right') {
      const next=row[column+step] ?? (scope.wrap?.(from)?row.at(step<0?-1:0):null);
      focus(next);
      if(next?.type==='radio') next.click();
      return;
    }
    const adjacent=rows[index+step];
    if(!adjacent) return;
    const target=scope.vertical?.(adjacent,from,direction) || adjacent.find(el=>el.checked) ||
      adjacent[Math.min(column,adjacent.length-1)];
    focus(target);
  }
  window.addEventListener('keydown',e=>{
    const scope=active();
    if(!scope || paused || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    const el=e.target;
    if(e.key==='Tab') {
      if(!scope.modal) return;
      const stops=options(scope).filter(item=>item.type!=='radio' || item.checked);
      if(el===(e.shiftKey?stops[0]:stops.at(-1))) {
        e.preventDefault();
        focus(e.shiftKey?stops.at(-1):stops[0]);
      }
      return;
    }
    const editing=el.isContentEditable || el.matches('textarea, input:not([type=range],[type=radio],[type=checkbox])');
    if(['Escape','BrowserBack','GoBack','Backspace'].includes(e.key) && !(editing && e.key==='Backspace')) {
      if(!scope.back) return;
      e.preventDefault();
      if(!e.repeat) scope.back();
      return;
    }
    if(editing) return;
    if(e.key==='Enter' || e.key==='Select') {
      e.preventDefault();
      if(!e.repeat && options(scope).includes(el)) el.click();
      return;
    }
    if(el.tagName==='SELECT'&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      const n=el.selectedIndex+(e.key==='ArrowLeft'?-1:1);
      if(n>=0&&n<el.options.length){el.selectedIndex=n;el.dispatchEvent(new Event('change',{bubbles:true}));}
      return;
    }
    if(scope.shortcut?.(e.key,e.repeat)) {
      e.preventDefault();
      return;
    }
    if(!e.key.startsWith('Arrow')) return;
    const direction=e.key.slice(5);
    if(el.type==='range' && ['Left','Right'].includes(direction)) return;
    e.preventDefault();
    move(scope,el,direction);
  });
  window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh()});
  return {show,refresh,confirmAction,openPanel,closePanel,
    suspend(){
      paused=true;
      if(question) dismiss();
      if(panel) {
        if(panel.keepOnResume) panel.root.hidden=true;
        else dropPanel();
      }
      screen.inert=true;
    }
  };
}
