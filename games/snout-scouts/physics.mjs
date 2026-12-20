import {parentPort,workerData} from 'node:worker_threads';
import R from '@dimforge/rapier3d-compat';
import {Hunt} from './hunt.mjs';

await R.init();
const hunt=new Hunt(workerData.settings,workerData.count,workerData.seed);
parentPort.postMessage({...hunt.frame(),bindings:hunt.bindings});
parentPort.on('message',({target,commands,reset})=>{
  if(reset)hunt.reset();
  while(hunt.tick<target&&!hunt.end){
    const inputs=hunt.dogs.map(()=>[]);
    for(const c of commands)if(c.at===hunt.tick+1)inputs[c.index].push(c);
    hunt.step(inputs);
  }
  parentPort.postMessage(hunt.frame());
});
