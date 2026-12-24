// Working things out from what is saved: which crop a square holds, how many plants that makes, and this season's
// jobs counted from the gardener's frost dates. Pure functions, so the screens and the tests share them.
import { byName, type Crop, CROPS, plantsIn, type Step, STEP_NAMES } from './crops';
import { addDays, daysBetween, frostsOf, seasonEnd, seasonOf, weekStart } from './dates';
import type { Bed, Data, Planting, Settings } from './model';

const builtIn = new Map(CROPS.map(c => [c.id, c]));

/** A crop by id, built-in or the gardener's own. */
export function cropOf(id: string, own: readonly Crop[]): Crop | undefined {
  return builtIn.get(id) ?? own.find(c => c.id === id);
}

/** Every crop to choose from: the built-in list and the gardener's own, by name. */
export function allCrops(own: readonly Crop[]): Crop[] {
  return [...CROPS, ...own].sort(byName);
}

/** What one square holds, for the bed plan: "9", or "½" / "¼" for a plant that spreads over 2 or 4 squares. */
export const perSquareShort = (perSquare: number) => (perSquare >= 1 ? String(Math.round(perSquare)) : perSquare >= 0.5 ? '½' : perSquare >= 0.25 ? '¼' : `1/${Math.round(1 / perSquare)}`);

export const cellOf = (b: Pick<Bed, 'cols'>, row: number, col: number) => row * b.cols + col;

/** Square numbers from a link ("0,4,5"): all of them inside the bed, or none at all (a damaged link plants nothing). */
export function parseCells(raw: unknown, b: Pick<Bed, 'cols' | 'rows'> | undefined): number[] {
  if (!b || typeof raw !== 'string' || !/^\d{1,3}(,\d{1,3})*$/.test(raw)) return [];
  const cells = [...new Set(raw.split(',').map(Number))];
  return cells.every(n => n < b.cols * b.rows) ? cells : [];
}

/** The squares of one bed, by square number. */
export function squaresOf(bedId: string, plantings: readonly Planting[]): Map<number, Planting> {
  return new Map(plantings.filter(p => p.bedId === bedId).map(p => [p.cell, p]));
}

/** Where every planting of a bed goes when it is resized: the same row and column, or gone when outside. */
export function resized(b: Bed, cols: number, rows: number, plantings: readonly Planting[]): { kept: Planting[]; lost: Planting[] } {
  const kept: Planting[] = [];
  const lost: Planting[] = [];
  for (const p of plantings) {
    if (p.bedId !== b.id) continue;
    const row = Math.floor(p.cell / b.cols);
    const col = p.cell % b.cols;
    if (row < rows && col < cols) kept.push({ ...p, cell: row * cols + col });
    else lost.push(p);
  }
  return { kept, lost };
}

export type Grown = { crop: Crop; squares: number; plants: number; beds: string[] };

/** What is grown across the garden: each crop with its squares and plants (counted per bed), by name. */
export function grown(d: Pick<Data, 'beds' | 'plantings' | 'own'>): Grown[] {
  const per = new Map<string, Map<string, number>>(); // crop -> bed -> squares
  const bedIds = new Set(d.beds.map(b => b.id));
  for (const p of d.plantings) {
    if (!bedIds.has(p.bedId)) continue;
    const m = per.get(p.crop) ?? new Map<string, number>();
    m.set(p.bedId, (m.get(p.bedId) ?? 0) + 1);
    per.set(p.crop, m);
  }
  const names = new Map(d.beds.map(b => [b.id, b.name]));
  const out: Grown[] = [];
  for (const [id, m] of per) {
    const crop = cropOf(id, d.own);
    if (!crop) continue;
    let squares = 0;
    let plants = 0;
    for (const n of m.values()) { squares += n; plants += plantsIn(crop.perSquare, n); }
    out.push({ crop, squares, plants, beds: d.beds.filter(b => m.has(b.id)).map(b => names.get(b.id)!) });
  }
  return out.sort((a, b) => byName(a.crop, b.crop));
}

export type JobStep = Step | 'harvest';
/** `frostLate`: a frost-tender crop whose first picking falls after the first autumn frost, so it may never ripen. */
export type Job = { key: string; crop: Crop; step: JobStep; date: string; plants: number; squares: number; frostLate: boolean };

/** What a step is called: flowers have "First flowers", food crops "First picking". */
export const stepLabel = (crop: Pick<Crop, 'group'>, step: JobStep) =>
  step === 'harvest' ? (crop.group === 'flower' ? 'First flowers' : 'First picking') : STEP_NAMES[step];

export type Dated = { step: JobStep; date: string; key: string; frostLate: boolean };

/**
 * A crop's dated jobs for the season being planned, plus the jobs of last season that fall after it ended (garlic
 * planted last autumn is still picked next summer), with last season's keys so their ticks stay.
 */
export function seasonJobs(crop: Crop, todayIso: string, s: Pick<Settings, 'lastFrost' | 'firstFrost' | 'noFrost'>): { season: number; jobs: Dated[]; undated: boolean } {
  const season = seasonOf(todayIso, s.lastFrost, s.firstFrost);
  const out: Dated[] = [];
  let undated = false;
  const add = (sn: number, keep: (date: string) => boolean) => {
    const first = frostsOf(sn, s.lastFrost, s.firstFrost).first;
    for (const { step, date } of cropDates(crop, sn, s)) {
      if (!date) { if (sn === season) undated = true; continue; }
      if (!keep(date)) continue;
      out.push({ step, date, key: jobKey(sn, crop.id, step), frostLate: step === 'harvest' && crop.hardiness === 'tender' && !!first && date > first });
    }
  };
  const prevEnd = seasonEnd(season - 1, s.lastFrost, s.firstFrost);
  add(season - 1, date => date > prevEnd);
  add(season, () => true);
  return { season, jobs: out, undated };
}

