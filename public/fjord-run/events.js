import {clamp,deltaAngle,line,total,wrap} from './track.js';
import {sprintFinish} from './road.js';
import {stock} from './equipment.js';
import {islandPilot} from './navigation.js';
import {dt} from './vehicle.js';

const idle={steer:0,throttle:0};
const gap=(a,b)=>wrap(b.station-a.station+total/2,total)-total/2;
const mix=(a,b,k)=>a+(b-a)*k;

// A separate racing policy. The automatic benchmark keeps its original inputs.
export function pilot(car,field) {
  const speed=Math.max(0,car.speed),s=car.station;
  const lane=(car.id%2?1:-1)*[2.3,2.8,1.9,2.5][car.id>>1];
  const nearby=field.filter(b=>b.active && b!==car && Math.abs(gap(car,b))<22);
  const ahead=nearby.filter(b=>gap(car,b)>0 && Math.abs(car.x-b.x)<2.35)
    .sort((a,b)=>gap(car,a)-gap(car,b))[0];
  let aim=lane,goal=car.build.target;
  // Plan enough braking distance for each upcoming bend.
  for(let d=0;d<=42;d+=7){
    const turn=Math.abs(deltaAngle(line(s+d+12).rot,line(s+d).rot));
    const safe=12*(11.4-.25*(car.id%3))/Math.max(.01,turn);
    goal=Math.min(goal,Math.sqrt(safe+16*Math.max(0,d-4)));
  }
  if(ahead && gap(car,ahead)<16 && ahead.speed<speed+1.5){
    const pass=[-3.6,0,3.6].filter(x=>nearby.every(b=>Math.abs(b.x-x)>2.5 || gap(car,b)<-6))
      .sort((a,b)=>Math.abs(car.x-a)-Math.abs(car.x-b))[0];
    if(pass!==undefined) aim=pass;
    if(pass===undefined || gap(car,ahead)<6){
      const space=gap(car,ahead)-(pass===undefined?4:3);
      goal=Math.min(goal,Math.max(0,ahead.speed+1.2*space));
    }
  }
  const target=line(s+7+.29*speed,aim);
  const error=deltaAngle(Math.atan2(target.x-car.pos.x,car.pos.z-target.z),car.yaw);
  return {steer:clamp(error*3.8-.14*car.yawRate,-1,1),
    throttle:clamp(Math.min(.75,goal*.12)+(goal-speed)*.7,0,1),brake:speed>goal+1};
}

export class Circuit {
  constructor(sim,seats,count=8,opponentPace=1) {
    this.opponentPace=opponentPace;
    this.sim=sim;
    this.seats=seats;
    this.course=sim.road.course;
    this.laps=this.course?.laps??3;
    this.rows=Array.from({length:count},(_,id)=>({id,lapStart:null,best:null,time:null,finalUntil:0}));
    this.finished=[];
    this.grace=null;
    sim.spawn(this.rows.map(({id})=>({station:-3-5*(id>>1),lane:id%2?2.4:-2.4,
      build:seats[id]?.build??stock})),seats.length,true);
    this.rank();
  }

  rank() {
    const cars=this.sim.current;
    const {progress}=this.sim;
    const racing=cars.filter(c=>c.active).sort((a,b)=>b.laps-a.laps ||
      progress[b.id].next-progress[a.id].next || b.s-a.s || a.id-b.id);
    this.order=[...this.finished,...racing.map(c=>c.id)];
    this.order.forEach((id,i)=>{
      this.rows[id].rank=cars[id].rank=i+1;
    });
  }

  score(start) {
    const crossed=[];
    for(const car of this.sim.current){
      const {crossing,id}=car;
      if(!car.active || !crossing || crossing.target!==0)continue;
      const row=this.rows[id],time=start+dt*crossing.fraction;
      if(!crossing.start) {
        const lap=time-row.lapStart;
        row.best=row.best===null?lap:Math.min(lap,row.best);
        if(car.laps===this.laps-1)row.finalUntil=time+2;
        if(car.laps===this.laps) {row.time=time;crossed.push(row);}
      }
      row.lapStart=time;
    }
    crossed.sort((a,b)=>a.time-b.time || a.id-b.id);
    for(const {id} of crossed) {
      this.finished.push(id);
      this.sim.retire(id);
    }
    this.rank();
    if(this.seats.length && this.grace===null && this.seats.every((_,id)=>this.rows[id].time!==null))
      this.grace=Math.max(...this.rows.slice(0,this.seats.length).map(r=>r.time))+30;
    return this.finished.length===this.rows.length || (this.grace!==null && start+dt>=this.grace);
  }

  step(keys,start) {
    return this.drive(this.seats.map((seat,id)=>this.sim.input(id,keys,seat.auto)),start);
  }
  drive(controls,start) {
    const {sim,seats}=this;
    const inputs=sim.current.map((car,id)=>!car.active?idle:seats[id]
      ?controls[id]:this.course?islandPilot(car,sim.current,this.course,this.opponentPace):pilot(car,sim.current));
    sim.move(inputs,seats.length,true);
    return this.score(start);
  }
}

export class FreeRoam {
  grace=null;
  constructor(sim,seats) {
    this.sim=sim;
    this.seats=seats;
    this.rows=seats.map((_,id)=>({id,time:null}));
    sim.spawn(seats.map(({build},id)=>({station:id,lane:0,build})),seats.length);
  }
  step(keys) {
    return this.drive(this.seats.map(({auto},id)=>this.sim.input(id,keys,auto)));
  }
  drive(controls) {
    this.sim.move(controls,this.seats.length,true);
    return false;
  }
}

export class Sprint {
  constructor(sim,seats) {
    this.sim=sim;
    this.seats=seats;
    this.rows=seats.map((_,id)=>({id,reaction:null,sixty:null,ninety:null,speed:null,time:null,dnf:false}));
    sim.spawn(seats.map(({build},id)=>({station:0,lane:id?3:-3,build})),seats.length);
  }

  step(keys,start) {
    const {sim,rows}=this;
    const inputs=rows.map(row=>{
      if(row.dnf)return idle;
      if(row.time!==null)return {...idle,brake:clamp((start-row.time)/.45,0,1)};
      const input=sim.input(row.id,keys,this.seats[row.id].auto);
      if(input.throttle && row.reaction===null)row.reaction=start;
      return input;
    });
    sim.move(inputs,this.seats.length);
    for(const row of rows){
      if(row.time!==null || row.dnf)continue;
      const {id}=row,a=sim.previous[id],b=sim.current[id];
      const crossing=a.s<sprintFinish && b.s>=sprintFinish;
      const f=crossing?(sprintFinish-a.s)/(b.s-a.s):1;
      if(Math.abs(mix(a.x,b.x,f))>6.55 || b.s< -10 || b.pos.y< -1){
        row.dnf=true;
        sim.retire(id);
        continue;
      }
      if(row.reaction!==null)for(const [key,kmh] of [['sixty',60],['ninety',90]]){
        const target=kmh/3.6;
        if(row[key]===null && a.speed<target && b.speed>=target){
          const split=(target-a.speed)/(b.speed-a.speed);
          if(split<=f)row[key]=start+dt*split-row.reaction;
        }
      }
      if(crossing) {
        row.time=start+dt*f;
        row.speed=mix(a.speed,b.speed,f)*3.6;
      }
    }
    sim.rank();
    return rows.every(r=>r.dnf || r.time!==null);
  }
}
