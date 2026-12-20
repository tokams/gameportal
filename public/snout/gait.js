const tau=2*Math.PI;
const unit=n=>Math.max(0,Math.min(1,n));
const mix=(a,b,f)=>a+(b-a)*f;

// Offset and height of a paw relative to the shoulder. During contact its
// backwards travel exactly matches the distance travelled by the body.
export function paw(phase,stride,duty,height){
  const u=phase-Math.floor(phase);
  if(u<duty)return [stride*(u-duty/2),0];
  const f=(u-duty)/(1-duty);
  return [stride*duty*(.5-f*f*(3-2*f)),height*Math.sin(Math.PI*f)**2];
}

// One gait per actor, evaluated before the viewports. No simulation writes.
export function gait(bones){
  const body=bones.get('Body'),head=bones.get('Head'),tail=bones.get('Tail');
  const left=bones.get('EarL'),right=bones.get('EarR'),jaw=bones.get('Jaw');
  const rest=body.position.y,size=rest/.245;
  const legs=['FrontL','FrontR','RearL','RearR'].map(name=>{
    const leg=bones.get(name);
    return {leg,length:rest+leg.position.y,rear:name.startsWith('Rear'),side:name.endsWith('R')};
  });
  let last,snap,clock=0,cycle=0,motion=0,run=0,flight=0,land=0,wasAir=false,sniff=0;
  return (pose,dog,dt,tick)=>{
    const [x,,z,yaw,,speed,vy]=pose;
    if(snap!==dog.snap){last=pose;snap=dog.snap;motion=flight=land=0;wasAir=false;}
    const dx=x-last[0],dz=z-last[2],angle=yaw-last[3];
    const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
    const forward=dx*Math.sin(yaw)-dz*Math.cos(yaw);
    const travel=Math.hypot(dx,dz),pivot=Math.abs(turn)*.15;
    last=pose;
    if(!dt)return 0;
    clock+=dt;
    const blend=1-Math.exp(-dt*17);
    motion=mix(motion,unit((speed+pivot/dt)*2.8),blend);
    run=mix(run,unit((speed-1.35)/1.6),blend);
    flight=mix(flight,+dog.air,1-Math.exp(-dt*25));
    sniff=mix(sniff,+(dog.card.sniff-tick>102),blend);
    if(wasAir&&!dog.air)land=1;
    wasAir=dog.air;
    const stride=size*(.475+.31*run),duty=.55-.21*run;
    if(!dog.air)cycle=(cycle+Math.sign(forward||1)*Math.max(travel,pivot)/stride)%1;
    const step=Math.cos(tau*2*cycle),moving=motion*(1-flight);
    const bounce=moving*(.007+.009*run)*step;
    const compression=land*.033;
    land*=Math.exp(-dt*13);
    const breathing=.003*Math.sin(clock*3.6);
    const lift=bounce+breathing-compression;
    body.position.y=rest+lift;
    body.rotation.x=flight*vy*.053-.06*sniff-.09*land;
    for(const {leg,length,rear,side} of legs){
      const offset=(side?.5:0)+(rear?.68-.18*run:0);
      const [reach,rise]=paw(cycle+offset,stride,duty,.045+.036*run);
      const pivoting=pivot>travel&&side?-1:1;
      const back=reach*motion*pivoting;
      const down=length+lift-rise*motion+leg.position.z*(-body.rotation.x);
      const tuck=rear?.7:-.68;
      leg.rotation.x=mix(-Math.atan2(back,down),tuck+vy*.095,flight);
      leg.scale.y=mix(Math.hypot(back,down)/length,.84,flight);
    }
    const nod=moving*.042*step;
    head.rotation.set(nod+breathing*5-.5*sniff+.06*sniff*Math.sin(clock*19),.04*Math.sin(clock*2.3),.04*moving*Math.sin(tau*cycle));
    tail.rotation.set(.12*step*moving,.67*Math.sin(clock*(5+size)+moving*.55),.15*Math.cos(clock*6));
    const flap=flight*.34+moving*(.12-.16*step)+land*.19+.032*Math.sin(clock*5);
    left.rotation.z=-flap;right.rotation.z=flap;
    jaw.rotation.x=-.1*moving;
    return bounce*.8;
  };
}
