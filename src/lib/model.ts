// What Sowplot keeps: beds, what is planted in each square, the jobs ticked off, the gardener's own crops, settings.
import { type Crop, CROPS, type Group, type Hardiness, type Step } from './crops';
import { okMonthDay } from './dates';

export type Bed = {
  id: string; name: string; cols: number; rows: number; createdAt: number; updatedAt: number;
  /** The ready plan that filled this bed (ready-plans.ts), kept only until anything in it is changed by hand. Not there on
   *  any other bed, nor on one from before 1.2.0: those count as planted by hand. */
  readyPlan?: string;
};
/** One square of one bed. `cell` counts across then down: row * cols + col. */
export type Planting = { id: string; bedId: string; cell: number; crop: string; variety: string; updatedAt: number };
export type Units = 'ft' | 'cm';
export type Settings = {
  /** Average last spring frost, MM-DD. */
  lastFrost: string | null;
  /** Average first autumn frost, MM-DD. */
  firstFrost: string | null;
  /** The gardener said their area has no frost: no dates are worked out. */
  noFrost: boolean;
  units: Units;
  onboarded: boolean;
  /** How many of Sowplot's rating requests are used up (rate.ts). Not there until it is first written (from 1.2.0). */
  rateAsked?: number;
};
/** A ticked job: its key (season:crop:step) and the day it was ticked. */
export type Data = { beds: Bed[]; plantings: Planting[]; done: Record<string, string>; own: Crop[]; settings: Settings };

export const DEFAULT_SETTINGS: Settings = { lastFrost: null, firstFrost: null, noFrost: false, units: 'ft', onboarded: false };
export const blank = (): Data => ({ beds: [], plantings: [], done: {}, own: [], settings: { ...DEFAULT_SETTINGS } });

export const FREE_BEDS = 2;
export const MAX_BEDS = 60;
export const MIN_SIDE = 1;
export const MAX_SIDE = 12;
export const NAME_MAX = 40;
export const VARIETY_MAX = 40;
export const OWN_MAX = 100;

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const int = (v: unknown, lo: number, hi: number): v is number => num(v) && Number.isInteger(v) && v >= lo && v <= hi;

export const okSide = (v: unknown): v is number => int(v, MIN_SIDE, MAX_SIDE);

export function isBed(b: unknown): b is Bed {
  const x = b as Bed;
  return !!x && str(x.id) && !!x.id && str(x.name) && !!x.name.trim() && x.name.length <= NAME_MAX && okSide(x.cols) && okSide(x.rows) && num(x.createdAt) && num(x.updatedAt);
}

export function isPlanting(p: unknown): p is Planting {
  const x = p as Planting;
  return !!x && str(x.id) && !!x.id && str(x.bedId) && int(x.cell, 0, MAX_SIDE * MAX_SIDE - 1) && str(x.crop) && !!x.crop && str(x.variety) && x.variety.length <= VARIETY_MAX && num(x.updatedAt);
}

const STEPS: Step[] = ['indoor', 'transplant', 'sow', 'plant'];
const GROUPS: Group[] = ['veg', 'herb', 'fruit', 'flower'];
const HARD: Hardiness[] = ['tender', 'half', 'hardy'];

export function isOwnCrop(c: unknown): c is Crop {
  const x = c as Crop;
  return !!x && str(x.id) && x.id.startsWith('own-') && str(x.name) && !!x.name.trim() && str(x.short) && GROUPS.includes(x.group)
    && int(x.tint, 0, 6) && num(x.perSquare) && x.perSquare > 0 && x.perSquare <= 64 && HARD.includes(x.hardiness)
    && Array.isArray(x.timings) && x.timings.every(t => !!t && STEPS.includes(t.step) && int(t.weeks, -26, 26) && t.from === 'last')
    && okOwnTimings(x.timings)
    && (x.harvestDays === null || int(x.harvestDays, 1, 400)) && str(x.note) && x.own === true;
}

/** A real calendar day, YYYY-MM-DD (2027-02-30 is not one). */
const realDay = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
/** The timings an own crop can have (the shapes its editor makes): one sowing or planting, or starting indoors then
 * planting out at least a week later. */
function okOwnTimings(t: Crop['timings']): boolean {
  if (t.length === 1) return t[0].step === 'sow' || t[0].step === 'plant';
  return t.length === 2 && t[0].step === 'indoor' && t[1].step === 'transplant' && t[0].weeks < t[1].weeks;
}

