// Apple's own "enjoying Sowplot?" rating prompt, asked only once the app has done its job: back on the Garden page after
// looking at a bed plan of one's own with its dates, and once more when twenty jobs have been ticked. Never on opening the
// app, never while something is wrong or has just gone wrong, never in Sowplot's own words. iOS itself shows it at most 3
// times a year and may show nothing.
// Why not at the third ticked job (43fx; until 1.1.1 it was): someone planning in winter has nothing to tick for months.
//
// The moment passes. It is kept in memory only, and is gone once the app or the Garden page is left, two minutes after the
// plan was looked at, when anything goes wrong or any message opens, and when it has been used. The next look at a finished
// plan earns a new one. So it can never come up hours later, in the middle of something else.
// The look that earns it is counted from when the plan on the page is a finished one, and is over at the same troubles.
import { AppState } from 'react-native';
import * as StoreReview from 'expo-store-review';

import { plan, weeks } from './garden';
import { asksUsed, type Data } from './model';
import { readyPlanOf } from './ready-plans';

/** Ticked jobs at the second ask. */
export const TICKED = 20;
/** A plan has been looked at once its page was open this long. */
export const LOOKED_MS = 4000;
/** How long after that look it is still the same moment. */
export const MOMENT_MS = 120_000;
/** The Garden page settles this long before the prompt. */
export const SETTLE_MS = 1500;
/** A planned bed has at least half its squares planted, and at least this many. */
const MIN_SQUARES = 4;

let looked: { steady: number; wall: number } | null = null;
/** Counts every visit to the Garden page and everything that ends a moment, so an ask still settling knows it is out of date. */
let turn = 0;

/** A page showing a plan, while it is open. `since`: from when its plan has been a finished one, null while it is not.
 *  `over`: something went wrong or was asked meanwhile, so this look earns nothing any more. */
type Look = { good: () => boolean; since: number | null; over: boolean };
/** Usually one; two for an instant while one page takes over from another. */
const looks = new Set<Look>();

/** The time counts from the moment the plan is a finished one, and from nothing again each time it was not. */
function count(l: Look): void {
  if (l.over || !l.good()) l.since = null;
  else l.since ??= performance.now();
}

function forget(): void { looked = null; turn++; }

/** Call when something went wrong or was refused, a message opened, or the app was left: nothing is asked until a finished
 *  plan has been looked at again, from the start, on a page opened after this. */
export function dropMoment(): void {
  forget();
  looks.forEach(l => { l.over = true; l.since = null; });
}

/** From launch: leaving the app ends the moment; coming back to a page with a plan on it is a new look, so time away never
 *  counts. Returns the way to stop watching. */
export function watchLeaving(): () => void {
  const sub = AppState.addEventListener('change', s => {
    if (s !== 'active') dropMoment();
    else looks.forEach(l => { l.over = false; l.since = null; count(l); });
  });
  return () => sub.remove();
}

/**
 * True when what is on screen is a plan that came out well. A bed (its own page) or the To do list (`bedId` left out):
 * at least half a bed planted, its dates worked out, and nothing on it asking for attention (a date missing for want of a
 * frost date, a crop too late to ripen, a job from an earlier week still open). A ready-made plan nobody has touched counts
 * only on the To do list: tapping one button is not yet the gardener's own plan.
 */
export function goodPlan(d: Data, todayIso: string, bedId?: string): boolean {
  const planned = (bedId ? d.beds.filter(b => b.id === bedId) : d.beds).filter(b => {
    const n = d.plantings.filter(p => p.bedId === b.id).length;
    return n >= MIN_SQUARES && n * 2 >= b.cols * b.rows && !(bedId && readyPlanOf(b, d.plantings));
  });
  if (!planned.length) return false;
  const p = plan(bedId ? { ...d, beds: planned } : d, todayIso);
  if (p.kind === 'noFrost') return !!bedId; // no dates to wait for: the plan itself is the whole of it
  if (p.kind !== 'jobs' || p.undated.length || p.jobs.some(j => j.frostLate)) return false;
  return !weeks(p.jobs, d.done, todayIso).late.length;
}

/** Call when a page showing a plan opens; `good` says whether that plan is a finished one right now. Call `check` whenever
 *  the garden changes while the page is open, and `leave` when it is left: a look that lasted earns the moment. */
export function startLook(good: () => boolean): { check: () => void; leave: () => void } {
  const mine: Look = { good, since: null, over: false };
  looks.add(mine);
  count(mine);
  return {
    check: () => count(mine),
    leave: () => {
      count(mine);
      looks.delete(mine);
      if (mine.since !== null && performance.now() - mine.since >= LOOKED_MS) looked = { steady: performance.now(), wall: Date.now() };
    },
  };
}

// By both clocks, whichever says more: the steady one may stand still while the phone sleeps, the other can be set.
const passed = (l: { steady: number; wall: number }) => Math.max(performance.now() - l.steady, Math.abs(Date.now() - l.wall)) > MOMENT_MS;

/** How many asks will be used up by asking now; 0 when none is due. */
function due(d: Data): number {
  if (!looked || passed(looked)) return 0;
  const n = Object.keys(d.done).length >= TICKED ? 2 : 1;
  return n > asksUsed(d) ? n : 0;
}

/** Call when the Garden page is first shown: how many asks 1.1.1 used up is worked out from the ticks until then, so it is
 *  written down before that number moves. */
export function writeDownAsks(d: Data, mark: (used: number) => boolean): void {
  if (d.settings.rateAsked === undefined) mark(asksUsed(d)); // a full phone: tried again the next time
}

/**
 * Call when the Garden page comes into view. Waits for it to settle, then checks everything again on fresh data (41r).
 * `well` is false while something is wrong with the saved garden. `mark` stores how many asks are used and returns false if
 * the phone refused it: then nothing is asked, and nothing is remembered as asked either. Returns the way to end the visit.
 */
export function askOnGarden(get: () => Data, mark: (used: number) => boolean, well: () => boolean): () => void {
  const mine = ++turn;
  const ask = async () => {
    await new Promise(r => setTimeout(r, SETTLE_MS));
    if (mine !== turn || !due(get()) || !(await StoreReview.isAvailableAsync())) return;
    const n = due(get());
    if (!n || mine !== turn || !well() || AppState.currentState !== 'active') return; // never in the background
    const before = asksUsed(get());
    looked = null; // one moment, one ask, whatever comes of it
    if (!mark(n)) return;
    // Refused at the last moment (iOS has no window in front just then): nothing was shown, so it was not asked.
    try { await StoreReview.requestReview(); } catch { mark(before); }
  };
  void ask().catch(() => { /* a rating prompt is never worth an error message */ });
  // Only the moment: the page that opens instead may have begun its own look already.
  return () => { if (mine === turn) forget(); };
}
