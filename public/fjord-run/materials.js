// Multipliers against stock dry asphalt. Tyre grip and garage tuning remain independent.
function material(traction,lateral,rolling,braking,texture) {
  return {traction,lateral,rolling,braking,texture};
}
export const materials={
  asphalt:material(1,1,1,1,'asphalt'),
  gravel:material(.76,.73,1.6,.81,'gravel'),
  dirt:material(.69,.64,2,.72,'dirt'),
  grass:material(.55,.55,4,.63,'grass'),
  mud:material(.4,.37,6,.54,'mud'),
  snow:material(.58,.49,2.1,.55,'snow'),
  ice:material(.23,.19,1.1,.2,'ice'),
  sand:material(.46,.5,5,.64,'sand'),
  slick:material(.32,.32,1,1,'slick'),
};

export function tunedMaterials(tune) {
  return {...materials,
    grass:{...materials.grass,traction:tune.grassGrip,lateral:tune.grassGrip,rolling:tune.grassDrag,braking:1},
    slick:{...materials.slick,traction:tune.slickGrip,lateral:tune.slickGrip}};
}