export const jobKey = (season: number, crop: string, step: JobStep) => `${season}:${crop}:${step}`;

/** The dates of a crop's steps in a season; a step counted from a frost date that isn't set has none. */
export function cropDates(crop: Crop, season: number, s: Pick<Settings, 'lastFrost' | 'firstFrost' | 'noFrost'>): { step: JobStep; date: string | null }[] {
  if (s.noFrost) return [];
  const f = frostsOf(season, s.lastFrost, s.firstFrost);
  const out: { step: JobStep; date: string | null }[] = crop.timings.map(t => {
    const base = t.from === 'last' ? f.last : f.first;
    return { step: t.step, date: base ? addDays(base, t.weeks * 7) : null };
  });
  const lastStep = out[out.length - 1];
  if (crop.harvestDays !== null && lastStep) out.push({ step: 'harvest', date: lastStep.date ? addDays(lastStep.date, crop.harvestDays) : null });
  return out;
}

/** Which frost date a crop's missing dates wait for, by its own timings: the last spring frost or the first autumn one.
 *  Null when every date it counts from is set. */
export function waitsFor(crop: Pick<Crop, 'timings'>, s: Pick<Settings, 'lastFrost' | 'firstFrost'>): 'last' | 'first' | null {
  return crop.timings.find(t => !(t.from === 'last' ? s.lastFrost : s.firstFrost))?.from ?? null;
}
export const FROST_NAME = { last: 'last spring frost', first: 'first autumn frost' } as const;
/** Crops without dates, by the frost date they wait for: the bed, the To do list and the printed plan all name the right one. */
export function waiting(undated: readonly Crop[], s: Pick<Settings, 'lastFrost' | 'firstFrost'>): { which: 'last' | 'first'; crops: Crop[] }[] {
  return (['last', 'first'] as const).map(which => ({ which, crops: undated.filter(c => waitsFor(c, s) === which) })).filter(x => x.crops.length);
}

export type Plan =
  | { kind: 'noFrost' }
  | { kind: 'noDate' }
  | { kind: 'empty'; season: number }
  | { kind: 'jobs'; season: number; jobs: Job[]; undated: Crop[] };

/** This season's jobs for everything planted, in date order (crops by name within a day). */
export function plan(d: Data, todayIso: string): Plan {
  const s = d.settings;
  if (s.noFrost) return { kind: 'noFrost' };
  if (!s.lastFrost && !s.firstFrost) return { kind: 'noDate' };
  const season = seasonOf(todayIso, s.lastFrost, s.firstFrost);
  const g = grown(d);
  if (!g.length) return { kind: 'empty', season };
  const jobs: Job[] = [];
  const undated: Crop[] = [];
  for (const x of g) {
    const r = seasonJobs(x.crop, todayIso, s);
    for (const j of r.jobs) jobs.push({ ...j, crop: x.crop, plants: x.plants, squares: x.squares });
    if (r.undated) undated.push(x.crop);
  }
  jobs.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : byName(a.crop, b.crop)));
  return { kind: 'jobs', season, jobs, undated };
}

export type Week = { start: string; jobs: Job[] };

/**
 * The to-do list: jobs from earlier weeks that are not ticked ("late"), then this week and every later week. Ticked
 * jobs from earlier weeks are only counted.
 */
export function weeks(jobs: readonly Job[], done: Record<string, string>, todayIso: string): { late: Job[]; weeks: Week[]; doneEarlier: Job[] } {
  const thisWeek = weekStart(todayIso);
  const late: Job[] = [];
  const doneEarlier: Job[] = [];
  const by = new Map<string, Job[]>();
  for (const j of jobs) {
    const w = weekStart(j.date);
    if (w < thisWeek) {
      if (done[j.key]) doneEarlier.push(j);
      else late.push(j);
      continue;
    }
    by.set(w, [...(by.get(w) ?? []), j]);
  }
  return { late, weeks: [...by.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([start, js]) => ({ start, jobs: js })), doneEarlier };
}

/** The first `n` jobs still open from this week on, and how many from earlier weeks are still open. */
export function nextJobs(jobs: readonly Job[], done: Record<string, string>, todayIso: string, n: number): { next: Job[]; late: number } {
  const w = weeks(jobs, done, todayIso);
  return { next: w.weeks.flatMap(x => x.jobs).filter(j => !done[j.key]).slice(0, n), late: w.late.length };
}

/** The crops already in the beds, for planting more of them: this bed's first, the latest planted first. */
export function usedCrops(d: Pick<Data, 'plantings' | 'own'>, bedId: string, n: number): Crop[] {
  const sorted = [...d.plantings].sort((a, b) => Number(b.bedId === bedId) - Number(a.bedId === bedId) || b.updatedAt - a.updatedAt || b.cell - a.cell);
  return [...new Set(sorted.map(p => p.crop))].flatMap(id => cropOf(id, d.own) ?? []).slice(0, n);
}

/** "this week", "next week", "in 3 weeks", "2 weeks ago". */
export function whenWeek(start: string, todayIso: string): string {
  const n = Math.round(daysBetween(weekStart(todayIso), start) / 7);
  if (n === 0) return 'This week';
  if (n === 1) return 'Next week';
  if (n > 1) return `In ${n} weeks`;
  return n === -1 ? 'Last week' : `${-n} weeks ago`;
}

/** The season's name: "2027", or "2026–27" where the first autumn frost falls in the next calendar year. */
export function seasonName(season: number, s: Pick<Settings, 'lastFrost' | 'firstFrost'>): string {
  return s.lastFrost && s.firstFrost && s.firstFrost < s.lastFrost ? `${season}–${String((season + 1) % 100).padStart(2, '0')}` : String(season);
}
