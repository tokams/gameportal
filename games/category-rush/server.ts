import {RushStudio} from './server/studio.ts';
import {z} from 'zod';
import type {Effect,Game,Locale,Match,Player,Result} from '../../server/module.ts';
import {drawRounds,match,spelling,type Prompt,type Spelling} from './server/bank.ts';
import {categories,type Category} from './server/categories.ts';
import {Dictionary,type DictionaryView} from './server/dictionary.ts';
import {finaleRules,settle,type Round} from './server/highlights.ts';
import {Finale} from './server/finale.ts';

const settings=z.strictObject({
  rounds:z.int().min(1).max(24),
  mode:z.enum(['rush','classic']).default('rush'),
  seconds:z.literal([15,30,45]).default(30),
  classicSeconds:z.literal([10,15,30,45]).default(10),
  spelling:z.enum(spelling).default('normal'),
  categories:z.array(z.enum(categories)).max(categories.length).optional()
});
const answer=z.strictObject({
  type:z.literal('answer'),round:z.int().positive(),attempt:z.int().positive(),text:z.string().max(192)
});
type Config=z.infer<typeof settings>;
const roundReady=z.strictObject({
  type:z.literal('roundReady'),round:z.int().positive(),ready:z.boolean(),eligibility:z.int().nonnegative().optional()
});
type Save={text:string;attempt:number;elapsed:number;sequence:number;revised:boolean};
type Award=Readonly<ReturnType<typeof classic>[number] & {
  id:string;name:string;avatar:number;base:number;bonus:number;score:number;elapsed?:number
}>;
type Report=DictionaryView['reject'];

function adjudicate(prompt:Prompt,text:string,mode:Spelling,reject:Report) {
  const result=match(prompt,text,mode);
  if(result.decision==='unknown'||result.decision==='ambiguous') reject(prompt,result.key);
  return result;
}

export function classic(prompt:Prompt,submissions:string[],mode:Spelling,reject:Report) {
  const results=submissions.map(text=>text.trim()?adjudicate(prompt,text,mode,reject):undefined);
  const correct=results.filter(r=>r?.group);
  return results.map((r,i)=>{
    if(!r) return {reason:'blank',points:0};
    const typed=submissions[i];
    if(!r.group) return {typed,reason:'incorrect',points:0};
    const size=correct.filter(other=>other?.group===r.group).length;
    // A round-local number links aliases without publishing dictionary keys.
    const group=1+correct.findIndex(other=>other?.group===r.group);
    if(correct.length===1) return {typed,answer:r.answer,group,size,reason:'only',points:15};
    return {typed,answer:r.answer,group,size,reason:size>1?'duplicate':'unique',points:size>1?5:10};
  });
}

export class CategoryMatch implements Match {
  private players:Player[];
  private rounds:Prompt[];
  private config:Config;
  private reject:Report;
  private scores=new Map<string,number>();
  private attempts=new Map<string,{id:number;times:number[]}>();
  private confirmed=new Map<string,Save>();
  private firstSaves=new Map<string,number|undefined>();
  private sequence=0;
  private awards=new Map<string,Award>();
  private votes=new Set<string>();
  private eligibility=0;
  private online:string[];
  private round=1;
  private phase:'countdown'|'play'|'result'|'finale'|'scores'='countdown';
  private history:Round[]=[];
  private finale?:Finale;
  private started:number;
  private pausedAt?:number;
  private winner?:Player;
  private solution?:string;

  constructor(players:Player[],config:Config,now:number,prompts:Prompt[],reject:Report) {
    this.players=players;
    this.config=config;
    if(prompts.length!==config.rounds) throw Error('Expected one prompt per round');
    this.rounds=prompts;
    this.reject=reject;
    this.started=now;
    this.online=this.onlineIds();
    for(const p of players) this.scores.set(p.id,0);
  }

  get finished() { return this.phase==='scores'; }
  get navigationLocked() {return this.phase==='finale';}
  displayAction(_number:number,input:unknown,_now:number,host:boolean):Result {
    if(!host || !this.finale || this.pausedAt!==undefined) return;
    const result=this.finale.control(input);
    if(this.finale.finished) this.phase='scores';
    return result;
  }
  private get prompt() { return this.rounds[this.round-1]; }
  private get classic() {return this.config.mode==='classic';}
  private get duration() {
    return this.phase==='countdown'?3000:(this.classic?this.config.classicSeconds:this.config.seconds)*1000;
  }

  private onlineIds() { return this.players.filter(p=>p.online).map(p=>p.id); }

  // Called on room broadcasts, including reconnects during exit confirmation.
  presence() {
    const online=this.onlineIds();
    if(online.length!==this.online.length || online.some((id,i)=>id!==this.online[i])) {
      this.eligibility++;
      this.online=online;
    }
  }

  private get unanimous() {return this.online.every(id=>this.votes.has(id));}

