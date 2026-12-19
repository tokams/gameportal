import type R from '@dimforge/rapier3d-compat';
import type {SHAPES} from './rules.mjs';

export type Shape = keyof typeof SHAPES;
export type Target = {id:number|null,x:number,y:number,width:number};
export type Pose = {id:number,shape:Shape,x:number,y:number,angle:number,width?:number};
export type Contact = {width:number,offset:number,x:number,y:number,tick:number};
export type Fracture = Omit<Pose,'width'> & {tick:number,beforeWidth:number,keptWidth:number,shift:number};
export type Settlement = {
  lost:number,removed:number[],onTarget:boolean,contact:Contact|null,ticks:number,
  targetId:number|null,height:number,fracture?:Fracture|null
};
export const TICK_HZ:60;
export function createTowerWorld(engine:typeof R, variant:'classic'|'breakaway'):{
  release(id:number,shape:Shape,seconds:number):void;
  step():Settlement|null;
  target():Target;
  frame():Pose[];
  contact():Contact|null;
  fracture():Fracture|null;
  dispose():void;
};
