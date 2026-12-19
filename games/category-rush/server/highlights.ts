import type {Player} from '../../../server/module.ts';

export const finaleRules={
  points:{twins:1,uniqueWords:3,firsts:2,hot:2,fastWin:1,winRun:1},
  minimum:{twins:2,uniqueWords:2,firsts:2,hot:2,winRun:2,handshake:2,inseparable:2,opposites:3,
    twoUnique:2,trading:3,reunion:2,wavelength:2,partners:2,minds:3,trio:2,crowd:3,
    originals:3,uniqueRun:2,allRounder:2,rebound:2,alternating:3,specialist:2},
  twinsPlayers:3,distinctWinners:2,bonusRounds:2,lateMs:1000,nearMs:1000,telepathyMs:500,
  fullGame:3,finishRounds:3,finishMinimum:4,oddGroup:3,splitGroup:2,lastTwoPlayers:3,
  samples:3,scenes:6,cosmetic:2,statsPerPage:2,awardsPerPage:3,
  // The curtains close during the count. Hold the score in silence, then open on the player.
  // Index zero covers places below the podium. Each tuple is [count, hold, entrance].
  timing:{intro:2800,places:[[2250,850,3100],[3200,1300,4500],[2750,1100,3900],[2500,1000,3600]],
    stats:5600,highlights:2100,award:4800,twins:6200,collection:6800,
    podium:4000,breakdown:4300,add:3800,move:2500,change:6000}
} as const;

export type Mode='classic'|'rush';
export type Fact={id:string;points:number;reason:string;ms?:number;sequence?:number;revised?:boolean;
  group?:number;size?:number;word?:string;typed?:string;spelling?:string};
export type Round={category:string;letter:string;example:string;limit:number;first?:string;entries:Fact[]};
type Sample={round:number;word:string;typed:string[]};
export type Evidence={ids:string[];value:number;round?:number;word?:string;times?:number[];
  categories?:string[];partners?:string[];samples?:Sample[];total?:number;count?:number;category?:string;letter?:string};
type Family='pair'|'group'|'personal'|'final';
export type Highlight={key:string;family:Family;leaders:Evidence[];points:number;shared:boolean};
type Offer=(key:string,ids:string[],value:number,proof?:Partial<Omit<Evidence,'ids'|'value'>>)=>void;
const rules=finaleRules;
const minimum:Readonly<Record<string,number>>=rules.minimum;
const payouts:Readonly<Record<string,number>>=rules.points;
const lowest=new Set(['telepathy','photo','tough','sprint','lightning','thinker','margin','shortest','fastWin','buzzer']);
const distinct=<T>(values:T[])=>[...new Set(values)];
const correct=(x:Fact)=>x.points>0;
const byId=(r:Round,id:string)=>r.entries.find(e=>e.id===id)!;
const lastSecond=(r:Round,e:Fact)=>correct(e) && r.limit-e.ms!<=rules.lateMs;
const duration=(e:Fact)=>e.ms!;
function runs(flags:boolean[],visit:(length:number,start:number)=>void) {
  let start=0;
  for(let i=0;i<=flags.length;i++) if(!flags[i]) {
    if(i>start) visit(i-start,start);
    start=i+1;
  }
}
function alternating(winners:(string|undefined)[],a:string,b:string) {
  let count=0,best=0,previous;
  for(const id of winners) {
    count=id!==a && id!==b?0:previous===id?1:count+1;
    previous=id;
    best=Math.max(best,count);
  }
  return best;
}
function totals(history:Round[],id:string) {
  let score=0;
  return history.map(r=>score+=byId(r,id).points);
}
function ranking(ids:string[],values:Map<string,number>) {
  const order=[...ids].sort((a,b)=>values.get(b)!-values.get(a)!);
  return order.map(id=>({id,score:values.get(id)!,rank:1+order.findIndex(p=>values.get(p)===values.get(id))}));
}

