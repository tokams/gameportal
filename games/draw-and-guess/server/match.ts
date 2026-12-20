import {z} from 'zod';
import {Board,ink} from './board.ts';
import {Deck,shuffle,normalize,mask} from './words.ts';
import type {Settings} from './settings.ts';
import type {Locale,Player,Match as GameMatch,Effect,Result} from '../../../server/module.ts';

const n=z.int().positive();
const action=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('guess'),round:n,attempt:n,text:z.string().max(192)}),
  z.strictObject({type:z.literal('ink'),round:n,seq:n,delta:ink}),
  z.strictObject({type:z.literal('accept'),round:n,offer:n}),
  z.strictObject({type:z.literal('swap'),round:n,offer:n})
]);
type Phase='offer'|'countdown'|'play'|'result'|'scores';

export class Match implements GameMatch {
  private players:Player[];
  private scores=new Map<string,number>();
  private cycle:Player[]=[];
  private artist:Player;
  private winner?:Player;
  private deck:Deck;
  private settings:Settings;
  private locale:Locale;
  private prompt:ReturnType<Deck['draw']>;
  private offer=1;
  private round=1;
  private solved=0;
  private phase:Phase='offer';
  private deadline=0;
  private pausedUntil=0;
  private frozen=0;
  private resumeAt=0;
  private board=new Board();
  private attempts=new Map<string,{id:number;times:number[]}>();
  constructor(players:Player[],settings:Settings,locale:Locale,deck:Deck) {
    this.players=players;
    this.settings=settings;
    this.locale=locale;
    this.deck=deck;
    for(const p of players) this.scores.set(p.id,0);
    this.cycle=shuffle(players);
    this.artist=this.cycle.shift()!;
    this.prompt=deck.draw(locale);
  }
  get finished() {return this.phase==='scores';}
  private nextArtist(){
    if(this.round>=this.settings.rounds) return;
    if(!this.cycle.some(p=>p.online)) {
      this.cycle=shuffle(this.players.filter(p=>p.online));
      if(this.cycle[0]===this.artist) this.cycle.push(this.cycle.shift()!);
    }
    return this.cycle.find(p=>p.online);
  }
  private finish(now:number,winner?:Player) {
    this.phase='result';
    this.deadline=now+6000;
    this.winner=winner;
    if(winner) {
      this.solved++;
      for(const player of [winner,this.artist]) this.scores.set(player.id,this.scores.get(player.id)!+1);
    }
    this.nextArtist();
  }

  advance(now:number,display:boolean):Result {
    if(this.finished) return;
    const ready=(display || this.phase==='play' || this.phase==='result') && this.players.filter(p=>p.online).length>=2 && this.artist.online;
    if(this.pausedUntil) {
      if(now>=this.pausedUntil) return 'expired';
      if(!ready) return;
      this.pausedUntil=0;
      if(this.phase==='countdown') this.deadline=now+3000;
      else if(this.phase!=='offer') {
        this.resumeAt=now+3000;
        this.deadline=this.resumeAt+this.frozen;
      }
      return 'changed';
    }
    if(!ready) {
      if(!this.resumeAt) this.frozen=Math.max(0,this.deadline-now);
      this.resumeAt=0;
      this.pausedUntil=now+60000;
      return 'changed';
    }
    if(this.resumeAt) {
      if(now<this.resumeAt) return;
      this.resumeAt=0;
      return 'changed';
    }
    if(!this.deadline || now<this.deadline) return;
    if(this.phase==='countdown') {
      this.phase='play';
      this.deadline=now+90000;
    } else if(this.phase==='play') this.finish(now);
    else if(this.phase==='result') {
      if(!display) return;
      const next=this.nextArtist();
      this.deadline=0;
      if(!next) this.phase='scores';
      else {
        this.artist=next;
        this.cycle=this.cycle.filter(p=>p!==next);
        this.round++;
        this.phase='offer';
        this.offer++;
        this.prompt=this.deck.draw(this.locale);
        this.winner=undefined;
        this.attempts.clear();
        this.board=new Board();
      }
    }
    return 'changed';
  }