export const isDone = (k: unknown, v: unknown) => str(k) && /^\d{4}:[a-z0-9-]+:(indoor|transplant|sow|plant|harvest)$/.test(k) && str(v) && realDay(v);

/** The bed as planted by hand: without the note of a ready plan. */
export function byHand(b: Bed): Bed {
  const next = { ...b };
  delete next.readyPlan;
  return next;
}
/** A damaged note costs only the note, never the bed. */
const cleanBed = (b: Bed): Bed => (b.readyPlan === undefined || (str(b.readyPlan) && !!b.readyPlan && b.readyPlan.length <= NAME_MAX) ? b : byHand(b));

/** Keeps the first of each id: a second row with the same id would silently replace the first in storage. */
function firstById<T extends { id: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter(x => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

/** Settings with every damaged or missing value put back to its default. */
export function cleanSettings(raw: Record<string, unknown>): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  if (okMonthDay(raw.lastFrost)) s.lastFrost = raw.lastFrost;
  if (okMonthDay(raw.firstFrost)) s.firstFrost = raw.firstFrost;
  if (typeof raw.noFrost === 'boolean') s.noFrost = raw.noFrost;
  if (raw.units === 'ft' || raw.units === 'cm') s.units = raw.units;
  if (typeof raw.onboarded === 'boolean') s.onboarded = raw.onboarded;
  if (int(raw.rateAsked, 0, 99)) s.rateAsked = raw.rateAsked;
  return s;
}

/** Up to 1.1.1 nothing was stored about asking for a rating, and the request came at these many ticked jobs. */
const OLD_ASK_AT = [3, 20];
/** How many rating requests this garden has used up; for one last opened by 1.1.1, worked out from its ticks. */
export const asksUsed = (d: Pick<Data, 'done' | 'settings'>): number =>
  d.settings.rateAsked ?? OLD_ASK_AT.filter(n => Object.keys(d.done).length >= n).length;

type Raw = { beds?: unknown[]; plantings?: unknown[]; done?: unknown; own?: unknown[]; settings?: Record<string, unknown> };

/** Keeps only what makes sense, and counts the rest (a damaged file) so the app can say so. */
export function checkData(raw: Raw): { data: Data; bad: number } {
  const beds = firstById((raw.beds ?? []).filter(isBed)).slice(0, MAX_BEDS).map(cleanBed);
  const bedById = new Map(beds.map(b => [b.id, b]));
  const own = firstById((raw.own ?? []).filter(isOwnCrop)).slice(0, OWN_MAX);
  const known = new Set([...CROPS.map(c => c.id), ...own.map(c => c.id)]);
  // A square outside its bed (or of a bed that is gone) is damage too; one square holds one planting.
  const seen = new Set<string>();
  const plantings = firstById((raw.plantings ?? []).filter(isPlanting)).filter(p => {
    const b = bedById.get(p.bedId);
    const k = `${p.bedId}:${p.cell}`;
    if (!b || p.cell >= b.cols * b.rows || seen.has(k) || !known.has(p.crop)) return false;
    seen.add(k);
    return true;
  });
  const rawDone = raw.done && typeof raw.done === 'object' && !Array.isArray(raw.done) ? raw.done as Record<string, unknown> : {};
  const done: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawDone)) if (isDone(k, v)) done[k] = v as string;
  const rawSettings = raw.settings ?? {};
  const settings = cleanSettings(rawSettings);
  const resetSettings = (Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[])
    .filter(k => rawSettings[k] !== undefined && JSON.stringify(rawSettings[k]) !== JSON.stringify(settings[k])).length;
  const bad = (raw.beds?.length ?? 0) - beds.length + (raw.plantings?.length ?? 0) - plantings.length
    + (raw.own?.length ?? 0) - own.length + Object.keys(rawDone).length - Object.keys(done).length + resetSettings;
  return { data: { beds, plantings, done, own, settings }, bad };
}

/** A bed's size in the gardener's units: "4 × 4 ft" or "120 × 120 cm" (squares are 30 cm). */
export function sizeText(b: Pick<Bed, 'cols' | 'rows'>, units: Units): string {
  return units === 'ft' ? `${b.cols} × ${b.rows} ft` : `${b.cols * 30} × ${b.rows * 30} cm`;
}

export const squareText = (units: Units) => (units === 'ft' ? '1 ft' : '30 cm');
