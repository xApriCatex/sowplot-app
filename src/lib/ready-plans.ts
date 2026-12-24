// Ready-made plans for an empty bed: one tap fills every square, and the gardener changes what they like. Only crops
// from the list, at the list's own spacing: a plan chooses what goes where, it adds no figures of its own.
import { cropOf } from './garden';
import type { Bed, Planting } from './model';

/** `tall` stands along the bed's top edge, up to four squares of it; `rest` shares the other squares, in this order. */
export type ReadyPlan = { id: string; name: string; tall: string | null; rest: readonly string[] };

export const READY_PLANS: readonly ReadyPlan[] = [
  { id: 'mixed', name: 'A bit of everything', tall: 'tomato', rest: ['basil', 'lettuce', 'carrot', 'radish', 'beet', 'marigold'] },
  { id: 'salad', name: 'Salad bed', tall: null, rest: ['lettuce', 'spinach', 'arugula', 'radish', 'scallion', 'beet', 'carrot'] },
  { id: 'summer', name: 'Summer bed', tall: 'tomato', rest: ['pepper', 'basil', 'bean-bush', 'marigold'] },
];
const TALL_MAX = 4;

/** The crop of every square, by square number. Each crop's squares sit together, so the bed reads as rows and blocks. */
export function readySquares(plan: ReadyPlan, b: Pick<Bed, 'cols' | 'rows'>): string[] {
  const total = b.cols * b.rows;
  const out: string[] = plan.tall ? Array<string>(Math.min(b.cols, TALL_MAX)).fill(plan.tall) : [];
  const left = total - out.length;
  const each = Math.floor(left / plan.rest.length);
  const extra = left % plan.rest.length;
  plan.rest.forEach((crop, i) => out.push(...Array<string>(each + (i < extra ? 1 : 0)).fill(crop)));
  return out;
}

/** The plan a bed holds exactly as it was filled in, or null once anything in it was changed, named or cleared. */
export function readyPlanOf(b: Bed, plantings: readonly Planting[]): ReadyPlan | null {
  const own = plantings.filter(p => p.bedId === b.id);
  if (own.length !== b.cols * b.rows || own.some(p => p.variety)) return null;
  const at = new Map(own.map(p => [p.cell, p.crop]));
  return READY_PLANS.find(r => readySquares(r, b).every((crop, cell) => at.get(cell) === crop)) ?? null;
}

/** What a plan puts in this bed, in words: "Tomato, basil, lettuce". */
export function readyWords(plan: ReadyPlan, b: Pick<Bed, 'cols' | 'rows'>): string {
  const names = [...new Set(readySquares(plan, b))].map(id => (cropOf(id, [])?.name ?? id).replace(/ \(.*\)$/, '').toLowerCase());
  const s = names.join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
