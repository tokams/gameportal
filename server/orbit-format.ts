// An Orbit template contains a 256-entry RGB palette followed by individually
// compressed frames (uint32 LE length, LZ4 payload). Each pixel stores
// the light and dark palette indices, then a uint16 LE row-major module index.
export const side = 480;
export const clips = {
  intro: {delay:50, frames:76},
  loop: {delay:70, frames:72}
};
export type Clip = keyof typeof clips;
export const introMs = clips.intro.delay*clips.intro.frames;
export function template(size:number,clip:Clip) {
  return new URL('./orbit-'+size+'-'+clip+'.orbit',import.meta.url);
}
