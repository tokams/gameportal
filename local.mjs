import {createPortal} from './server/main.ts';
import {games} from './server/registry.ts';

const host='127.0.0.1', port=8080;
const origin='http://'+host+':'+port;
createPortal(origin,'local',games).listen(port,host,()=>{
  console.log('Gameportal',origin+'/');
  console.log('Controller',origin+'/join');
  console.log('Standalone map',origin+'/fjord-run/playground?mode=worlds');
});
