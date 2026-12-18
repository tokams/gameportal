// Deployment trial values. The invitation and the plain code never depend on these.
const trial={opacity:0.85,delay:1000,fade:4000,rim:3000};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

function plainCode(matrix) {
  const canvas=document.createElement('canvas');
  const unit=16;
  canvas.width=canvas.height=(matrix.length+8)*unit;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='black';
  matrix.forEach((row,y)=>row.forEach((cell,x)=>{
    if(cell) ctx.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
  }));
  return canvas.toDataURL();
}

export function portal() {
  let link,plain,worker,animation,rim;
  const art=document.createElement('span');
  art.className='arcane';
  const retry=document.createElement('button');
  retry.className='retry-art';
  function stop() {
    worker?.terminate();
    worker=null;
    animation?.cancel();
    rim?.cancel();
    animation=rim=null;
    art.replaceChildren();
    link=plain=undefined;
  }
  function load(v,gate) {
    stop();
    link=v.link;
    plain=plainCode(v.qr);
    const started=performance.now();
    const animate=v.activate && !reduced();
    if(animate && gate) {
      rim=gate.animate([{opacity:.8},{opacity:0}],{duration:trial.rim,easing:'ease-in-out'});
    }
    const renderer=worker=new Worker('/arcane-worker.js');
    function fail(error) {
      if(renderer!==worker) return;
      console.error('Arcane artwork',error);
      worker.terminate();
      worker=null;
      art.replaceChildren(retry);
      retry.onclick=e=>{
        e.stopPropagation();
        load({...v,activate:false});
      };
    }
    renderer.onerror=e=>fail(e.message);
    renderer.onmessage=({data})=>{
      if(renderer!==worker) return;
      if(data.error) return fail(data.error);
      const layer=document.createElement('canvas');
      layer.width=layer.height=768;
      layer.getContext('2d').putImageData(new ImageData(data.base??data.pattern,768),0,0);
      art.append(layer);
      if(data.base) return;
      renderer.terminate();
      worker=null;
      layer.className='pattern';
      layer.style.opacity=trial.opacity;
      if(animate && !reduced()) animation=layer.animate([{opacity:0},{opacity:trial.opacity}],{
        delay:Math.max(0,started+trial.delay-performance.now()),duration:trial.fade,
        easing:'ease-in-out',fill:'backwards'
      });
    };
    renderer.postMessage(v.qr);
  }

  function hide() {
    art.remove();
    animation?.finish();
    rim?.finish();
    if(worker) stop();
  }
  return {
    stop,hide,
    show(v,t,root,gate) {
      if(!v.link) return hide();
      if(link!==v.link) load(v,gate);
      retry.textContent=t('retry');
      const img=root.querySelector('.plain-qr');
      if(img) {
        art.remove();
        img.onerror=()=>{
          const again=retry.cloneNode(true);
          img.replaceWith(again);
          again.onclick=()=>{again.replaceWith(img);img.src=plainCode(v.qr)};
        };
        img.src=plain;
      } else {
        const socket=root.querySelector('.aperture');
        if(socket && socket!==art.parentElement) socket.append(art);
      }
    }
  };
}
