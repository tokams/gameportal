// SI units in the solver, degrees for user-facing steering settings.
export const fields = Object.freeze({
  steerRate: [125,40,240,5,'°/s'],
  returnRate: [155,40,300,5,'°/s'],
  angle: [32,15,50,1,'°'],
  sensitivity: [.17,.05,.3,.01,'s/m'],
  front: [1,.6,1.6,.05,'×'],
  rear: [1,.6,1.6,.05,'×'],
  grassGrip: [.55,.15,1,.05,'×'],
  slickGrip: [.32,.1,1,.05,'×'],
  grassDrag: [4,1,9,.5,'×'],
  mass: [240,150,360,10,'kg'],
  center: [.28,.16,.5,.02,'m'],
  yawDamping: [1.5,0,5,.25,'/s'],
  engine: [2500,600,2600,50,'N'],
  brake: [2800,800,4500,100,'N'],
  drag: [1.5,.5,4,.1,'kg/m'],
  reverse: [6,2,10,.5,'m/s'],
  travel: [.21,.14,.3,.01,'m'],
  spring: [15500,12000,25000,500,'N/m'],
  compression: [1350,600,2500,50,'Ns/m'],
  rebound: [1750,600,2700,50,'Ns/m'],
  gravity: [9.81,6.81,13.81,.5,'m/s²'],
  wallBounce: [.15,0,.65,.05,'×'],
  kartBounce: [.25,0,.65,.05,'×'],
});
const defaults=Object.fromEntries(Object.entries(fields).map(([key,[value]])=>[key,value]));
export const presets=Object.freeze(Object.fromEntries(
  Object.entries({A:1.15,B:1,C:.8}).map(([id,rear])=>[id,Object.freeze({...defaults,rear})])
));
