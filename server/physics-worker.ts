import {Worker} from 'node:worker_threads';

// Both real-time 3D games share the relay allowance, including async teardown.
const limit=process.constrainedMemory();
let active=0;
export function physicsBusy(){
  return limit>0 && limit<=128*1024*1024 && active>0;
}
export function physicsWorker(url:URL,workerData:object){
  if(physicsBusy())throw Error('Physics capacity exhausted');
  const worker=new Worker(url,{workerData});
  active++;
  worker.once('exit',()=>active--);
  return worker;
}
