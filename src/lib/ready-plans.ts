// Ready-made plans for an empty bed: one tap fills every square, and the gardener changes what they like. Only crops
// from the list, at the list's own spacing: a plan chooses what goes where, it adds no figures of its own.
import { cropOf } from './garden';
import type { Bed, Planting } from './model';

/** `tall` stands along the bed's top edge, up to four squares and a quarter of the bed; `rest` shares the others, in order. */
export type ReadyPlan = { id: string; name: string; tall: string | null; rest: readonly string[] };

export const READY_PLANS: readonly ReadyPlan[] = [
  { id: 'mixed', name: 'A bit of everything', tall: 'tomato', rest: ['basil', 'lettuce', 'carrot', 'radish', 'bean-bush', 'marigold'] },
  { id: 'salad', name: 'Salad bed', tall: null, rest: ['lettuce', 'spinach', 'radish', 'arugula', 'scallion', 'carrot', 'beet'] },
  { id: 'summer', name: 'Summer bed', tall: 'tomato', rest: ['pepper', 'basil', 'bean-bush', 'marigold'] },
];
const TALL_MAX = 4;
/** Offered from this many squares: in a smaller bed the plans come out much the same. */
export const READY_FROM = 4;

/** The crop of every square, by square number. Each crop's squares sit together, so the bed reads as rows and blocks. */
export function readySquares(plan: ReadyPlan, b: Pick<Bed, 'cols' | 'rows'>): string[] {
  const total = b.cols * b.rows;
  const out: string[] = plan.tall ? Array<string>(Math.min(b.cols, TALL_MAX, Math.ceil(total / 4))).fill(plan.tall) : [];
  const left = total - out.length;
  const each = Math.floor(left / plan.rest.length);
  const extra = left % plan.rest.length;
  plan.rest.forEach((crop, i) => out.push(...Array<string>(each + (i < extra ? 1 : 0)).fill(crop)));
  return out;
}

/**
 * The ready plan that filled this bed and that nobody has touched since, or null. The bed's own note says which: the same
 * squares planted by hand are the gardener's. The note goes at the first change by hand (store.ts); the squares are still
 * compared, and must all be from the same moment, because 1.1.1 keeps the note when it changes a bed from a 1.2.0 backup.
 */
export function readyPlanOf(b: Bed, plantings: readonly Planting[]): ReadyPlan | null {
  const plan = READY_PLANS.find(r => r.id === b.readyPlan);
  if (!plan) return null;
  const own = plantings.filter(p => p.bedId === b.id);
  if (own.length !== b.cols * b.rows || own.some(p => p.variety || p.updatedAt !== own[0].updatedAt)) return null;
  const at = new Map(own.map(p => [p.cell, p.crop]));
  return readySquares(plan, b).every((crop, cell) => at.get(cell) === crop) ? plan : null;
}

/** What a plan puts in this bed, in words: "Tomato, basil, bush beans". */
export function readyWords(plan: ReadyPlan, b: Pick<Bed, 'cols' | 'rows'>): string {
  const names = [...new Set(readySquares(plan, b))].map(id => (cropOf(id, [])?.name ?? id).replace(/ \(.*\)$/, '').replace(/^(.+), (.+)$/, '$2 $1').toLowerCase());
  const s = names.join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
