import {RushStudio} from './server/studio.ts';
import {z} from 'zod';
import type {Effect,Game,Locale,Match,Player,Result} from '../../server/module.ts';
import {drawRounds,match,spelling,type Prompt,type Spelling} from './server/bank.ts';
import {categories,type Category} from './server/categories.ts';
import {Dictionary,type DictionaryView} from './server/dictionary.ts';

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
type Award={name:string;typed?:string;answer?:string;reason:string;points:number;score:number};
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
    const duplicate=correct.filter(other=>other?.group===r.group).length>1;
    return {typed,answer:r.answer,reason:correct.length===1?'only':duplicate?'duplicate':'unique',
      points:correct.length===1?15:duplicate?5:10};
  });
}

class CategoryMatch implements Match {
  private players:Player[];
  private rounds:Prompt[];
  private config:Config;
  private reject:Report;
  private scores=new Map<string,number>();
  private attempts=new Map<string,{id:number;times:number[]}>();
  private confirmed=new Map<string,string>();
  private awards=new Map<string,Award>();
  private round=1;
  private phase:'countdown'|'play'|'result'|'scores'='countdown';
  private deadline:number;
  private pausedAt?:number;
  private winner?:Player;
  private solution?:string;

  constructor(players:Player[],config:Config,now:number,prompts:Prompt[],reject:Report) {
    this.players=players;
    this.config=config;
    this.rounds=drawRounds(prompts,config.rounds);
    this.reject=reject;
    this.deadline=now+3000;
    for(const p of players) this.scores.set(p.id,0);
  }

  get finished() { return this.phase==='scores'; }
  private get prompt() { return this.rounds[this.round-1]; }
  private get classic() {return this.config.mode==='classic';}

  private reveal(now:number,player?:Player,solution?:string) {
    this.phase='result';
    this.deadline=now+(this.classic?8000:4000);
    if(this.classic) {
      const results=classic(this.prompt,this.players.map(p=>this.confirmed.get(p.id)??''),this.config.spelling,this.reject);
      this.players.forEach(({id,name},i)=>{
        const score=this.scores.get(id)!+results[i].points;
        this.scores.set(id,score);
        this.awards.set(id,{name,...results[i],score});
      });
      this.solution=results.some(r=>r.points)?undefined:this.prompt.example;
      this.confirmed.clear();
    } else {
      this.winner=player;
      this.solution=solution??this.prompt.example;
      if(player) this.scores.set(player.id,this.scores.get(player.id)!+1);
    }
  }

  advance(now:number,display:boolean):Result {
    if(this.finished) return;
    const ready=display && this.players.filter(p=>p.online).length>=2;
    if(this.pausedAt!==undefined) {
      if(now-this.pausedAt>=60000) return 'expired';
      if(!ready) return;
      this.deadline+=now-this.pausedAt;
      this.pausedAt=undefined;
      return 'changed';
    }
    if(!ready) {
      this.pausedAt=now;
      return 'changed';
    }
    if(now<this.deadline) return;
    if(this.phase==='countdown') {
      this.phase='play';
      this.deadline=now+(this.classic?this.config.classicSeconds:this.config.seconds)*1000;
    } else if(this.phase==='play') this.reveal(now);
    else {
      this.awards.clear();
      this.attempts.clear();
      if(this.round===this.rounds.length) this.phase='scores';
      else {
        this.round++;
        this.phase='countdown';
        this.deadline=now+3000;
      }
    }
    return 'changed';
  }

  handleAction(id:string,raw:unknown,now:number):Effect {
    if(this.phase!=='play'||this.pausedAt!==undefined||now>=this.deadline) return;
    const player=this.players.find(p=>p.id===id && p.online);
    const parsed=answer.safeParse(raw);
    if(!player || !parsed.success || parsed.data.round!==this.round) return;
    const {attempt,text}=parsed.data;
    const last=this.attempts.get(id);
    if(last && last.id>=attempt) return;
    const times=last?.times.filter(at=>now-at<1000)??[];
    this.attempts.set(id,{id:attempt,times});
    const feedback=(key:string):Effect=>({audience:'sender',packet:{type:'feedback',round:this.round,attempt,key}});
    if(times.length>=5) return feedback('rush.slow');
    times.push(now);
    if(this.classic) {
      this.confirmed.set(id,text);
      return {audience:'sender',packet:{type:'feedback',round:this.round,attempt,key:'rush.saved',resync:true}};
    }
    const result=adjudicate(this.prompt,text,this.config.spelling,this.reject);
    if(!result.answer) return feedback(result.decision==='initial'?'rush.initial':'rush.unknown');
    this.reveal(now,player,result.answer);
    return 'changed';
  }

  private ranking() {
    const sorted=this.players.map(p=>({name:p.name,avatar:p.avatar,score:this.scores.get(p.id)!}))
      .sort((a,b)=>b.score-a.score);
    return sorted.map(p=>({...p,rank:1+sorted.findIndex(q=>q.score===p.score)}));
  }

  private view(now:number,id?:string) {
    const base={round:this.round,total:this.rounds.length};
    if(this.pausedAt!==undefined) return {...base,phase:'paused',remaining:this.pausedAt+60000-now};
    if(this.finished) return {...base,phase:'scores',ranking:this.ranking()};
    const state={...base,phase:this.phase,remaining:Math.max(0,this.deadline-now)};
    if(this.phase==='countdown') return state;
    const {category,letter}=this.prompt;
    const prompt={...state,category,letter};
    if(this.classic) {
      if(this.phase==='result') return {...prompt,answer:this.solution,
        awards:id?[this.awards.get(id)]:[...this.awards.values()].sort((a,b)=>b.score-a.score)};
      return id?{...prompt,attempt:this.attempts.get(id)?.id??0,confirmed:this.confirmed.get(id)}:prompt;
    }
    const ranked={...prompt,ranking:this.ranking()};
    if(this.phase==='result') return {...ranked,answer:this.solution,winner:this.winner?.name,winnerAvatar:this.winner?.avatar};
    return id?{...ranked,attempt:this.attempts.get(id)?.id??0}:ranked;
  }
  publicView(now:number) {return this.view(now);}
  playerView(id:string,now:number) {return this.view(now,id);}
  depart(ids:Set<string>) {
    this.players=this.players.filter(p=>!ids.has(p.id));
    for(const id of ids) {
      this.attempts.delete(id);
      this.scores.delete(id);
      this.confirmed.delete(id);
      this.awards.delete(id);
    }
    return this.players.length>=2;
  }
  dispose() {
    this.scores.clear();
    this.confirmed.clear();
    this.awards.clear();
    this.attempts.clear();
    this.players=[];
    this.rounds=[];
    this.phase='scores';
  }
}

export function categoryRush(dictionary:()=>DictionaryView):Game {
  const playable=(locale:Locale)=>[...new Set(dictionary().active[locale].map(p=>p.category))];
  return {
    id:'category-rush',namespace:'rush',min:2,max:8,
    defaults:settings.parse({rounds:10}),settings,
    options:locale=>({categories,playable:playable(locale),spelling}),
    unavailableKey:'rush.selection',
    available(config,locale) {
      const pool=playable(locale);
      const chosen=config.categories as Category[]|undefined;
      return chosen?chosen.length>0 && new Set(chosen).size===chosen.length && chosen.every(c=>pool.includes(c)):pool.length>0;
    },
    createMatch(players,config,locale,now) {
      const frozen=settings.parse(config),store=dictionary();
      const pool=store.active[locale].filter(p=>!frozen.categories || frozen.categories.includes(p.category));
      return new CategoryMatch(players,frozen,now,pool,store.reject.bind(store));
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
