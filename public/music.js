// Draw without replacement, including across the boundary between shuffles.
export function playlist(tracks) {
  let remaining=[], last;
  return () => {
    if(!remaining.length) {
      remaining=[...tracks];
      for(let i=remaining.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [remaining[i],remaining[j]]=[remaining[j],remaining[i]];
      }
      if(remaining.length>1 && remaining.at(-1)===last) {
        const j=Math.floor(Math.random()*(remaining.length-1));
        remaining.push(remaining.splice(j,1)[0]);
      }
    }
    last=remaining.pop();
    return last;
  };
}

export function playMusic(tracks,button) {
  const next=playlist(tracks);
  const audio=new Audio();
  audio.volume=0.25;
  document.body.append(audio);
  const events=new AbortController();
  const preference='gameportal.musicMuted';
  let muted=localStorage.getItem(preference)==='true';
  let blocked=false, failed=0, timeout, attempt=0;

  function showState() {
    button.setAttribute('aria-pressed',String(!muted && !blocked && !audio.paused));
  }
  function watch() {
    clearTimeout(timeout);
    timeout=setTimeout(()=>skip('Playback stalled'),20000);
  }
  function skip(reason) {
    console.error('Cannot play',audio.src,reason);
    clearTimeout(timeout);
    attempt++;
    if(++failed<tracks.length) return advance();
    audio.pause();
    showState();
  }
  async function play() {
    const current=++attempt;
    blocked=false;
    watch();
    try {
      await audio.play();
    } catch(error) {
      if(current!==attempt) return;
      if(error.name!=='NotAllowedError') return skip(error);
      clearTimeout(timeout);
      blocked=true;
      showState();
    }
  }
  function advance() {
    audio.src=next();
    play();
  }
  function activate(event) {
    if(blocked && event.isTrusted && !button.contains(event.target)) play();
  }
  for(const type of ['click','keydown']) {
    window.addEventListener(type,activate,{capture:true,signal:events.signal});
  }
  audio.onplaying=()=>{clearTimeout(timeout);showState()};
  audio.onwaiting=()=>{if(!audio.paused) watch()};
  audio.onended=()=>{failed=0;advance()};
  audio.onerror=()=>{if(audio.error && !muted) skip(audio.error)};
  button.onclick=()=>{
    muted=!audio.paused;
    localStorage.setItem(preference,String(muted));
    if(muted) {
      attempt++;
      clearTimeout(timeout);
      audio.pause();
      showState();
    } else if(!audio.src || audio.error || failed===tracks.length) {
      failed=0;
      advance();
    } else play();
  };
  showState();
  if(!muted) advance();
  return ()=>{
    events.abort();
    attempt++;
    clearTimeout(timeout);
    audio.onended=audio.onerror=audio.onplaying=audio.onwaiting=null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio.remove();
    button.onclick=null;
  };
}
