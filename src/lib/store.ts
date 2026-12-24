// The garden in memory, mirrored to storage on every change. Screens read it with useData() and refresh by themselves.
// Copied from Spokeshelf's store: a read that fails never lets an empty stand-in save over the real garden.
import { useSyncExternalStore } from 'react';

import { type Crop, fold } from './crops';
import * as db from './db';
import { cropOf, resized } from './garden';
import { READY_PLANS, readyPlanOf, readySquares } from './ready-plans';
import {
  asksUsed, type Bed, blank, byHand, type Data, FREE_BEDS, isOwnCrop, MAX_BEDS, NAME_MAX, newId, okSide, OWN_MAX, type Planting, type Settings, VARIETY_MAX,
} from './model';
import { isPro, NEEDS_PRO } from './pro';
import { AppError } from './error-words';

export const SAVE_FAILED = "Couldn't save: there may be no room left on this phone. Nothing was changed. Free up some space and try again.";
export const READ_FAILED = "Sowplot couldn't open your garden, so it isn't saving anything in case that overwrites it. Close Sowplot fully and open it again.";
export const READ_BACK = 'Your garden is back. Nothing was changed; please do that again.';

let readFailed = false;
let justRecovered = false;

function store<T>(step: () => T): T {
  if (readFailed && !retryRead()) throw new AppError(READ_FAILED);
  if (justRecovered) { justRecovered = false; throw new AppError(READ_BACK); }
  try { return step(); } catch (e) { console.warn('storage', e); throw new AppError(SAVE_FAILED); }
}

function firstRead(): Data {
  try { return db.loadAll(); } catch (e) { console.warn('storage read', e); readFailed = true; return blank(); }
}
let data: Data = firstRead();
const listeners = new Set<() => void>();

export function retryRead(): boolean {
  if (!readFailed) return true;
  try { data = db.loadAll(); } catch { return false; }
  readFailed = false; justRecovered = true;
  setNotice({ readFailed: false, problem: db.loadProblem() });
  listeners.forEach(l => l());
  return true;
}

