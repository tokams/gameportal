// These plates contain only water and foam. The browser composites them
// independently while the server renders the display's actual invitation.
export function startCurrent(art) {
  const pool = document.createElement('span');
  pool.className = 'portal-pool';
  art.append(pool);
  const animations = new Set();
  function layer(parent,name,duration,offset=0) {
    const el = document.createElement('span');
    el.className = name;
    parent.append(el);
    const spin = el.animate([
      {transform:'rotate('+offset+'turn)'},
      {transform:'rotate('+(offset-1)+'turn)'}
    ],{duration,iterations:Infinity});
    animations.add(spin);
    return el;
  }

  layer(pool,'portal-water',18500);
  layer(pool,'portal-stream',7900,.09);
  layer(pool,'portal-current',4800);
  const spray = layer(art.parentElement,'portal-spray',15300);
  let paused = false;
  function pause() {
    paused = true;
    for (const a of animations) a.pause();
  }
  function play() {
    if (!paused) return;
    paused = false;
    for (const a of animations) a.play();
  }
  function stop() {
    for (const a of animations) a.cancel();
    animations.clear();
    pool.remove();
    spray.remove();
  }
  return {pause,play,stop};
}
