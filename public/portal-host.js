import {startCurrent} from './portal-current.js';

// The worker receives a binary grid, never the full display snapshot or URL.
function valid(matrix) {
  const n = matrix?.length;
  return Array.isArray(matrix) && n >= 21 && n <= 177 && (n-21)%4 === 0 &&
    matrix.every(row => Array.isArray(row) && row.length === n &&
      row.every(v => v === 0 || v === 1));
}

function plainCode(matrix) {
  const canvas = document.createElement('canvas');
  const unit = Math.min(16, Math.floor(1024/(matrix.length+8)));
  canvas.width = canvas.height = (matrix.length+8)*unit;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle = 'white';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = 'black';
  matrix.forEach((row,y) => row.forEach((dark,x) => {
    if (dark) ctx.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
  }));
  return canvas.toDataURL();
}

export function portal(screen) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = document.createElement('span');
  stage.className = 'portal-art';
  stage.setAttribute('aria-hidden','true');
  const art = document.createElement('span');
  art.className = 'arcane';
  stage.append(art);
  const retry = document.createElement('button');
  retry.className = 'retry-art';
  const fallback = document.createElement('img');
  fallback.alt = '';
  // The pairing panel can hide and reveal the gate without a new room view.
  const layout = new ResizeObserver(refresh);

  let link, matrix, plain, worker, canvas, socket, plainTarget;
  let frame, watchdog, last, time, scale, paused, failed, busy, still;
  let opening, current, intro = false, settled;

  if (screen && !reduced.matches) {
    opening = document.createElement('section');
    opening.className = 'home';
    opening.setAttribute('aria-hidden','true');
    opening.innerHTML = '<div class="gate"><div class="aperture"></div></div>';
    opening.querySelector('.aperture').append(stage);
    screen.append(opening);
    try { current = startCurrent(art); }
    catch (error) { fault('opening ' + error.name); }
  }

  function pause() {
    current?.pause();
    cancelAnimationFrame(frame);
    frame = last = undefined;
  }
  function endCurrent() {
    current?.stop();
    current = undefined;
    opening?.remove();
    opening = undefined;
  }
  function release() {
    pause();
    endCurrent();
    clearTimeout(watchdog);
    if (worker) {
      const previous = worker;
      worker = undefined;
      // Allow normal disposal, with a hard stop for faulty code or slow startup.
      const deadline = setTimeout(() => previous.terminate(), 350);
      const finish = () => { clearTimeout(deadline); previous.terminate(); };
      previous.onerror = previous.onmessageerror = finish;
      previous.onmessage = ({data}) => { if (data.type === 'disposed') finish(); };
      previous.postMessage({type:'dispose'});
    }
    canvas?.remove();
    canvas = undefined;
    busy = still = intro = false;
  }
  function detach() {
    paused = true;
    pause();
    stage.remove();
    if (plainTarget) {
      plainTarget.onerror = null;
      plainTarget.removeAttribute('src');
    }
    retry.onclick = null;
    retry.remove();
    plainTarget = socket = undefined;
  }
  function hide() {
    detach();
    release();
  }
  function stop() {
    hide();
    layout.disconnect();
    document.removeEventListener('visibilitychange', refresh);
    reduced.removeEventListener?.('change', refresh);
    fallback.removeAttribute('src');
    art.replaceChildren();
    link = matrix = plain = undefined;
    failed = false;
  }
  function fit() {
    const large = !!socket?.closest('.expanded');
    if (canvas && scale) canvas.style.transform = 'scale('+(large ? 1 : scale)+')';
  }
  // Avoid initializing a second drawing surface on the display's first paint.
  function fillPlain(img) {
    try {
      plain ??= plainCode(matrix);
      img.src = plain;
    } catch (error) {
      console.error('Plain invitation unavailable:', error.name);
      img.onerror?.();
    }
  }
  function usePlain() {
    release();
    if (socket && fallback.parentElement !== art) {
      fillPlain(fallback);
      art.replaceChildren(fallback);
    }
  }
  function fault(reason) {
    console.warn('Invitation animation unavailable:', reason);
    failed = true;
    usePlain();
  }
  function schedule() {
    if (paused || busy || still || !worker || frame !== undefined) return;
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = undefined;
    if (!worker || paused || busy) return;
    // The water runs independently. Cap QR draws at 30 fps and limit
    // the intro step so a stalled frame cannot skip the spiral.
    if (last !== undefined) {
      if (now-last < 1000/30-1) return schedule();
      const delta = (now-last)/1000;
      time += settled ? delta : Math.min(.08, delta);
    }
    last = now;
    busy = true;
    watchdog = setTimeout(fault, 6000, 'draw timeout');
    worker.postMessage({type:'draw',time});
  }
  function start() {
    try {
      current ??= startCurrent(art);
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = innerHeight*devicePixelRatio>1080 ? 896 : 640;
      const offscreen = canvas.transferControlToOffscreen();
      const active = worker = new Worker(new URL('./portal-worker.js',import.meta.url), {type:'module'});
      active.onerror = active.onmessageerror = event => {
        event.preventDefault();
        if (worker === active) fault('worker error');
      };
      active.onmessage = ({data}) => {
        if (active !== worker) return;
        clearTimeout(watchdog);
        busy = false;
        if (data.type === 'started') {
          time = data.time;
          scale = data.scale;
          still = data.still;
          canvas.className = 'pattern';
          canvas.dataset.renderer = data.id;
          fit();
          fallback.remove();
          art.append(canvas);
          current.reveal(canvas,data.transparent);
        } else if (data.type === 'unsupported') return fault('unsupported matrix size');
        else if (data.type !== 'drawn') return fault('unexpected worker response');
        settled = data.settled;
        if (settled && !canvas.dataset.settled) canvas.dataset.settled = 'true';
        schedule();
      };
      busy = true;
      watchdog = setTimeout(fault, 10000, 'startup timeout');
      active.postMessage({type:'start', canvas:offscreen, matrix, intro}, [offscreen]);
      intro = false;
    } catch (error) { fault('startup ' + error.name); }
  }
  function refresh() {
    paused = document.hidden || !socket?.getClientRects().length;
    if (paused) return pause();
    if (reduced.matches || failed) return usePlain();
    current?.play();
    if (!worker) start();
    else schedule();
  }

  return {
    stop, hide,
    show(v,t,root,_rim) {
      if (!v.link) return stop();
      if (!valid(v.qr)) {
        console.error('Invalid invitation matrix');
        return stop();
      }
      if (v.link !== link) {
        if (link) stop();
        link = v.link;
        matrix = v.qr;
        // Reloading can resume the room without a new activation. Network
        // reconnects within this page should restore the readable code.
        intro = (!!opening || !!v.activate) && !reduced.matches;
        layout.observe(art);
        document.addEventListener('visibilitychange',refresh);
        reduced.addEventListener?.('change',refresh);
      }

      const img = root.querySelector('.plain-qr');
      if (img) {
        detach();
        plainTarget = img;
        retry.textContent = t('retry');
        img.onerror = () => {
          if (plainTarget !== img) return;
          plain = undefined;
          img.replaceWith(retry);
          retry.onclick = () => {
            retry.replaceWith(img);
            this.show(v,t,root,_rim);
          };
        };
        return fillPlain(img);
      }
      const next = root.querySelector('.aperture');
      if (!next) return hide();
      if (plainTarget) detach();
      socket = next;
      if (stage.parentElement !== socket) socket.append(stage);
      opening?.remove();
      opening = undefined;
      fit();
      refresh();
    }
  };
}