function commit(next: Partial<Data>) {
  data = { ...data, ...next };
  listeners.forEach(l => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export const onChange = (l: () => void) => subscribe(l);
export const useData = (): Data => useSyncExternalStore(subscribe, () => data, () => data);
export const getData = (): Data => data;
/** True while the saved garden could not be read. */
export const gardenUnreadable = () => readFailed;
/** True while everything saved could be read. Asks storage itself: tapping the warning away does not mend what is missing. */
export const gardenWell = () => !readFailed && !db.loadProblem();

// Recheck the saved rows, independent of the dismissible launch notice.
export function fileData() {
  if (readFailed && !retryRead()) throw new AppError(READ_FAILED);
  let snapshot: Data;
  try { snapshot = db.loadAll(); } catch { throw new AppError(READ_FAILED); }
  const missing = db.loadProblem();
  if (missing && !snapshot.beds.length && !snapshot.own.length && !Object.keys(snapshot.done).length) {
    throw new AppError(`Sowplot couldn't read ${missing} saved ${missing === 1 ? 'entry' : 'entries'}, so there's no garden to save.`);
  }
  return { data: snapshot, missing };
}

type Notice = { flash: { text: string; at: number } | null; problem: number; readFailed: boolean };
let notice: Notice = { flash: null, problem: readFailed ? 0 : db.loadProblem(), readFailed };
function setNotice(n: Partial<Notice>) { notice = { ...notice, ...n }; }
export const useNotices = (): Notice => useSyncExternalStore(subscribe, () => notice, () => notice);
export function dismissProblem() { setNotice({ problem: 0 }); commit({}); }
export function setFlash(text: string) { setNotice({ flash: { text, at: Date.now() } }); commit({}); }

const cleanName = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);

// ---- beds ----
/** Whether one more bed can be added now (free: up to FREE_BEDS). */
export const canAddBed = (d: Data = data, pro = isPro()) => d.beds.length < (pro ? MAX_BEDS : FREE_BEDS);

/** A new bed, empty. Its name defaults to "Bed 1", "Bed 2"... */
export function addBed(cols: number, rows: number, name = ''): Bed {
  if (!okSide(cols) || !okSide(rows)) throw new AppError('A bed is 1 to 12 squares each way.');
  if (data.beds.length >= MAX_BEDS) throw new AppError(`Sowplot holds up to ${MAX_BEDS} beds.`);
  if (!canAddBed()) throw new AppError(NEEDS_PRO.beds);
  let n = data.beds.length + 1;
  while (data.beds.some(b => b.name === `Bed ${n}`)) n++;
  const now = Date.now();
  const b: Bed = { id: newId(), name: cleanName(name, NAME_MAX) || `Bed ${n}`, cols, rows, createdAt: now, updatedAt: now };
  store(() => db.put('bed', b.id, b));
  commit({ beds: [...data.beds, b] });
  return b;
}

/** Renames and resizes a bed. Squares keep their row and column; squares that no longer fit are cleared. */
export function updateBed(id: string, next: { name: string; cols: number; rows: number }) {
  const b = data.beds.find(x => x.id === id);
  if (!b) throw new AppError('That bed has been deleted.');
  if (!okSide(next.cols) || !okSide(next.rows)) throw new AppError('A bed is 1 to 12 squares each way.');
  const sameSize = b.cols === next.cols && b.rows === next.rows; // a new name alone leaves a ready plan untouched
  const nb: Bed = { ...(sameSize ? b : byHand(b)), name: cleanName(next.name, NAME_MAX) || b.name, cols: next.cols, rows: next.rows, updatedAt: Date.now() };
  const { kept, lost } = sameSize ? { kept: [], lost: [] } : resized(b, nb.cols, nb.rows, data.plantings);
  store(() => db.batch(() => {
    db.put('bed', nb.id, nb);
    db.del('planting', lost.map(p => p.id));
    kept.forEach(p => db.put('planting', p.id, p));
  }));
  const moved = new Map(kept.map(p => [p.id, p]));
  const gone = new Set(lost.map(p => p.id));
  commit({ beds: data.beds.map(x => (x.id === id ? nb : x)), plantings: data.plantings.filter(p => !gone.has(p.id)).map(p => moved.get(p.id) ?? p) });
}

export function deleteBed(id: string) {
  const gone = data.plantings.filter(p => p.bedId === id).map(p => p.id);
  store(() => db.batch(() => { db.del('planting', gone); db.del('bed', [id]); }));
  commit({ beds: data.beds.filter(b => b.id !== id), plantings: data.plantings.filter(p => p.bedId !== id) });
}

// ---- squares ----
/** Saves a change made by hand to a bed's squares and, in the same step, drops its note of a ready plan: from here on the
 *  bed is the gardener's own. Returns the beds as they are then. */
function saveByHand(bedId: string, step: () => void): Bed[] {
  const noted = data.beds.find(b => b.id === bedId && b.readyPlan !== undefined);
  store(() => db.batch(() => { step(); if (noted) db.put('bed', noted.id, byHand(noted)); }));
  return noted ? data.beds.map(b => (b.id === bedId ? byHand(b) : b)) : data.beds;
}

/** Plants a crop in the given squares of a bed. A square that already has this crop keeps its variety. */
export function plant(bedId: string, cells: readonly number[], crop: string) {
  const b = data.beds.find(x => x.id === bedId);
  if (!b) throw new AppError('That bed has been deleted.');
  if (!cropOf(crop, data.own)) throw new AppError('That crop has been deleted.');
  const ok = [...new Set(cells)].filter(c => Number.isInteger(c) && c >= 0 && c < b.cols * b.rows);
  if (!ok.length) return;
  const now = Date.now();
  const byCell = new Map(data.plantings.filter(p => p.bedId === bedId).map(p => [p.cell, p]));
  const put: Planting[] = ok.map(cell => {
    const old = byCell.get(cell);
    return old ? { ...old, crop, variety: old.crop === crop ? old.variety : '', updatedAt: now } : { id: newId(), bedId, cell, crop, variety: '', updatedAt: now };
  });
  const beds = saveByHand(bedId, () => put.forEach(p => db.put('planting', p.id, p)));
  const ids = new Set(put.map(p => p.id));
  commit({ beds, plantings: [...data.plantings.filter(p => !ids.has(p.id)), ...put] });
}

/** Fills a bed with a ready-made plan, every square in one step, or empties it again (null), and notes on the bed which
 *  plan it was. Only an empty bed, or one a ready-made plan filled and nobody changed since, is touched: nothing the
 *  gardener chose is ever replaced. */
export function setReadyPlan(bedId: string, planId: string | null) {
  const b = data.beds.find(x => x.id === bedId);
  if (!b) throw new AppError('That bed has been deleted.');
  const old = data.plantings.filter(p => p.bedId === bedId);
  const now = old.length ? readyPlanOf(b, old) : null;
  if (old.length && !now) throw new AppError('This bed has been changed since. Nothing was replaced.');
  if ((now?.id ?? null) === planId) return;
  const next = READY_PLANS.find(r => r.id === planId);
  if (planId !== null && !next) throw new AppError('That plan is not in this version of Sowplot.');
  const at = Date.now();
  const put: Planting[] = next ? readySquares(next, b).map((crop, cell) => ({ id: newId(), bedId, cell, crop, variety: '', updatedAt: at })) : [];
  const nb: Bed = next ? { ...b, readyPlan: next.id } : byHand(b);
  store(() => db.batch(() => {
    db.del('planting', old.map(p => p.id));
    put.forEach(p => db.put('planting', p.id, p));
    db.put('bed', nb.id, nb);
  }));
  commit({ beds: data.beds.map(x => (x.id === bedId ? nb : x)), plantings: [...data.plantings.filter(p => p.bedId !== bedId), ...put] });
}

export function clearSquares(bedId: string, cells: readonly number[]) {
  const set = new Set(cells);
  const gone = data.plantings.filter(p => p.bedId === bedId && set.has(p.cell));
  if (!gone.length) return;
  const beds = saveByHand(bedId, () => db.del('planting', gone.map(p => p.id)));
  const ids = new Set(gone.map(p => p.id));
  commit({ beds, plantings: data.plantings.filter(p => !ids.has(p.id)) });
}

export function setVariety(bedId: string, cell: number, variety: string) {
  const p = data.plantings.find(x => x.bedId === bedId && x.cell === cell);
  if (!p) throw new AppError('That square has been cleared.');
  const v = cleanName(variety, VARIETY_MAX);
  if (v === p.variety) return;
  const next = { ...p, variety: v, updatedAt: Date.now() };
  const beds = saveByHand(bedId, () => db.put('planting', next.id, next));
  commit({ beds, plantings: data.plantings.map(x => (x.id === p.id ? next : x)) });
}

// ---- jobs ----
/** Ticks jobs done (with today's date) or not done. */
export function tick(keys: readonly string[], on: boolean, todayIso: string) {
  const change = keys.filter(k => !!data.done[k] !== on);
  if (!change.length) return;
  // The rating requests 1.1.1 used up are worked out from the ticks (asksUsed), so they are written down before the first
  // tick on this version: otherwise three late jobs ticked on a first visit would read as "already asked".
  const settings: Settings = { ...data.settings, rateAsked: asksUsed(data) };
  const unwritten = data.settings.rateAsked === undefined;
  store(() => db.batch(() => {
    if (unwritten) db.put('setting', 'rateAsked', settings.rateAsked);
    if (on) change.forEach(k => db.put('done', k, todayIso)); else db.del('done', change);
  }));
  const done = { ...data.done };
  change.forEach(k => { if (on) done[k] = todayIso; else delete done[k]; });
  commit({ done, settings });
}

// ---- own crops (Pro to add; editing and deleting stay free) ----
export function saveOwnCrop(c: Omit<Crop, 'id' | 'own'> & { id?: string }): Crop {
  const editing = c.id ? data.own.find(x => x.id === c.id) : undefined;
  if (c.id && !editing) throw new AppError('That crop has been deleted.');
  if (!editing && !isPro()) throw new AppError(NEEDS_PRO.own);
  if (!editing && data.own.length >= OWN_MAX) throw new AppError(`Sowplot holds up to ${OWN_MAX} of your own crops.`);
  const name = cleanName(c.name, NAME_MAX);
  const next: Crop = { ...c, id: editing?.id ?? `own-${newId()}`, name, short: cleanName(c.short, 3) || name.slice(0, 2), own: true };
  if (!isOwnCrop(next)) throw new AppError('Give the crop a name, and check its numbers.');
  if (data.own.some(x => x.id !== next.id && fold(x.name) === fold(name))) throw new AppError(`You already have a crop called ${name}.`);
  store(() => db.put('own', next.id, next));
  commit({ own: editing ? data.own.map(x => (x.id === next.id ? next : x)) : [...data.own, next] });
  return next;
}

/** Deletes an own crop and clears the squares it was planted in. */
export function deleteOwnCrop(id: string) {
  const gone = data.plantings.filter(p => p.crop === id).map(p => p.id);
  store(() => db.batch(() => { db.del('planting', gone); db.del('own', [id]); }));
  const ids = new Set(gone);
  commit({ own: data.own.filter(c => c.id !== id), plantings: data.plantings.filter(p => !ids.has(p.id)) });
}

// ---- settings ----
export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  if (Object.is(data.settings[key], value)) return;
  store(() => db.put('setting', key, value));
  commit({ settings: { ...data.settings, [key]: value } });
}

/** Both frost dates at once (or "no frost"), so the calendar never shows a half-changed pair. */
export function setFrost(next: Pick<Settings, 'lastFrost' | 'firstFrost' | 'noFrost'>) {
  store(() => db.batch(() => {
    for (const key of ['lastFrost', 'firstFrost', 'noFrost'] as const) {
      if (next[key] !== data.settings[key]) db.put('setting', key, next[key]);
    }
  }));
  commit({ settings: { ...data.settings, ...next } });
}

/** Restoring a backup, or deleting everything: the whole garden replaced in one step. */
export function replaceGarden(from: Data) {
  // A rating asked for on this phone stays asked for, whatever the file says: the count only grows (40j).
  const next = { ...from, settings: { ...from.settings, rateAsked: Math.max(asksUsed(data), asksUsed(from)) } };
  store(() => db.replaceAll(next));
  commit(next);
}
