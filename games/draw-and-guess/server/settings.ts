import {z} from 'zod';
export const categories=['noun','verb','adjective','phrase'] as const;
export const difficulties=['easy','medium','hard'] as const;
export const settings=z.strictObject({
  rounds:z.int().min(1).max(24), hints:z.boolean(), adult:z.boolean(),
  category:z.enum(['mixed',...categories]), difficulty:z.enum(['mixed',...difficulties])
});
export type Settings=z.infer<typeof settings>;
export const defaults:Settings={rounds:4,hints:false,adult:false,category:'mixed',difficulty:'mixed'};