function pairs(history:Round[],ids:string[],mode:Mode,offer:Offer) {
  const winners=history.map(r=>r.first);
  for(const [i,a] of ids.entries()) for(const b of ids.slice(i+1)) {
    const pair=[a,b],alt=alternating(winners,a,b);
    if(mode==='rush') {
      if(winners.includes(a) && winners.includes(b)) offer('rivals',pair,winners.filter(id=>id===a||id===b).length);
      offer('alternating',pair,alt);
      continue;
    }
    offer('trading',pair,alt);
    const together=history.map((r,j)=>{
      const x=byId(r,a),y=byId(r,b),both=correct(x)&&correct(y);
      const match=both && x.group===y.group;
      const gap=both?Math.abs(x.ms!-y.ms!):Infinity;
      if(match && gap<=rules.telepathyMs) offer('telepathy',pair,gap,{round:j+1,word:x.word,times:[x.ms!,y.ms!]});
      const firstTwo=r.entries.filter(correct).sort((p,q)=>p.ms!-q.ms! || p.sequence!-q.sequence!).slice(0,2);
      if(both && !match && gap<=rules.nearMs && firstTwo.every(e=>pair.includes(e.id)))
        offer('photo',pair,gap,{round:j+1,times:[x.ms!,y.ms!]});
      return {r,x,y,both,match,gap,j};
    });
    const shared=together.filter(t=>t.match);
    const samples=shared.slice(0,rules.samples).map(({x,y,j})=>({round:j+1,word:x.word!,typed:[x.typed!,y.typed!]}));
    offer('twins',pair,shared.length,{samples,total:history.length});
    offer('handshake',pair,shared.filter(t=>t.x.size===2).length);
    runs(together.map(t=>t.match),(n,start)=>offer('inseparable',pair,n,{round:start+1}));
    offer('spellingPair',pair,shared.filter(t=>t.x.spelling!==t.y.spelling).length);
    if(!shared.length) offer('opposites',pair,together.filter(t=>t.both).length);
    offer('twoUnique',pair,together.filter(t=>t.x.reason==='unique' && t.y.reason==='unique').length);
    offer('lastTwo',pair,together.filter(t=>t.both && t.r.entries.length>=rules.lastTwoPlayers &&
      t.r.entries.filter(correct).length===2).length);
    runs(together.map(t=>correct(t.x)||correct(t.y)),(n,start)=>{
      const segment=together.slice(start,start+n);
      if(segment.some(t=>!correct(t.x)) && segment.some(t=>!correct(t.y))) offer('duo',pair,n,{round:start+1});
    });
    const left=totals(history,a),right=totals(history,b),delta=left.map((v,i)=>v-right[i]);
    offer('side',pair,delta.filter((d,i)=>!d && left[i]>0).length);
    offer('swap',pair,delta.filter((d,i)=>i && d*delta[i-1]<0).length);
    offer('together',pair,together.filter(t=>lastSecond(t.r,t.x)&&lastSecond(t.r,t.y)).length);
    for(let n=1;n<shared.length;n++) offer('reunion',pair,shared[n].j-shared[n-1].j-1,{round:shared[n].j+1});
    const categories=distinct(shared.map(t=>t.r.category));
    offer('wavelength',pair,categories.length,{categories});
    offer('partners',pair,together.filter(t=>t.gap<=rules.nearMs).length);
  }
}

