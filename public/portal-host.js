import {startCurrent} from './portal-current.js';

// The server supplies both the still and the private animated images.
// The initial whirlpool is independent of the room and plays during loading.
export function portal(screen) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = /Android|CrKey|TV Bro|SmartTV|HbbTV/i.test(navigator.userAgent) || navigator.deviceMemory<=4;
  const painting = compact?'/landscape-tv.webp':'/landscape.webp';
  const landscape = `<div class="landscape"><img src="${painting}" alt="" draggable="false" fetchpriority="high">
    <div class="gate"><div class="aperture"></div></div></div>`;
  const stage = document.createElement('span');
  stage.className = 'portal-art';
  stage.setAttribute('aria-hidden','true');
  const art = document.createElement('span');
  art.className = 'arcane';
  stage.append(art);
  const layout = new ResizeObserver(refresh);
  let opening, current, socket, link, qr, request, image, pending, timer;
  let intro = false, failed = false;

  if (screen && !reduced.matches) {
    opening = document.createElement('section');
    opening.className = 'home';
    opening.setAttribute('aria-hidden','true');
    opening.innerHTML = landscape;
    opening.querySelector('.aperture').append(stage);
    screen.append(opening);
    current = startCurrent(art);
  }

  function release() {
    request?.abort();
    request = undefined;
    clearTimeout(timer);
    current?.stop();
    current = undefined;
    for (const img of [image,pending]) if (img) {
      img.onload = img.onerror = null;
      URL.revokeObjectURL(img.src);
      img.removeAttribute('src');
    }
    image = pending = undefined;
    art.replaceChildren();
  }
  function hide() {
    socket = undefined;
    stage.remove();
    release();
    intro = false;
  }
  function stop() {
    hide();
    opening?.remove();
    opening = undefined;
    layout.disconnect();
    document.removeEventListener('visibilitychange',refresh);
    reduced.removeEventListener('change',refresh);
    link = qr = undefined;
    failed = false;
  }
  function plain() {
    if (art.firstElementChild?.src===qr.plain) return;
    release();
    const img = new Image();
    img.alt = '';
    img.src = qr.plain;
    art.append(img);
  }
  function fault(reason) {
    console.warn('Invitation GIF unavailable:',reason);
    failed = true;
    plain();
  }

  // Keep the one-shot GIF on its final readable frame if the loop arrives
  // late. The second image repeats natively with no further requests.
  async function load(openingClip,earliest=0) {
    const controller = request = new AbortController();
    timer = setTimeout(()=>fault('loading timed out'),20000);
    try {
      const response = await fetch(openingClip?'/invitation-intro.gif':'/invitation.gif',{
        headers:{Authorization:'Bearer '+qr.gif},signal:controller.signal
      });
      if (!response.ok) throw Error('HTTP '+response.status);
      const blob = await response.blob();
      if (request!==controller) return;
      if (blob.type!=='image/gif') throw Error('Unexpected invitation format');
      const next = new Image();
      next.alt = '';
      next.className = 'pattern';
      if (!openingClip) next.dataset.settled = 'true';
      next.onerror = ()=>{ if (image===next || pending===next) fault('image decode failed'); };
      next.onload = ()=>{
        next.onload = null;
        if (pending!==next) return;
        clearTimeout(timer);
        pending = request = undefined;
        if (image) {
          image.replaceWith(next);
          URL.revokeObjectURL(image.src);
          image.removeAttribute('src');
        } else {
          art.append(next);
          current.reveal(next);
        }
        image = next;
        if (openingClip) load(false,performance.now()+qr.introMs);
      };
      clearTimeout(timer);
      timer = setTimeout(()=>{
        timer = setTimeout(()=>fault('image decode timed out'),6000);
        pending = next;
        next.src = URL.createObjectURL(blob);
      },Math.max(0,earliest-performance.now()));
    } catch (error) {
      if (request===controller) fault(error.message);
    }
  }
  function refresh() {
    if (!qr) {
      if (reduced.matches || document.hidden) current?.pause();
      else current?.play();
      return;
    }
    if (reduced.matches || failed || !qr.gif) return plain();
    if (document.hidden || !socket?.getClientRects().length) return current?.pause();
    current?.play();
    if (request || image) return;
    art.querySelector('img')?.remove();
    current ??= startCurrent(art);
    load(intro);
    intro = false;
  }

  return {
    landscape, stop, hide,
    show(v,t,root) {
      if (!v.link) {
        if(link || opening)stop();
        socket=root.querySelector('.aperture');
        if(stage.parentElement!==socket)socket.append(stage);
        if(!current){
          current=startCurrent(art);
          document.addEventListener('visibilitychange',refresh);
          reduced.addEventListener('change',refresh);
        }
        refresh();
        return;
      }
      if (v.link!==link) {
        if (link) stop();
        link = v.link;
        qr = v.qr;
        intro = (!!opening || !!v.activate) && !reduced.matches;
        layout.observe(art);
        document.addEventListener('visibilitychange',refresh);
        reduced.addEventListener('change',refresh);
      }
      const img = root.querySelector('.plain-qr');
      if (img) {
        socket = undefined;
        current?.pause();
        stage.remove();
        img.onerror = ()=>{
          const retry = document.createElement('button');
          retry.className = 'retry-art';
          retry.textContent = t('retry');
          retry.onclick = ()=>{
            retry.replaceWith(img);
            img.src = qr.plain;
          };
          img.replaceWith(retry);
        };
        img.src = qr.plain;
        return;
      }
      socket = root.querySelector('.aperture');
      if (!socket) return hide();
      if (stage.parentElement!==socket) socket.append(stage);
      opening?.remove();
      opening = undefined;
      refresh();
    }
  };
}