  private vote(id:string,raw:unknown,now:number):Effect {
    const parsed=roundReady.safeParse(raw);
    if(!parsed.success || parsed.data.round!==this.round) return;
    const {ready,eligibility}=parsed.data;
    if(eligibility!==undefined && eligibility!==this.eligibility) return;
    // After a roster change, only a fresh, explicit Continue may advance the room.
    if(ready===this.votes.has(id) && !(ready && this.unanimous && eligibility===this.eligibility)) return;
    if(ready) this.votes.add(id);
    else this.votes.delete(id);
    if(this.unanimous) {
      this.votes.clear();
      this.awards.clear();
      this.solution=undefined;
      this.winner=undefined;
      if(this.round===this.rounds.length) {
        this.finale=new Finale(settle(this.players,this.history,this.config.mode),now,crypto.randomUUID(),
          this.history.map(r=>r.letter));
        this.phase='finale';
      } else {
        this.round++;
        this.phase='countdown';
        this.started=now;
      }
    }
    return 'changed';
  }

  private reveal(now:number,player?:Player,solution?:string) {
    const {category,letter,example}=this.prompt;
    const record:Round={category,letter,example,limit:this.duration,entries:[]};
    const elapsed=now-this.started;
    this.phase='result';
    this.started=now;
    this.attempts.clear();
    if(this.classic) {
      const saves=this.players.map(p=>this.confirmed.get(p.id));
      const results=classic(this.prompt,saves.map(s=>s?.text??''),this.config.spelling,this.reject);
      const first=saves.filter((s,i):s is Save=>!!s && results[i].points>0)
        .sort((a,b)=>a.elapsed-b.elapsed || a.sequence-b.sequence)[0];
      this.players.forEach(({id,name,avatar},i)=>{
        const base=results[i].points,bonus=first && saves[i]===first?2:0;
        const points=base+bonus,score=this.scores.get(id)!+points;
        this.scores.set(id,score);
        const {reason,group,size,answer:word,typed}=results[i];
        const s=saves[i];
        if(bonus) record.first=id;
        record.entries.push({id,reason,points,group,size,word,ms:s?.elapsed,sequence:s?.sequence,revised:s?.revised,
          typed:word?typed:undefined,spelling:word?typed!.trim().normalize().toLowerCase():undefined});
        this.awards.set(id,Object.freeze({id,name,avatar,...results[i],base,bonus,points,score,elapsed:saves[i]?.elapsed}));
      });
      this.solution=first?undefined:this.prompt.example;
      this.confirmed.clear();
      this.firstSaves.clear();
    } else {
      this.winner=player;
      this.solution=solution??this.prompt.example;
      if(player) this.scores.set(player.id,this.scores.get(player.id)!+1);
      record.first=player?.id;
      record.entries=this.players.map(({id})=>id===player?.id?
        {id,reason:'win',word:solution,points:1,ms:elapsed}:{id,reason:'none',points:0});
    }
    this.history.push(record);
  }

  advance(now:number,display:boolean):Result {
    if(this.finished) return;
    const ready=display && (!!this.finale || this.players.filter(p=>p.online).length>=2);
    if(this.pausedAt!==undefined) {
      if(now-this.pausedAt>=60000) return 'expired';
      if(!ready) return;
      this.started+=now-this.pausedAt;
      this.finale?.resume(now-this.pausedAt);
      this.pausedAt=undefined;
      return 'changed';
    }
    if(!ready) {
      this.pausedAt=now;
      return 'changed';
    }
    if(this.finale) {
      if(!this.finale.advance(now)) return;
      if(this.finale.finished) this.phase='scores';
      return 'changed';
    }
    if(this.phase==='result' || now-this.started<this.duration) return;
    if(this.phase==='countdown') {
      this.phase='play';
      this.started=now;
    } else this.reveal(now);
    return 'changed';
  }

  handleAction(id:string,raw:unknown,now:number):Effect {
    const player=this.players.find(p=>p.id===id && p.online);
    if(!player || this.pausedAt!==undefined) return;
    if(this.phase==='result') return this.vote(id,raw,now);
    const elapsed=now-this.started;
    if(this.phase!=='play'||elapsed>=this.duration) return;
    const parsed=answer.safeParse(raw);
    if(!parsed.success || parsed.data.round!==this.round) return;
    const {attempt,text}=parsed.data;
    const last=this.attempts.get(id);
    if(last && last.id>=attempt) return;
    const times=last?.times.filter(at=>now-at<1000)??[];
    this.attempts.set(id,{id:attempt,times});
    const feedback=(key:string):Effect=>({audience:'sender',packet:{type:'feedback',round:this.round,attempt,key}});
    if(times.length>=5) return feedback('rush.slow');
    times.push(now);
    if(this.classic) {
      const old=this.confirmed.get(id);
      if(text.trim() && !this.firstSaves.has(id)) this.firstSaves.set(id,elapsed);
      if(!text.trim() && this.firstSaves.has(id)) this.firstSaves.set(id,undefined);
      const same=old && text.trim().normalize()===old.text.trim().normalize();
      this.confirmed.set(id,same?{...old,text,attempt}:{text,attempt,elapsed,sequence:++this.sequence,revised:!!old});
      return 'changed';
    }
    const result=adjudicate(this.prompt,text,this.config.spelling,this.reject);
    if(!result.answer) return feedback(result.decision==='initial'?'rush.initial':'rush.unknown');
    this.reveal(now,player,result.answer);
    return 'changed';
  }

