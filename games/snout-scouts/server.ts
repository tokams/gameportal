import type {Game} from '../../server/module.ts';
import {physicsBusy} from '../../server/physics-worker.ts';
import {defaults,settings,ScoutLobby} from './lobby.ts';
import {ScoutMatch} from './match.ts';

export const scouts:Game={
  id:'snout-scouts',namespace:'snout',min:2,max:8,settings,defaults,available:()=>true,
  expireSeats:true,engineError:'snout.engineFail',createLobby:()=>new ScoutLobby(),
  startBlocker:()=>physicsBusy()?'snout.busy':undefined,
  createMatch(_players,_settings,_locale,now,lobby){
    if(!(lobby instanceof ScoutLobby)||!lobby.ready)throw Error('Hunt is not ready');
    return new ScoutMatch(lobby,now);
  }
};
