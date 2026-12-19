// Room-independent water while the worker prepares the invitation. Distances
// are in portal radii, so the same spray can continue outside the stone lip.
const tau = 2*Math.PI;
const {sin, cos, log, sqrt} = Math;
const colors = ['#66ecff','#9bc7ff','#d3a4ff','#8efffa','#43abff'];

function field(count) {
  let seed = 1787;
  const random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296;
  return Array.from({length:count},(_,i)=>({
    phase:random(), angle:random()*tau, depth:random(), speed:random(),
    tint:colors[i%colors.length], arm:i%4*tau/4+(random()-.5)*(.14+.9*random())
  }));
}

function plane(name,size,radius) {
  const canvas = document.createElement('canvas');
  canvas.className = name;
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d',{willReadFrequently:true});
  c.setTransform(radius,0,0,radius,size/2,size/2);
  c.lineCap = 'round';
  return c;
}

function streak(c,a,r,dr,turn,width,color,alpha) {
  c.strokeStyle = color;
  c.globalAlpha = alpha;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(r*cos(a),r*sin(a));
  c.lineTo((r+dr)*cos(a+turn),(r+dr)*sin(a+turn));
  c.stroke();
}

function opening(c) {
  const foam = field(1150);
  const sea = c.createRadialGradient(0,0,0,0,0,1.19);
  for (const [at,color] of [[0,'#010315'],[.25,'#051846'],[.83,'#053783'],
    [.96,'#0c69b9'],[.995,'#6cfaff'],[1,'#35b7fc'],[1.04,'#092b60'],[1.07,'#03102c']])
    sea.addColorStop(at/1.19,color);
  return t=>{
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = sea;
    c.fillRect(-1.2,-1.2,2.4,2.4);
    c.globalCompositeOperation = 'lighter';
    for (const p of foam) {
      const u = (p.phase+t*(.22+.21*p.speed))%1;
      const r = .04+.96*sqrt(1-u);
      const a = p.arm+2.5*log(.13+r)-t*.61+.22*sin(t*2+p.angle)+.11*sin(t*4*p.speed);
      const trail = p.depth<.36;
      const length = trail ? .04+.05*p.speed : .005+.012*p.depth;
      const fade = Math.min(1,12*u,9*(1-u));
      const turn = 2.4*length/(.13+r);
      if (trail) streak(c,a,r,length,turn,.09,'#3682ff',fade*.056);
      streak(c,a,r,length,turn,trail ? .017 : .005+.012*p.speed,
        trail ? '#2686ff' : p.tint,fade*(trail ? .18 : .29+.58*p.speed));
    }
  };
}

function surround(c) {
  const spray = field(284);
  const glow = plane('glow',32,16);
  const light = glow.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,'#a5faff');
  light.addColorStop(.3,'#3db9ff7f');
  light.addColorStop(1,'#267cff00');
  glow.fillStyle = light;
  glow.fillRect(-1,-1,2,2);
  c.globalCompositeOperation = 'lighter';
  return (t,age)=>{
    c.clearRect(-2,-2,4,4);
    for (const p of spray) {
      const u = (p.phase+t*(.19+.24*p.speed))%1;
      const r = 1+(.13+.62*p.depth)*sin(Math.PI*u);
      const a = p.angle-t*(.23+.42*p.speed)-.24*sin(3*u);
      const alpha = Math.min(1,2*sin(Math.PI*u))*(.58+.42*sin(5*t+p.angle*13)**2);
      const size = .007+.013*p.speed;
      if (p.speed>.6) {
        c.globalAlpha = alpha;
        c.drawImage(glow.canvas,r*cos(a)-.052,r*sin(a)-.052,.104,.104);
      }
      streak(c,a,r,0,.002+.012*p.speed,size,p.speed>.85?'#f2ffff':p.tint,alpha);
      // The wave reaches the lip after the first drops leave the eye.
      const flight = (age-.23-.18*p.phase)/(.62+.49*p.speed);
      if (flight<=0 || flight>=1) continue;
      const travel = 1-(1-flight)**3;
      const spoke = p.arm+.53*p.angle-.32*flight;
      const distance = .97+(.19+.65*p.depth)*travel;
      streak(c,spoke,distance,-.13*(1-flight)**3,.014,size*1.2,
        p.tint,Math.min(1,flight*16)*(1-flight**2));
    }
  };
}

export function startCurrent(art) {
  let water = plane('portal-current',448,188);
  const sparks = plane('portal-spray',640,168);
  let drawWater = opening(water);
  const drawSpray = surround(sparks);
  art.append(water.canvas);
  art.after(sparks.canvas);
  let frame, last, blend, stopped = false, elapsed = 0, age = -Infinity;

  function tick(now) {
    if (last!==undefined) elapsed += (now-last)/1000;
    last = now;
    drawWater?.(elapsed);
    drawSpray(elapsed,age);
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (stopped) return;
    if (frame===undefined) frame = requestAnimationFrame(tick);
    if (blend?.playState==='paused') blend.play();
  }
  function pause() {
    cancelAnimationFrame(frame);
    last = frame = undefined;
    blend?.pause();
  }
  function endWater() {
    if (blend) {
      blend.onfinish = null;
      blend.cancel();
      blend = undefined;
    }
    water?.canvas.remove();
    water = drawWater = undefined;
  }
  function stop() {
    stopped = true;
    pause();
    endWater();
    sparks.canvas.remove();
  }
  play();
  return {
    play, pause, stop,
    present(seconds,burstAt) {
      if (burstAt!==undefined) age = seconds-burstAt;
      if (!water || blend || seconds<=0) return;
      blend = water.canvas.animate([{opacity:1},{opacity:0}],{duration:520,easing:'ease-in-out',fill:'forwards'});
      blend.onfinish = burstAt===undefined ? stop : endWater;
    }
  };
}