  private ranking() {
    const sorted=this.players.map(p=>({id:p.id,name:p.name,avatar:p.avatar,score:this.scores.get(p.id)!}))
      .sort((a,b)=>b.score-a.score);
    return sorted.map(p=>({...p,rank:1+sorted.findIndex(q=>q.score===p.score)}));
  }

  private view(now:number,id?:string) {
    const base={round:this.round,total:this.rounds.length};
    if(this.pausedAt!==undefined) return {...base,phase:'paused',remaining:this.pausedAt+60000-now};
    if(this.finale) return {...base,...this.finale.view(now,id)};
    const elapsed=now-this.started;
    const state={...base,phase:this.phase};
    const remaining=Math.max(0,this.duration-elapsed);
    if(this.phase==='countdown') return {...state,remaining};
    const {category,letter}=this.prompt;
    const prompt={...state,category,letter,elapsed};
    if(this.phase==='result') {
      const readyIds=this.online.filter(pid=>this.votes.has(pid));
      const review={...prompt,answer:this.solution,readyIds,required:this.online.length,
        eligibility:this.eligibility,canContinue:this.unanimous};
      if(this.classic) return {...review,awards:id?[this.awards.get(id)]:[...this.awards.values()]};
      return {...review,ranking:this.ranking(),winner:this.winner?.name,winnerAvatar:this.winner?.avatar};
    }
    const play={...prompt,remaining};
    const attempt=id?this.attempts.get(id)?.id??0:undefined;
    if(this.classic) {
      if(id) {
        const save=this.confirmed.get(id);
        return {...play,attempt,savedAttempt:save?.attempt,confirmed:save?.text,savedAt:save?.elapsed};
      }
      const submissions=this.players.map(({id})=>{
        const sent=!!this.confirmed.get(id)?.text.trim(),first=this.firstSaves.get(id);
        const fastAt=sent && first!==undefined && first<=2000 && elapsed-first<1650?first:undefined;
        return {id,sent,fastAt};
      });
      return {...play,submissions,answered:submissions.filter(s=>s.sent).length};
    }
    return {...play,ranking:this.ranking(),...(id?{attempt}:{})};
  }
  publicView(now:number) {return this.view(now);}
  playerView(id:string,now:number) {return this.view(now,id);}
  canContinue(ids:ReadonlySet<string>){
    return !!this.finale || this.players.filter(p=>!ids.has(p.id)).length>=2;
  }
  depart(ids:ReadonlySet<string>) {
    this.players=this.players.filter(p=>!ids.has(p.id));
    this.eligibility++;
    this.online=this.onlineIds();
    for(const id of ids) {
      this.votes.delete(id);
      this.firstSaves.delete(id);
      this.attempts.delete(id);
      this.scores.delete(id);
      this.confirmed.delete(id);
      this.awards.delete(id);
    }
  }
  dispose() {
    this.firstSaves.clear();
    this.votes.clear();
    this.scores.clear();
    this.confirmed.clear();
    this.awards.clear();
    this.attempts.clear();
    this.players=[];
    this.rounds=[];
    this.history=[];
    this.finale=undefined;
    this.phase='scores';
  }
}

export function categoryRush(dictionary:()=>DictionaryView):Game {
  const playable=(locale:Locale)=>[...new Set(dictionary().active[locale].map(p=>p.category))];
  return {
    id:'category-rush',namespace:'rush',min:2,max:8,seatRecovery:true,
    defaults:settings.parse({rounds:10}),settings,
    options:locale=>({categories,playable:playable(locale),spelling,points:finaleRules.points,minimum:finaleRules.minimum}),
    unavailableKey:'rush.selection',
    available(config,locale) {
      const pool=playable(locale);
      const chosen=config.categories as Category[]|undefined;
      return chosen?chosen.length>0 && new Set(chosen).size===chosen.length && chosen.every(c=>pool.includes(c)):pool.length>0;
    },
    createMatch(players,config,locale,now) {
      const frozen=settings.parse(config),store=dictionary();
      const pool=store.active[locale].filter(p=>!frozen.categories || frozen.categories.includes(p.category));
      return new CategoryMatch(players,frozen,now,drawRounds(pool,frozen.rounds),store.reject.bind(store));
    }
  };
}

let isolated:Dictionary|undefined;
export const rush:Game={
  ...categoryRush(()=>isolated??=new Dictionary(':memory:')),
  openStudio(path) {
    const studio=new RushStudio(path);
    return {game:categoryRush(()=>studio.store),studio};
  }
};
