// These plates contain only water and foam. The browser composites them
// independently while the worker prepares the display's actual invitation.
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
    return {el,spin};
  }

  layer(pool,'portal-water',18500);
  layer(pool,'portal-stream',7900,.09);
  const {el:foam,spin} = layer(pool,'portal-current',4800);
  const {el:spray} = layer(art.parentElement,'portal-spray',15300);
  let paused = false;
  let fade;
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
    if (fade) fade.onfinish = null;
    for (const a of animations) a.cancel();
    animations.clear();
    pool.remove();
    spray.remove();
  }
  function reveal(canvas,transparent) {
    const options = {duration:180,easing:'ease-out'};
    fade = foam.animate([{opacity:1},{opacity:0}],{...options,fill:'forwards'});
    const show = canvas.animate([{opacity:0},{opacity:1}],options);
    animations.add(fade);
    animations.add(show);
    fade.onfinish = ()=>{
      if (!transparent) return stop();
      foam.remove();
      spin.cancel();
      fade.cancel();
      animations.delete(spin);
      animations.delete(fade);
      animations.delete(show);
      fade = undefined;
    };
    if (paused) pause();
  }
  return {pause,play,reveal,stop};
}