  handleAction(id:string, data:unknown, now:number):Effect {
    const parsed=action.safeParse(data);
    const player=this.players.find(p=>p.id===id && p.online);
    if(!parsed.success || !player || this.pausedUntil || this.resumeAt || parsed.data.round!==this.round) return;
    const input=parsed.data;
    if(input.type==='accept'||input.type==='swap') {
      if(this.phase!=='offer'||player!==this.artist||input.offer!==this.offer) return;
      if(input.type==='swap') {
        this.prompt=this.deck.draw(this.locale);
        this.offer++;
        return {audience:'sender',packet:{type:'offer',...this.offerView()}};
      }
      this.phase='countdown';
      this.deadline=now+3000;
      return 'changed';
    }
    if(this.phase!=='play'||now>=this.deadline) return;
    if(input.type==='ink') {
      if(player!==this.artist) return;
      if(!this.board.apply(input.seq,input.delta,now))
        return {audience:'sender',packet:{type:'notice',key:'draw.resync',resync:true}};
      if(input.delta.op==='undo'||input.delta.op==='clear') return 'changed';
      return {audience:'display',packet:input};
    }
    if(player===this.artist) return;
    const last=this.attempts.get(id);
    if(last && input.attempt<=last.id) return;
    const times=last?.times.filter(t=>now-t<1000)??[];
    this.attempts.set(id,{id:input.attempt,times});
    const slow=times.length>=5;
    if(!slow) {
      times.push(now);
      if(normalize(input.text,this.locale)===normalize(this.prompt.answer,this.locale)) {
        this.finish(now,player);
        return 'changed';
      }
    }
    return {audience:'sender',packet:{type:'feedback',round:this.round,attempt:input.attempt,key:slow?'draw.slow':'retry'}};
  }

  private offerView() {return {round:this.round,offer:this.offer,...this.prompt};}
  private view(now:number,id?:string) {
    const role=!id?'display':id===this.artist.id?'artist':'guesser';
    const base={role,artist:this.artist.name,artistAvatar:this.artist.avatar,round:this.round,total:this.settings.rounds};
    if(this.pausedUntil) return {...base,phase:'paused',remaining:this.pausedUntil-now,
      missing:!this.artist.online?this.artist.name:this.players.find(p=>!p.online)?.name};
    if(this.resumeAt) return {...base,phase:'countdown',remaining:this.resumeAt-now};
    const state={...base,phase:this.phase,remaining:Math.max(0,this.deadline-now)};
    if(this.phase==='offer') return role==='artist'?{...state,...this.offerView()}:state;
    if(this.phase==='countdown') return state;
    if(this.phase==='scores'){
      const ranked=this.players.map(p=>({name:p.name,avatar:p.avatar,score:this.scores.get(p.id)!})).sort((a,b)=>b.score-a.score);
      return {...state,solved:this.solved,ranking:ranked.map(p=>({...p,rank:1+ranked.findIndex(q=>q.score===p.score)}))};
    }
    const answer=this.prompt.answer;
    if(this.phase==='result') return {...state,answer,winner:this.winner?.name,winnerAvatar:this.winner?.avatar,
      next:this.nextArtist()?.name,...(!id?{board:this.board.snapshot()}:{})};
    return {...state,
      ...(role==='artist'?{answer}:this.settings.hints?{mask:mask(answer,this.locale)}:{}),
      ...(role==='guesser'?{attempt:this.attempts.get(id!)?.id??0}:{board:this.board.snapshot()})};
  }
  publicView(now:number){return this.view(now);}
  playerView(id:string,now:number){return this.view(now,id);}
  canContinue(ids:ReadonlySet<string>){
    return (this.finished||!ids.has(this.artist.id)) && this.players.filter(p=>!ids.has(p.id)).length>=2;
  }
  depart(ids:ReadonlySet<string>){
    this.players=this.players.filter(p=>!ids.has(p.id));
    this.cycle=this.cycle.filter(p=>!ids.has(p.id));
  }
  dispose(){
    this.attempts.clear();
    this.cycle=[];
    this.board=new Board();
    this.deadline=0;
    this.phase='scores';
  }
}
