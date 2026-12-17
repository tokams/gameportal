import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';

export function validateWords(value: unknown): string[] {
  if (!Array.isArray(value) || value.length < 2 || new Set(value).size !== value.length ||
      !value.every(word => typeof word === 'string' && /^[a-z]{3,10}$/.test(word))) {
    throw new Error('Expected unique lowercase English words of 3–10 letters');
  }
  return value;
}

export const words = validateWords(JSON.parse(readFileSync(new URL('words/en.json', import.meta.url), 'utf8')));

export function shuffle<T>(items: readonly T[]) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export class Deck {
  private remaining: string[] = [];
  private last = '';

  draw() {
    if (!this.remaining.length) {
      this.remaining = shuffle(words);
      if (this.remaining.at(-1) === this.last) this.remaining.unshift(this.remaining.pop()!);
    }
    this.last = this.remaining.pop()!;
    return this.last.toUpperCase();
  }
}