function groups(history:Round[],ids:string[],offer:Offer) {
  const trios=new Map<string,{members:string[];count:number}>();
  const words=new Map<string,{category:string;word:string;members:Set<string>}>();
  history.forEach((r,i)=>{
    const good=r.entries.filter(correct),total=r.entries.length,round=i+1;
    const sets=distinct(good.map(e=>e.group)).map(k=>good.filter(e=>e.group===k)).sort((a,b)=>b.length-a.length);
    const eligible=good.filter(e=>ids.includes(e.id)).map(e=>e.id);
    const proof={round,category:r.category,letter:r.letter};
    offer('tough',ids,good.length/total,{...proof,count:good.length,total,word:good.length?undefined:r.example});
    if(good.length===total) {
      if(sets.length===1) offer('unanimous',ids,total,{...proof,word:good[0].word});
      if(sets.length===total) offer('originals',ids,total,proof);
      offer('sprint',ids,Math.max(...good.map(duration)),proof);
    }
    if(sets.length===2) {
      if(sets[0].length>=rules.oddGroup && sets[1].length===1)
        offer('odd',[sets[1][0].id],sets[0].length,{...proof,word:sets[1][0].word});
      if(sets[0].length===sets[1].length && sets[0].length>=rules.splitGroup)
        offer('split',eligible,sets[0].length,{...proof,word:sets.map(s=>s[0].word).join(' / ')});
    }
    for(const group of sets) {
      const word=group[0].word!,category=r.category;
      const members=group.map(e=>e.id).filter(id=>ids.includes(id));
      offer('minds',members,group.length,{...proof,word});
      const key=category+'\0'+word;
      const record=words.get(key)??{category,word,members:new Set<string>()};
      members.forEach(id=>record.members.add(id));
      words.set(key,record);
      for(const [a,x] of members.entries()) for(let b=a+1;b<members.length;b++) for(const z of members.slice(b+1)) {
        const triple=[x,members[b],z],key=triple.join(',');
        const rec=trios.get(key)??{members:triple,count:0};
        rec.count++;
        trios.set(key,rec);
      }
    }
  });
  for(const {category,word,members} of words.values()) offer('crowd',[...members],members.size,{category,word});
  for(const {members,count} of trios.values()) offer('trio',members,count);
  runs(history.map(r=>r.entries.every(correct)),(n,start)=>offer('house',ids,n,
    {round:start+1,categories:history.slice(start,start+n).map(r=>r.category)}));
}

function personal(history:Round[],ids:string[],mode:Mode,offer:Offer) {
  const half=Math.ceil(history.length/2)-1;
  const scores=ids.map(id=>totals(history,id));
  const ranksAt=(i:number)=>ranking(ids,new Map(ids.map((id,j)=>[id,scores[j][i]])));
  const midway=ranksAt(half),before=ranksAt(history.length-1);
  const winners=new Set(history.flatMap(r=>r.first && ids.includes(r.first)?[r.first]:[]));
  for(const id of ids) {
    const self=[id],all=history.map(r=>byId(r,id)),good=all.filter(correct);
    const categories=distinct(history.filter((_,i)=>correct(all[i])).map(r=>r.category));
    const wins=history.map(r=>r.first===id);
    if(mode==='rush') {
      runs(wins,(n,start)=>offer('winRun',self,n,{round:start+1}));
      offer('tour',self,categories.length,{categories});
      for(const category of categories) offer('specialist',self,history.filter(r=>r.category===category&&r.first===id).length,{category});
    } else {
      offer('uniqueWords',self,good.filter(e=>e.reason==='unique').length);
      offer('firsts',self,wins.filter(Boolean).length);
      runs(all.map(correct),(n,start)=>{
        offer('hot',self,n,{round:start+1});
        if(start) offer('rebound',self,n,{round:start+1});
      });
      runs(all.map(e=>e.reason==='unique'),(n,start)=>offer('uniqueRun',self,n,{round:start+1}));
      if(good.length>=rules.fullGame) {
        const sorted=good.map(duration).sort((a,b)=>a-b),mid=sorted.length/2;
        offer('thinker',self,(sorted[Math.floor(mid)]+sorted[Math.ceil(mid)-1])/2);
      }
      offer('lone',self,good.filter(e=>e.reason==='only').length);
      if(all.length>=rules.fullGame) {
        if(good.length===all.length) offer('perfect',self,all.length);
        if(all.every(e=>e.reason!=='blank')) offer('punctual',self,all.length);
      }
      offer('late',self,history.filter((r,i)=>lastSecond(r,all[i])).length);
      offer('revision',self,good.filter(e=>e.revised).length);
      const partners=ids.filter(p=>p!==id && history.some((r,i)=>correct(all[i]) && byId(r,p).group===all[i].group));
      offer('social',self,partners.length,{partners});
      offer('collector',self,distinct(history.flatMap((r,i)=>correct(all[i])?[r.category+'\0'+all[i].word]:[])).length);
      offer('allRounder',self,categories.length,{categories});
      offer('climbing',self,midway.find(p=>p.id===id)!.rank-before.find(p=>p.id===id)!.rank);
      if(all.length>=rules.finishMinimum) offer('finish',self,all.slice(-rules.finishRounds).reduce((s,e)=>s+e.points,0));
    }
    all.forEach((e,i)=>{
      if(!correct(e)) return;
      const {category,limit}=history[i],proof={round:i+1,word:e.word,category};
      if(mode==='rush') {
        if(winners.size>=rules.distinctWinners) offer('fastWin',self,e.ms!,proof);
        if(lastSecond(history[i],e)) offer('buzzer',self,limit-e.ms!,proof);
      } else {
        offer('lightning',self,e.ms!,proof);
        offer('margin',self,limit-e.ms!,proof);
        const letters=e.word!.match(/\p{L}/gu)?.length??0;
        offer('longest',self,letters,proof);
        offer('shortest',self,letters,proof);
      }
    });
  }
}

