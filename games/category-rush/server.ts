import { z } from 'zod';
import type { Effect, Game, Locale, Match, Player, Result } from '../../server/module.ts';
import { drawRounds, lookup, normalize, plain, type Prompt } from './server/bank.ts';

const settings=z.strictObject({
  rounds:z.int().min(1).max(24),
  seconds:z.union([z.literal(15),z.literal(30),z.literal(45)])
});
const answer=z.strictObject({
  type:z.literal('answer'),round:z.int().positive(),attempt:z.int().positive(),text:z.string().max(192)
});

class Race implements Match {
  private players:Player[];
  private locale:Locale;
  private rounds:Prompt[];
  private seconds:number;
  private scores=new Map<string,number>();
  private attempts=new Map<string,{id:number;times:number[]}>();
  private round=1;
  private phase:'countdown'|'play'|'result'|'scores'='countdown';
  private deadline:number;
  private pausedAt?:number;
  private winner?:Player;
  private solution?:string;

  constructor(players:Player[],config:z.infer<typeof settings>,locale:Locale,now:number) {
    this.players=players;
    this.locale=locale;
    this.seconds=config.seconds;
    this.rounds=drawRounds(locale,config.rounds);
    this.deadline=now+3000;
    for(const p of players) this.scores.set(p.id,0);
  }

  get finished() { return this.phase==='scores'; }
  private get prompt() { return this.rounds[this.round-1]; }

  private reveal(now:number,player?:Player,solution?:string) {
    // The room processes one action at a time. Close the round before returning to dispatch.
    this.phase='result';
    this.deadline=now+4000;
    this.winner=player;
    this.solution=solution??this.prompt.answers.values().next().value;
    if(player) this.scores.set(player.id,this.scores.get(player.id)!+1);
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
      this.deadline=now+this.seconds*1000;
    } else if(this.phase==='play') this.reveal(now);
    else if(this.round===this.rounds.length) this.phase='scores';
    else {
      this.round++;
      this.attempts.clear();
      this.phase='countdown';
      this.deadline=now+3000;
    }
    return 'changed';
  }

  handleAction(id:string,raw:unknown,now:number):Effect {
    if(this.phase!=='play' || this.pausedAt!==undefined || now>=this.deadline) return;
    const player=this.players.find(p=>p.id===id && p.online);
    const parsed=answer.safeParse(raw);
    if(!player || !parsed.success || parsed.data.round!==this.round) return;
    const {attempt,text}=parsed.data;
    const last=this.attempts.get(id);
    if(last && last.id>=attempt) return;
    const times=last?.times.filter(at=>now-at<1000)??[];
    this.attempts.set(id,{id:attempt,times});
    const miss=(key:string):Effect=>({audience:'sender',packet:{type:'feedback',round:this.round,attempt,key}});
    if(times.length>=5) return miss('rush.slow');
    times.push(now);
    const key=normalize(text,this.locale);
    const solution=lookup(this.prompt,key,this.locale);
    if(!solution) {
      const initial=this.prompt.letter.toLocaleLowerCase(this.locale);
      return miss(key.startsWith(initial)||key.startsWith(plain(initial))?'rush.unknown':'rush.initial');
    }
    this.reveal(now,player,solution);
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
    const prompt={...state,category,letter,ranking:this.ranking()};
    if(this.phase==='result') return {...prompt,answer:this.solution,winner:this.winner?.name,winnerAvatar:this.winner?.avatar};
    return id ? {...prompt,attempt:this.attempts.get(id)?.id??0} : prompt;
  }
  publicView(now:number) { return this.view(now); }
  playerView(id:string,now:number) { return this.view(now,id); }
  depart(ids:Set<string>) {
    this.players=this.players.filter(p=>!ids.has(p.id));
    for(const id of ids) {
      this.attempts.delete(id);
      this.scores.delete(id);
    }
    return this.players.length>=2;
  }
  dispose() {
    this.scores.clear();
    this.attempts.clear();
    this.players=[];
    this.rounds=[];
    this.phase='scores';
  }
}

export const rush:Game={
  id:'category-rush',namespace:'rush',min:2,max:8,
  defaults:{rounds:10,seconds:30},settings,available:()=>true,
  createMatch:(players,config,locale,now)=>new Race(players,settings.parse(config),locale,now)
};
