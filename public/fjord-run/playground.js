import {Race} from './race.js';
import {fields,presets} from './tune.js';
import {wrap,clamp} from './track.js';

const storageKey='gameportal.race.tune';
const names=Object.keys(presets);
const schema=1;
const groups={steerRate:'steering',front:'tires',mass:'body',engine:'power',travel:'suspension',gravity:'world'};
const format=n=>String(Number(n.toFixed(3)));

function valid(record,version) {
  if(record?.schema!==schema || record.engine!==version || !names.includes(record.baseline) ||
      !record.values || Object.keys(record.values).length!==Object.keys(fields).length) return false;
  return Object.entries(fields).every(([key,[,min,max]])=>{
    const n=record.values[key];
    return Number.isFinite(n) && n>=min && n<=max;
  });
}

export class Playground extends Race {
  baseline='B';
  values={...presets.B};
  status='';
  telemetry=false;
  auto=true;
  dirty=false;
  constructor(sim,storage=()=>globalThis.localStorage,width) {
    super(sim,width);
    this.storage=storage;
    this.version=sim.version;
    this.restore(true);
    if(this.dirty) this.retry();
  }
  get rows() {
    return [
      ['preset',{key:'preset'+this.baseline}],
      ['retryCorner','>'],['resume','>'],['save','>'],
      ['restore','>'],['defaults','>'],
      ['camera',{key:this.view}],['throttle',{key:this.auto?'auto':'manual'}],
      ['telemetry',{key:this.telemetry?'on':'off'}],['stationary','>'],
      ['reference','>'],['physics','>'],
      ['quick','>'],['sprint','>'],['worlds','>'],
      ...Object.entries(fields).map(([key,[,,,,unit]])=>[key,format(this.values[key])+' '+unit]),
    ];
  }
  get detail() {
    const [key]=this.rows[this.selection];
    if(!fields[key]) return;
    const base=presets[this.baseline][key],change=this.values[key]-base;
    let group;
    for (const name of Object.keys(fields)) {
      if(groups[name]) group=groups[name];
      if(name===key) break;
    }
    return {group,base:format(base),change:(change>0?'+':'')+format(change),unit:fields[key][4]};
  }
  setTune(name,values=presets[name]) {
    this.baseline=name;
    this.values={...values};
    this.dirty=true;
  }
  withStorage(action) {
    try {
      const storage=this.storage();
      if(storage) return action(storage);
    } catch(error) {
      if(!['SecurityError','QuotaExceededError'].includes(error.name)) throw error;
    }
    this.status='sessionOnly';
  }
  restore(initial=false) {
    const raw=this.withStorage(storage=>storage.getItem(storageKey));
    if(raw===undefined) return;
    if(raw===null) {
      if(!initial) this.status='noSave';
      return;
    }
    let record;
    try {record=JSON.parse(raw);}
    catch(error) {
      if(!(error instanceof SyntaxError)) throw error;
    }
    if(!valid(record,this.version)) {
      this.status='invalid';
      return;
    }
    this.setTune(record.baseline,record.values);
    this.status='loaded';
  }
  save() {
    const record={schema,engine:this.version,baseline:this.baseline,values:this.values};
    if(!valid(record,this.version)) throw Error('Invalid tune');
    this.withStorage(storage=>{
      storage.setItem(storageKey,JSON.stringify(record));
      this.status='saved';
    });
  }
  retry(stationary=false) {
    this.sim.tune={...this.values};
    this.sim.auto=this.auto;
    this.dirty=false;
    this.reset(stationary);
    this.phase='drive';
  }
  resume() {
    if(this.dirty) return this.retry();
    this.sim.auto=this.auto;
    this.phase='drive';
    this.last=undefined;
  }
  choose(row,dir=0) {
    this.selection=row;
    const [key]=this.rows[row];
    if(this.status!=='sessionOnly' && this.status!=='invalid') this.status='';
    if(fields[key]) {
      const [,min,max,inc]=fields[key];
      this.values[key]=dir?clamp(Number((this.values[key]+dir*inc).toFixed(3)),min,max):presets[this.baseline][key];
      this.dirty=true;
      return;
    }
    switch(key) {
      case 'preset':
        if(dir) this.setTune(names[wrap(names.indexOf(this.baseline)+dir,names.length)]);
        else this.retry();
        break;
      case 'camera': this.cameras=3-this.cameras; break;
      case 'throttle': this.auto=!this.auto; break;
      case 'telemetry': this.telemetry=!this.telemetry; break;
      default:
        if(dir) return;
        switch(key) {
          case 'resume': this.resume(); break;
          case 'retryCorner': this.retry(); break;
          case 'stationary': this.retry(true); break;
          case 'save': this.save(); break;
          case 'restore': this.restore(); break;
          case 'defaults':
            this.setTune(this.baseline);
            if(this.status!=='sessionOnly') this.status='resetTune';
            break;
          default: return key;
        }
    }
  }
  press(key) {
    if (key==='KeyR') return this.retry();
    if (this.panes===1 && ['KeyA','KeyB','KeyC'].includes(key)) {
      this.setTune(key.slice(-1));
      return this.retry();
    }
    if(this.phase==='menu') {
      if(key==='Escape') return this.resume();
      if(key==='Enter') return this.choose(this.selection);
      if(key==='ArrowLeft'||key==='ArrowRight') return this.choose(this.selection,key==='ArrowRight'?1:-1);
      if(key==='ArrowUp'||key==='ArrowDown')
        this.selection=wrap(this.selection+(key==='ArrowUp'?-1:1),this.rows.length);
      return;
    }
    if(key==='Enter'||key==='Escape') return this.openMenu();
    if(key==='ArrowUp' && this.auto) return this.retry();
    if(key==='Digit1'||key==='Digit2') {
      this.cameras=Number(key.slice(-1));
      this.release();
      return;
    }
    this.sim.press(key,this.panes);
    this.keys.add(key);
  }
  interrupt() {
    super.interrupt();
    if(this.phase==='drive') this.openMenu();
  }
}
