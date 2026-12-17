import { capturePointer } from './pointer.js';

// All board coordinates are fractions of a square, independent of CSS pixels.
const colors = {black:'#17182b', blue:'#1856d9', red:'#e33142', green:'#00845a', white:'#fff'};
const side = 1024;
export function board(canvas, initial, send, brush) {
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
    if (seq !== sequence + 1) throw Error('Missing board update');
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
  const pointer = capturePointer(canvas, { start, move, release:flush });
  const buttons = [...tools.querySelectorAll('button')];
  function mark() {
    for (const button of buttons) {
      const data = button.dataset;
      if (data.color || data.size) button.setAttribute('aria-pressed',
        String(data.color === color || (color !== 'white' && Number(data.size) === size)));
    }
  }
  mark();
  tools.onclick = event => {
    const button = event.target.closest('button');
    if (!button || pointer.active) return;
    const data = button.dataset;
    if (data.color) color = data.color;
    if (data.size) {
      if (color === 'white') color = 'black';
      size = Number(data.size);
    }
    if (data.op === 'undo' || (data.op === 'clear' && confirm('Clear the drawing? You can undo this.'))) {
      transmit({op:data.op});
    }
    Object.assign(brush, {color, size});
    mark();
  };
  return { destroy() { clearTimeout(timer); pointer.destroy(); } };
}

export function guess(view, send) {
  const input = document.querySelector('#guess');
  const slots = [...document.querySelectorAll('.slots span')];
  const feedback = document.querySelector('#feedback');
  let attempt = view.attempt, waiting = false, composing = false, clear;
  function hint(message) {
    clearTimeout(clear);
    feedback.textContent = message;
    clear = setTimeout(() => { feedback.textContent = ''; }, 1200);
  }
  function update() {
    if (composing || waiting) return;
    const text = input.value.trim();
    const valid = /^[a-zA-Z]*$/.test(text) && text.length <= slots.length;
    if (!valid) {
      hint('Use up to ' + slots.length + ' letters');
      input.value = '';
    }
    slots.forEach((slot, i) => slot.textContent = valid ? (text[i] ?? '').toUpperCase() : '');
    if (valid && text.length === slots.length) {
      waiting = true;
      send({type:'guess', round:view.round, attempt:++attempt, text});
    }
  }
  input.oncompositionstart = () => { composing = true; };
  input.oncompositionend = () => { composing = false; update(); };
  input.onbeforeinput = event => { if (waiting) event.preventDefault(); };
  input.oninput = event => { if (!event.isComposing) update(); };
  input.onkeydown = event => { if (event.key === 'Enter') event.preventDefault(); };
  if (!matchMedia('(pointer: coarse)').matches) input.focus({preventScroll:true});
  return { feedback(message) {
    if (!waiting || message.round !== view.round || message.attempt !== attempt) return;
    waiting = false;
    input.value = '';
    update();
    hint(message.result === 'slow' ? 'Slow down' : 'Try again');
    input.focus({preventScroll:true});
  }, destroy() { clearTimeout(clear); } };
}
