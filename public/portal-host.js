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
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = 'black';
  matrix.forEach((row,y) => row.forEach((dark,x) => {
    if (dark) ctx.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
  }));
  return canvas.toDataURL();
}

export function portal() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const art = document.createElement('span');
  art.className = 'arcane';
  art.setAttribute('aria-hidden','true');
  const retry = document.createElement('button');
  retry.className = 'retry-art';
  const fallback = document.createElement('img');
  fallback.alt = '';
  // The pairing panel can hide and reveal the gate without a new room view.
  const layout = new ResizeObserver(refresh);

  let link, matrix, plain, worker, canvas, socket, plainTarget;
  let frame, watchdog, last, time, intro, scale, paused, failed, busy, still;

  function pause() {
    cancelAnimationFrame(frame);
    frame = last = undefined;
  }
  function release() {
    pause();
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
    busy = still = false;
  }
  function detach() {
    paused = true;
    pause();
    art.remove();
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
    intro = false;
  }
  function stop() {
    hide();
    layout.disconnect();
    document.removeEventListener('visibilitychange', refresh);
    reduced.removeEventListener?.('change', refresh);
    fallback.removeAttribute('src');
    art.replaceChildren();
    link = matrix = plain = undefined;
    intro = failed = false;
  }
  function fit() {
    const large = !!socket?.closest('.expanded');
    if (canvas && scale) canvas.style.transform = 'scale('+(large ? 1 : scale)+')';
  }
  function usePlain() {
    release();
    intro = false;
    if (plain && socket && fallback.parentElement !== art) {
      fallback.src = plain;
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
    if (last !== undefined) time += Math.max(0, now-last)/1000;
    last = now;
    busy = true;
    watchdog = setTimeout(fault, 6000, 'draw timeout');
    worker.postMessage({type:'draw',time});
  }
  function start() {
    try {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = 896;
      const offscreen = canvas.transferControlToOffscreen();
      const current = worker = new Worker(new URL('./portal-worker.js',import.meta.url), {type:'module'});
      current.onerror = current.onmessageerror = event => {
        event.preventDefault();
        if (worker === current) fault('worker error');
      };
      current.onmessage = ({data}) => {
        if (current !== worker) return;
        clearTimeout(watchdog);
        busy = false;
        if (data.type === 'started') {
          time = data.time;
          scale = data.scale;
          still = data.still;
          canvas.className = 'pattern';
          canvas.dataset.renderer = data.id;
          fit();
          art.replaceChildren(canvas);
        } else if (data.type === 'unsupported') return fault('unsupported matrix size');
        else if (data.type !== 'drawn') return fault('unexpected worker response');
        if (data.settled && !canvas.dataset.settled) canvas.dataset.settled = 'true';
        schedule();
      };
      busy = true;
      watchdog = setTimeout(fault, 10000, 'startup timeout');
      current.postMessage({type:'start', canvas:offscreen, matrix, intro}, [offscreen]);
      intro = false;
    } catch (error) { fault('startup ' + error.name); }
  }
  function refresh() {
    paused = document.hidden || !socket?.getClientRects().length;
    if (paused) return pause();
    if (reduced.matches || failed) return usePlain();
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
        stop();
        link = v.link;
        matrix = v.qr;
        intro = !!v.activate && !reduced.matches;
        layout.observe(art);
        document.addEventListener('visibilitychange',refresh);
        reduced.addEventListener?.('change',refresh);
      }

      const img = root.querySelector('.plain-qr');
      if (img) {
        detach();
        plainTarget = img;
        intro = false;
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
      }
      if (!plain) {
        try { plain = plainCode(matrix); }
        catch (error) {
          console.error('Plain invitation unavailable:', error.name);
          if (img) return img.onerror();
        }
      }
      if (img) {
        img.src = plain;
        return;
      }
      const next = root.querySelector('.aperture');
      if (!next) return hide();
      if (plainTarget) detach();
      socket = next;
      if (art.parentElement !== socket) socket.append(art);
      fit();
      refresh();
    }
  };
}
