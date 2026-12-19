import {isMainThread} from 'node:worker_threads';

// V8 compiles Rapier's first step with a large temporary allocation. Populate its
// process-wide module cache on both sites before loading assets. Workers inherit
// the Docker entry point's --import flag and must skip this allocation.
if(isMainThread){
  const {default:R}=await import('@dimforge/rapier3d-compat');
  await R.init();
  const empty=new R.World({x:0,y:-9.81,z:0});
  empty.step();
  empty.free();
}
