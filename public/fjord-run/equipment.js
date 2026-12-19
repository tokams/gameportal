// The mesh, suspension rays and shader use the same axle geometry.
export const segments=16;
function axle(x,z,radius,width) {
  return Object.freeze({x,z,radius,width,height:radius*Math.cos(Math.PI/segments)});
}
export const front=axle(.801,-.785,.262,.308),rear=axle(.844,.795,.330,.396);
export const axles=[front,front,rear,rear];

const bodies={sprintBody:[-2,4],classic:[0,0],arrow:[2,-4]};
const tyres={grip:[-1,3],standard:[0,0],speedTyres:[1,-3]};
export const bodyNames=Object.keys(bodies),tyreNames=Object.keys(tyres);

export function equipment(body='classic',tyre='standard') {
  const [bodySpeed,launch]=bodies[body], [tyreSpeed,grip]=tyres[tyre];
  const kmh=100+bodySpeed+tyreSpeed, target=kmh/3.6;
  return Object.freeze({body,tyre,kmh,launch,grip,target,
    sustaining:1.5*target*target+6*target});
}
export const stock=equipment();
