import { Board } from './board.ts';
import { Deck, shuffle } from './words.ts';

export type Player = { id: string; name: string; online: boolean; score: number };
type Phase = 'countdown' | 'play' | 'result' | 'scores';
export const limits = { min: 2, max: 8 };

export class Match {
  order: Player[];
  private deck: Pick<Deck, 'draw'>;
  private prompt = '';
  private attempts = new Map<string, { id: number; times: number[] }>();
  private index = 0;
  private winner?: Player;
  private frozen = 0;
  phase: Phase = 'countdown';
  deadline: number;
  pausedUntil = 0;
  board = new Board();
  round: number;
  solved = 0;

  constructor(players: Player[], deck: Pick<Deck, 'draw'>, round: number, now: number) {
    this.order = shuffle(players);
    for (const player of players) player.score = 0;
    this.deck = deck;
    this.round = round;
    this.deadline = now + 3000;
  }

  get artist() { return this.order[this.index]; }
  get next() { return this.order.findIndex((p, i) => i > this.index && p.online); }
  get playing() { return !this.pausedUntil && this.phase === 'play'; }

  // Called after presence changes and before processing any time-sensitive action.
  advance(now: number, display: boolean) {
    if (this.phase === 'scores') return;
    const enough = this.order.filter(p => p.online).length >= limits.min;
    const ready = display && enough && (this.phase === 'result' || this.artist.online);
    if (this.pausedUntil) {
      if (now >= this.pausedUntil) return 'expired';
      if (!ready) return;
      this.deadline = now + this.frozen;
      this.pausedUntil = 0;
      return 'changed';
    }
    if (!ready) {
      this.frozen = Math.max(0, this.deadline - now);
      this.pausedUntil = now + 60000;
      return 'changed';
    }
    if (now < this.deadline) return;
    if (this.phase === 'countdown') {
      this.phase = 'play';
      this.prompt = this.deck.draw();
      this.deadline = now + 90000;
    } else if (this.phase === 'play') {
      this.finish(now);
    } else if (this.next < 0) {
      this.phase = 'scores';
      this.deadline = 0;
    } else {
      this.index = this.next;
      this.round++;
      this.phase = 'countdown';
      this.deadline = now + 3000;
      this.attempts.clear();
      this.winner = undefined;
      this.prompt = '';
      this.board = new Board();
    }
    return 'changed';
  }

  private finish(now: number, winner?: Player) {
    this.phase = 'result';
    this.deadline = now + 6000;
    this.winner = winner;
    if (winner) {
      this.solved++;
      this.artist.score++;
      winner.score++;
    }
  }

  guess(player: Player, round: number, attempt: number, text: string, now: number) {
    if (!this.playing || now >= this.deadline || round !== this.round || !player.online ||
        player === this.artist || !this.order.includes(player)) return;
    const last = this.attempts.get(player.id);
    if (last && attempt <= last.id) return;
    const times = last?.times.filter(time => now - time < 1000) ?? [];
    this.attempts.set(player.id, { id:attempt, times });
    if (times.length >= 5) return 'slow';
    times.push(now);
    const word = text.trim();
    if (!/^[a-zA-Z]+$/.test(word) || word.length !== this.prompt.length) return 'invalid';
    if (word.toUpperCase() !== this.prompt) return 'wrong';
    this.finish(now, player);
    return 'won';
  }

  view(id: string, now: number) {
    const role = id === 'display' ? 'display' : id === this.artist.id ? 'artist' : 'guesser';
    const reveal = this.phase === 'result';
    const ranked = [...this.order].sort((a, b) => b.score - a.score);
    return {
      phase: this.phase, role, round: this.round, turn: this.index + 1, total: this.order.length,
      artist: this.artist.name, solved: this.solved,
      remaining: this.pausedUntil ? this.frozen : Math.max(0, this.deadline - now),
      pause: Math.max(0, this.pausedUntil - now),
      ...(this.phase === 'play' ? { length: this.prompt.length } : {}),
      ...(reveal || (role === 'artist' && this.phase === 'play') ? { answer: this.prompt } : {}),
      ...(role === 'guesser' ? { attempt: this.attempts.get(id)?.id ?? 0 } : {}),
      ...(role !== 'guesser' && (this.phase === 'play' || reveal) ? { board: this.board.snapshot() } : {}),
      ...(reveal ? { winner: this.winner?.name, next: this.order[this.next]?.name } : {}),
      ...(this.phase === 'scores' ? { ranking: ranked.map(p =>
        ({ name: p.name, score: p.score, rank: 1 + ranked.findIndex(q => q.score === p.score) })) } : {}),
    };
  }
}
