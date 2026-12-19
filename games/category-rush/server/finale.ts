import {finaleRules as rules,type Highlight,type Settlement} from './highlights.ts';

function members(a:Highlight) {return [...new Set(a.leaders.flatMap(l=>l.ids))];}
function shuffleKey(seed:string,key:string) {
  let value=0;
  for(const ch of seed+key) value=Math.imul(value^ch.charCodeAt(0),16777619);
  return value>>>0;
}

export function feature(awards:Highlight[],seed:string) {
  const pool=awards.filter(a=>a.family!=='final');
  const scenes:Highlight[]=[];
  const seen=new Set<string>(),families=new Set<string>();
  function take(a:Highlight) {
    scenes.push(a);
    pool.splice(pool.indexOf(a),1);
    members(a).forEach(id=>seen.add(id));
    families.add(a.family);
  }
  const twins=pool.find(a=>a.key==='twins');
  if(twins) take(twins);
  while(scenes.length<rules.scenes) {
    const recognition=scenes.filter(a=>!a.points).length;
    const paying=pool.filter(a=>a.points);
    const wantPersonal=scenes.at(-1)?.family!=='personal';
    const candidates=pool.filter(a=>{
      if(a.points) return true;
      if(recognition>=rules.cosmetic || paying.length>=rules.scenes-scenes.length) return false;
      const ids=members(a);
      return ![...scenes,...paying].some(b=>{
        const other=members(b);
        return ids.length===other.length && ids.every(id=>other.includes(id)) &&
          (a.family===b.family || a.leaders[0].round===b.leaders[0].round);
      });
    });
    if(!candidates.length) break;
    const priority=(a:Highlight)=>Number(wantPersonal===(a.family==='personal'))*100+
      Number(!!a.points)*50+members(a).filter(id=>!seen.has(id)).length*2+Number(!families.has(a.family));
    candidates.sort((a,b)=>priority(b)-priority(a)||shuffleKey(seed,a.key)-shuffleKey(seed,b.key));
    take(candidates[0]);
  }
  return scenes;
}

type Beat={kind:'intro'|'count'|'reveal'|'podium'|'highlights'|'award'|'breakdown'|'add'|'move';
  duration:number;rank?:number;target?:number;countMs?:number;award?:Highlight};
const time=rules.timing;
function timeline(result:Settlement,seed:string) {
  const beats:Beat[]=[{kind:'intro',duration:time.intro}];
  for(const rank of [...new Set(result.before.map(r=>r.rank))].reverse()) {
    const [countMs,hold,land]=time.places[rank<=3?rank:0];
    const target=result.before.find(r=>r.rank===rank)!.score;
    beats.push({kind:'count',rank,target,countMs,duration:countMs+hold},{kind:'reveal',rank,duration:land});
  }
  beats.push({kind:'podium',duration:time.podium});
  const chosen=feature(result.awards,seed);
  if(chosen.length) beats.push({kind:'highlights',duration:time.highlights});
  for(const award of chosen) beats.push({kind:'award',award,duration:award.key==='twins'?time.twins:time.award});
  beats.push({kind:'breakdown',duration:time.breakdown});
  if(result.breakdown.some(p=>p.bonus)) beats.push({kind:'add',duration:time.add},{kind:'move',duration:time.move});
  return beats;
}

export class Finale {
  private beats:Beat[];
  private index=0;
  private started:number;
  private page='standings';
  private letters:string[];
  private result:Settlement;
  constructor(result:Settlement,now:number,seed:string,letters:string[]) {
    this.result=result;
    this.letters=letters;
    this.beats=timeline(result,seed);
    this.started=now;
  }
  get finished() {return this.index===this.beats.length;}
  resume(duration:number) {this.started+=duration;}
  advance(now:number) {
    const initial=this.index;
    while(!this.finished && now-this.started>=this.beats[this.index].duration) {
      this.started+=this.beats[this.index++].duration;
    }
    return initial!==this.index;
  }
  control(input:unknown) {
    if(!input || typeof input!=='object' || !('type' in input)) return;
    if(input.type==='skipFinale' && !this.finished) {
      this.index=this.beats.length;
      return 'changed' as const;
    }
    if(input.type==='resultsPage' && this.finished && 'page' in input &&
      (input.page==='standings'||input.page==='awards'||input.page==='stats') && this.page!==input.page) {
      this.page=input.page;
      return 'changed' as const;
    }
  }
  view(now:number,self?:string) {
    const {roster,before,standings,breakdown,awards,stats}=this.result;
    const mine=(a:Highlight)=>!self || a.leaders.some(row=>row.ids.includes(self));
    if(this.finished) {
      return {phase:'scores',roster,ranking:standings,page:self?undefined:this.page,
        awards:awards.filter(mine),stats:stats.filter(p=>!self || p.id===self)};
    }
    const b=this.beats[this.index];
    const elapsed=now-this.started;
    const base={phase:'finale',beat:b.kind,revision:this.index+1,started:this.started,elapsed,duration:b.duration};
    const shown=this.beats.slice(0,this.index+1).flatMap(s=>s.award && mine(s.award)?[s.award]:[]);
    const revealed=before.filter(p=>b.rank?p.rank>b.rank || (p.rank===b.rank && b.kind==='reveal'):b.kind!=='intro');
    const identities=(ids:string[])=>roster.filter(p=>ids.includes(p.id));
    if(self) {
      const spot=revealed.find(p=>p.id===self);
      const people=shown.flatMap(a=>a.leaders.flatMap(l=>[...l.ids,...(l.partners??[])]));
      return {...base,spot,shown,roster:identities(spot?[self,...people]:people)};
    }
    if(b.kind==='breakdown' || b.kind==='add' || b.kind==='move') {
      return {...base,roster,breakdown,ranking:b.kind==='move'?standings:undefined};
    }
    return {...base,rank:b.rank,target:b.target,countMs:b.countMs,revealed,shown,
      letters:b.kind==='intro'||b.kind==='podium'?this.letters.slice(-6):undefined,
      roster:identities(revealed.map(p=>p.id)),award:b.award};
  }
}
