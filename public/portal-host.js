import {startCurrent} from './portal-current.js';

// The server supplies both the still and a private, fully composited movie.
// The initial whirlpool is independent of the room and plays during loading.
export function portal(screen) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = document.createElement('span');
  stage.className = 'portal-art';
  stage.setAttribute('aria-hidden','true');
  const art = document.createElement('span');
  art.className = 'arcane';
  stage.append(art);
  const layout = new ResizeObserver(refresh);
  let opening, current, socket, link, qr, request, video, url, watchdog;
  let intro = false, failed = false, waitingForInput = false;

  if (!reduced.matches) {
    opening = document.createElement('section');
    opening.className = 'home';
    opening.setAttribute('aria-hidden','true');
    opening.innerHTML = '<div class="gate"><div class="aperture"></div></div>';
    opening.querySelector('.aperture').append(stage);
    screen.append(opening);
    current = startCurrent(art);
  }

  function pause() {
    clearTimeout(watchdog);
    current?.pause();
    video?.pause();
  }
  function release() {
    pause();
    clearInput();
    request?.abort();
    request = undefined;
    current?.stop();
    current = undefined;
    if (video) {
      const old = video;
      video = undefined;
      old.removeAttribute('src');
      old.load();
    }
    if (url) URL.revokeObjectURL(url);
    url = undefined;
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
  function still() {
    const img = document.createElement('img');
    img.alt = '';
    img.src = qr.plain;
    art.append(img);
  }
  function plain() {
    if (!video && art.firstElementChild?.tagName==='IMG') return;
    release();
    still();
  }
  function fault(reason) {
    console.warn('Invitation video unavailable:',reason);
    failed = true;
    plain();
  }
  function visible() {
    return !document.hidden && !!socket?.getClientRects().length;
  }
  function watch() {
    clearTimeout(watchdog);
    if (visible() && !waitingForInput) watchdog = setTimeout(fault,6000,'playback stalled');
  }
  function clearInput() {
    waitingForInput = false;
    document.removeEventListener('keydown',unlock,true);
    document.removeEventListener('click',unlock,true);
  }
  function unlock() {
    if (!visible()) return;
    clearInput();
    play(video,true);
  }
  async function play(player,fromInput=false) {
    if (!visible() || player!==video) return;
    watch();
    try { await player.play(); }
    catch (error) {
      if (video!==player || !visible()) return;
      // Some TV WebViews require a gesture even for a silent film. Keep the
      // still readable and retry once on the next normal remote interaction.
      if (error.name==='NotAllowedError' && !fromInput) {
        waitingForInput = true;
        clearTimeout(watchdog);
        current?.stop();
        current = undefined;
        if (!art.querySelector('img')) still();
        document.addEventListener('keydown',unlock,true);
        document.addEventListener('click',unlock,true);
        return;
      }
      fault(error.name);
    }
  }
  async function load() {
    const controller = request = new AbortController();
    const deadline = setTimeout(()=>controller.abort(),20000);
    try {
      art.querySelector('img')?.remove();
      current ??= startCurrent(art);
      const response = await fetch('/invitation.mp4',{
        headers:{Authorization:'Bearer '+qr.video},signal:controller.signal
      });
      if (!response.ok) throw Error('HTTP '+response.status);
      const movie = await response.blob();
      if (request!==controller) return;
      const player = video = document.createElement('video');
      player.muted = true;
      player.playsInline = true;
      player.className = 'pattern';
      player.style.opacity = '0';
      player.onerror = ()=>{ if (video===player) fault('decoder '+player.error?.code); };
      player.onloadedmetadata = ()=>{
        if (video!==player) return;
        if (!intro) player.currentTime = qr.loop;
        intro = false;
        play(player);
      };
      player.onplaying = ()=>{
        if (video!==player) return;
        watch();
        if (current || art.querySelector('img')) {
          current?.stop();
          current = undefined;
          art.querySelector('img')?.remove();
          player.style.opacity = '1';
          player.animate([{opacity:0},{opacity:1}],{duration:180});
        }
      };
      player.ontimeupdate = ()=>{
        if (video!==player) return;
        if (player.currentTime>=qr.loop) player.dataset.settled = 'true';
        watch();
      };
      // Replay only the readable section. No new request or particle work.
      player.onended = ()=>{
        if (video!==player) return;
        player.currentTime = qr.loop;
        play(player);
      };
      player.src = url = URL.createObjectURL(movie);
      art.append(player);
      watch();
    } catch (error) {
      if (request===controller) fault(error.message);
    } finally {
      clearTimeout(deadline);
      if (request===controller) request = undefined;
    }
  }
  function refresh() {
    if (!visible()) return pause();
    if (reduced.matches || failed || !qr.video) return plain();
    if (waitingForInput) return;
    current?.play();
    if (video) {
      if (video.paused && video.readyState>0) play(video);
      else watch();
    } else if (!request) load();
  }

  return {
    stop, hide,
    show(v,t,root) {
      if (!v.link) return stop();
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
        pause();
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