// A tied title is shared by distinct contenders, never by repeated evidence from one contender.
export function settle(players:Player[],history:Round[],mode:Mode) {
  const roster=players.map(({id,name,avatar})=>({id,name,avatar}));
  const ids=roster.map(p=>p.id),awards=new Map<string,Highlight>();
  const collect=(family:Family):Offer=>(key,people,value,proof={})=>{
    if(!people.length || people.some(p=>!ids.includes(p)) || value<(minimum[key]??0)) return;
    if(!value && !lowest.has(key)) return;
    const existing=awards.get(key),best=existing?.leaders[0].value;
    const candidate={ids:people,value,...proof};
    if(best===undefined || (lowest.has(key)?value<best:value>best)) {
      awards.set(key,{key,leaders:[candidate],family,points:0,shared:false});
    } else if(existing && value===best && !existing.leaders.some(e=>e.ids.length===people.length && e.ids.every(id=>people.includes(id)))) {
      existing.leaders.push(candidate);
      existing.shared=true;
    }
  };
  pairs(history,ids,mode,collect('pair'));
  personal(history,ids,mode,collect('personal'));
  if(mode==='classic') groups(history,ids,collect('group'));
  const before=ranking(ids,new Map(ids.map(id=>[id,totals(history,id).at(-1)!])));
  const tiles=new Map(ids.map(id=>[id,new Map<string,number>()]));
  for(const award of awards.values()) {
    if(history.length<rules.bonusRounds || award.shared || (award.key==='twins' && ids.length<rules.twinsPlayers)) continue;
    award.points=payouts[award.key]??0;
    if(award.points) for(const id of award.leaders[0].ids) tiles.get(id)!.set(award.key,award.points);
  }
  const breakdown=before.map(p=>{
    const bonuses=[...tiles.get(p.id)!].map(([key,points])=>({key,points}));
    const bonus=bonuses.reduce((n,b)=>n+b.points,0);
    return {...p,bonus,bonuses};
  });
  const final=ranking(ids,new Map(breakdown.map(p=>[p.id,p.score+p.bonus])));
  const standings=final.map(p=>{
    const initial=breakdown.find(x=>x.id===p.id)!;
    return {...p,before:initial.score,bonus:initial.bonus,bonuses:initial.bonuses,movement:initial.rank-p.rank};
  });
  const after=collect('final');
  for(const p of standings) after('climb',[p.id],p.movement);
  if(final[0].score-final[1].score===1) after('whisker',final.filter(p=>p.rank<=2).map(p=>p.id),1);
  const stats=ids.map(id=>{
    const rounds=history.map(r=>byId(r,id));
    const partners=mode==='classic'?ids.filter(x=>x!==id).map(other=>({id:other,
      count:history.filter((r,i)=>correct(rounds[i]) && rounds[i].group===byId(r,other).group).length})).filter(p=>p.count):[];
    return {id,partners,success:rounds.filter(correct).length,firsts:history.filter(r=>r.first===id).length,
      unique:rounds.filter(e=>e.reason==='unique').length,sole:rounds.filter(e=>e.reason==='only').length};
  });
  return {roster,before,breakdown,standings,stats,awards:[...awards.values()]};
}
export type Settlement=ReturnType<typeof settle>;
