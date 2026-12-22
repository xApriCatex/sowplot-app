// Browser preview storage (design review on the PC). The phone uses db.native.ts (SQLite) instead.
import { blank, checkData, type Data } from './model';
import { AppError } from './error-words';

export type Kind = 'bed' | 'planting' | 'done' | 'own' | 'setting';

const KEY = 'sowplot.v1';
export const RESCUE_KEY = 'sowplot.v1.unreadable';
const SAVE_FAILED = "Couldn't save: there's no room left in this browser. Nothing was changed.";

let problem = 0;
export const loadProblem = () => problem;

function storage(): Storage | undefined {
  try { return globalThis.localStorage ?? undefined; } catch { return undefined; }
}

function read(): Data {
  const raw = storage()?.getItem(KEY);
  if (!raw) return blank();
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { parsed = undefined; }
  const { data, bad } = parsed === undefined || !parsed || typeof parsed !== 'object' ? { data: blank(), bad: 1 } : checkData(parsed as Parameters<typeof checkData>[0]);
  if (bad) {
    problem = Math.max(problem, bad);
    try { if (!storage()?.getItem(RESCUE_KEY)) storage()?.setItem(RESCUE_KEY, raw); } catch { /* nowhere to keep it */ }
  }
  return data;
}

function write(d: Data) {
  const s = storage();
  if (!s) return; // private window: the preview forgets on reload
  try { s.setItem(KEY, JSON.stringify(d)); } catch { throw new AppError(SAVE_FAILED); }
}

// A batch reads once and writes once, so a failure halfway leaves the saved copy as it was.
let pending: Data | null = null;
function edit(f: (d: Data) => void) {
  if (pending) { f(pending); return; }
  const d = read();
  f(d);
  write(d);
}
export function batch(f: () => void) {
  if (pending) { f(); return; }
  pending = read();
  try { f(); write(pending); } finally { pending = null; }
}

export const loadAll = (): Data => read();

const LIST = { bed: 'beds', planting: 'plantings', own: 'own' } as const;

export function put(kind: Kind, id: string, value: unknown) {
  edit(d => {
    if (kind === 'done') d.done[id] = value as string;
    else if (kind === 'setting') (d.settings as Record<string, unknown>)[id] = value;
    else {
      const list = d[LIST[kind]] as { id: string }[];
      const i = list.findIndex(x => x.id === id);
      if (i >= 0) list[i] = value as { id: string }; else list.push(value as { id: string });
    }
  });
}

export function del(kind: Kind, ids: readonly string[]) {
  if (!ids.length) return;
  edit(d => {
    if (kind === 'done') ids.forEach(id => { delete d.done[id]; });
    else if (kind === 'setting') ids.forEach(id => { delete (d.settings as Record<string, unknown>)[id]; });
    else (d as Record<string, unknown>)[LIST[kind]] = (d[LIST[kind]] as { id: string }[]).filter(x => !ids.includes(x.id));
  });
}

export function replaceAll(next: Data) {
  edit(d => { Object.assign(d, JSON.parse(JSON.stringify(next))); });
}
