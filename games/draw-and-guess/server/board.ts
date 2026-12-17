import { z } from 'zod';

const axis = z.number().min(0).max(1);
const points = z.array(z.tuple([axis, axis])).min(1).max(32);
export const ink = z.discriminatedUnion('op', [
  z.object({ op: z.literal('stroke'), color: z.enum(['black','red','blue','green','white']),
    size: z.union([z.literal(6), z.literal(14), z.literal(32)]), points }),
  z.object({ op: z.literal('more'), points }),
  z.object({ op: z.literal('undo') }),
  z.object({ op: z.literal('clear') }),
]);
type Ink = z.infer<typeof ink>;
type Stroke = Extract<Ink, {op:'stroke'}>;

export class Board {
  private history: (Stroke | null)[] = [];
  private count = 0;
  private window = 0;
  private rate = 0;
  sequence = 0;

  snapshot() {
    return { canUndo:this.history.length>0, strokes: this.history.slice(this.history.lastIndexOf(null) + 1), sequence: this.sequence };
  }

  apply(seq: number, delta: Ink, now: number) {
    if (seq !== this.sequence + 1) return false;
    const previous = this.history.at(-1);
    if (delta.op === 'undo') {
      if (previous === undefined) return false;
      this.history.pop();
      if (previous) this.count -= previous.points.length;
    } else if (delta.op === 'clear') {
      if (!previous) return false;
      this.history.push(null);
    } else {
      if (now >= this.window) { this.window = now + 1000; this.rate = 0; }
      this.rate += delta.points.length;
      if (this.rate > 320 || this.count + delta.points.length > 14000 || this.history.length >= 750) return false;
      if (delta.op === 'stroke') {
        if ((delta.color === 'white') !== (delta.size === 32)) return false;
        this.history.push({ ...delta, points: [...delta.points] });
      } else {
        if (!previous) return false;
        previous.points.push(...delta.points);
      }
      this.count += delta.points.length;
    }
    this.sequence = seq;
    return true;
  }
}
