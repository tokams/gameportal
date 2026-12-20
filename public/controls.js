import {confirmOnPhone} from './ui.js';
import { capturePointer } from './pointer.js';

// All board coordinates are fractions of a square, independent of CSS pixels.
const colors = {black:'#17182b', blue:'#1856d9', red:'#e33142', green:'#00845a', white:'#fff'};
const side = 1024;
export function board(canvas, initial, send, brush, t) {
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d', {alpha:false});
  // Paint the paper into every snapshot so browser themes cannot recolor it behind the ink.
  ctx.fillStyle = colors.white;
  ctx.fillRect(0, 0, side, side);
  ctx.lineJoin = ctx.lineCap = 'round';
  let last, sequence = initial.sequence;
  function paint(stroke) {
    if (stroke.op === 'stroke') {
      last = stroke.points[0];
      ctx.strokeStyle = ctx.fillStyle = colors[stroke.color];
      ctx.lineWidth = stroke.size * 2;
      ctx.beginPath();
      ctx.arc(last[0]*side, last[1]*side, stroke.size, 0, 2*Math.PI);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(last[0]*side, last[1]*side);
    for (const point of stroke.points) {
      ctx.lineTo(point[0]*side, point[1]*side);
      last = point;
    }
    ctx.stroke();
  }
  for (const stroke of initial.strokes) paint(stroke);

  if (!send) return { receive({seq, delta}) {
    if (seq !== sequence + 1) return false;
    sequence = seq;
    paint(delta);
  }};

  const tools = document.querySelector('.tools');
  let {color, size} = brush;
  let pending = [], timer;
  const transmit = delta => send({type:'ink', delta, seq:++sequence});
  function flush() {
    clearTimeout(timer);
    if (pending.length) transmit({ op:'more', points:pending.splice(0) });
  }
  function point(event) {
    const rect = canvas.getBoundingClientRect();
    const unit = n => Math.round(Math.max(0, Math.min(n, 1))*4096)/4096;
    return [unit((event.clientX-rect.left)/rect.width), unit((event.clientY-rect.top)/rect.height)];
  }
  function start(event) {
    undo.disabled=clear.disabled=true;
    const delta = {op:'stroke', points:[point(event)], color, size:color === 'white' ? 32 : size};
    paint(delta);
    transmit(delta);
  }
  function move(event) {
    const pos = point(event);
    if (pos[0] === last[0] && pos[1] === last[1]) return;
    paint({op:'more', points:[pos]});
    pending.push(pos);
    if (pending.length === 1) timer = setTimeout(flush, 32);
    if (pending.length === 32) flush();
  }
  const undo=tools.querySelector('[data-op=undo]');
  const clear=tools.querySelector('[data-op=clear]');
  undo.disabled=!initial.canUndo;
  clear.disabled=!initial.strokes.length;
  const pointer = capturePointer(canvas, { start, move, release(){
    flush();
    undo.disabled=false;
    clear.disabled=false;
  } });
  const buttons = [...tools.querySelectorAll('button')];
  function mark() {
    for (const button of buttons) {
      const data = button.dataset;
      if(data.op==='pen') button.setAttribute('aria-pressed',String(color!=='white'));
      if (data.color || data.size) button.setAttribute('aria-pressed',
        String(data.color === color || (color !== 'white' && Number(data.size) === size)));
    }
  }
  mark();
  tools.onclick = event => {
    const button = event.target.closest('button');
    if (!button || pointer.active) return;
    const data = button.dataset;
    if (data.color) {
      if(data.color==='white' && color!=='white') brush.pen=color;
      color=data.color;
    }
    if(data.op==='pen' && color==='white') color=brush.pen;
    if (data.size) {
      if (color === 'white') color = brush.pen;
      size = Number(data.size);
    }
    const modify=()=>{
      undo.disabled=clear.disabled=true;
      transmit({op:data.op});
    };
    if(data.op==='undo')modify();
    if(data.op==='clear')confirmOnPhone(tools.parentElement,t('draw.confirm'),t('cancel'),t('draw.clear'),modify);
    Object.assign(brush, {color, size});
    mark();
  };
  return { destroy() { clearTimeout(timer); pointer.destroy(); } };
}


export function graphemes(value,locale) {
  return Array.from(new Intl.Segmenter(locale,{granularity:'grapheme'}).segment(value.normalize('NFC')),s=>s.segment);
}

export function hintValue(raw,pattern,locale,paste=false) {
  const parts=graphemes(raw.trim().replace(/\s+/gu,' ').replace(/[’‘]/gu,"'"),locale);
  const mask=graphemes(pattern.replace(/[’‘]/gu,"'"),locale);
  const letters=[];
  let i=0, answer='';
  for(const ch of mask) {
    if(i===parts.length) break;
    if(ch!=='_') {
      if(parts[i]===ch) i++;
      else if(paste) return null;
      answer+=ch;
    } else {
      if(!/^\p{L}\p{M}*$/u.test(parts[i])) return null;
      letters.push(parts[i]);
      answer+=parts[i++];
    }
  }
  if(i!==parts.length) return null;
  return {letters,answer,complete:letters.length===mask.filter(c=>c==='_').length};
}

export function guess(view, send, t, draft) {
  const input=document.querySelector('#guess');
  const slots=[...document.querySelectorAll('.mask i')];
  const feedback=document.querySelector('#feedback');
  const submit=document.querySelector('.submit');
  let attempt=view.attempt,waiting=false,composing=false,clear,pasted=false;
  function hint(key) {
    clearTimeout(clear);
    feedback.textContent=t(key);
    clear=setTimeout(()=>feedback.textContent='',2000);
  }
  function lock(value){
    waiting=value;
    if(submit) {
      submit.disabled=value;
      submit.textContent=t(value?'draw.pending':'draw.guess');
    }
  }
  function update(auto=false) {
    if(composing || waiting) return;
    draft.text=input.value;
    if(!view.mask) return;
    const data=hintValue(input.value,view.mask,view.locale,pasted);
    pasted=false;
    if(!data) {
      draft.text=input.value='';
      hint('draw.hintError');
    }
    slots.forEach((slot,i)=>slot.textContent=data?.letters[i]?.toLocaleUpperCase(view.locale)??'');
    if(auto && data?.complete) submitGuess(data.answer);
  }
  function submitGuess(text) {
    if(waiting || composing || !text.trim()) return;
    if(text.length>192) return hint('error');
    lock(true);
    send({type:'guess',round:view.round,attempt:++attempt,text});
  }
  input.onbeforeinput=e=>{
    if(waiting) e.preventDefault();
    pasted=pasted || e.inputType==='insertFromPaste';
  };
  input.onpaste=()=>{pasted=true};
  input.addEventListener('compositionstart',()=>{composing=true});
  input.addEventListener('compositionend',()=>{composing=false;update(true)});
  input.oninput=e=>{if(!e.isComposing) update(true)};
  input.onkeydown=e=>{
    if(e.key==='Enter' && !e.isComposing) {
      e.preventDefault();
      if(!view.mask) submitGuess(input.value);
    }
  };
  if(submit) {
    submit.onpointerdown=e=>e.preventDefault();
    submit.onclick=()=>{input.focus({preventScroll:true});submitGuess(input.value)};
  }
  input.value=draft.text||'';
  update();
  if(draft.retry) {
    feedback.textContent=t('draw.retry');
    const retry=document.createElement('button');
    retry.textContent=t('retry');
    retry.onclick=()=>{retry.remove();view.mask?update(true):submitGuess(input.value)};
    feedback.append(retry);
    draft.retry=false;
  }
  if(!matchMedia('(pointer: coarse)').matches) input.focus({preventScroll:true});
  return {
    feedback(message) {
      if(!waiting || message.round!==view.round || message.attempt!==attempt) return;
      lock(false);
      input.value='';
      update();
      hint(message.key);
      input.focus({preventScroll:true});
    },
    offline(){draft.retry=!!draft.text},
    destroy(){clearTimeout(clear)}
  };
}
