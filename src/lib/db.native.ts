// Phone storage: SQLite in Library/Application Support, part of the phone's own backup and never purged by iOS.
// Nothing leaves the phone. Every saved thing is one row: its kind, its id and its JSON.
import * as SQLite from 'expo-sqlite';

import { checkData, type Data } from './model';
import { dirUri, support } from './paths.native';

export type Kind = 'bed' | 'planting' | 'done' | 'own' | 'setting';

// Opened on the first read, not when this file loads: an open or upgrade that fails reaches the store's guarded read,
// which shows "couldn't open your garden" and refuses saves, instead of crashing the app at launch.
let handle: SQLite.SQLiteDatabase | null = null;
function open(): SQLite.SQLiteDatabase {
  if (handle) return handle;
  const dir = support();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const d = SQLite.openDatabaseSync('sowplot.db', undefined, dirUri(dir));
  const v = d.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  for (let i = v; i < MIGRATIONS.length; i++) {
    d.withTransactionSync(() => {
      d.execSync(MIGRATIONS[i]);
      d.execSync(`PRAGMA user_version = ${i + 1}`);
    });
  }
  handle = d; // kept only once fully upgraded, so Try again opens and upgrades afresh
  return d;
}

// Each step runs once, in order; never edit an old step, add a new one.
const MIGRATIONS = [
  `CREATE TABLE item (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id));`,
];

// One transaction for a whole change (a bed and its squares together), so a failure or the app being closed halfway
// can't leave squares pointing at a bed that is gone. Steps inside share it.
let depth = 0;
function tx(f: () => void) {
  if (depth) { f(); return; }
  const d = open();
  depth++;
  try { d.withTransactionSync(f); } finally { depth--; }
}
export const batch = tx;

let problem = 0;
/** How many stored rows couldn't be read when the app started (0 when all is well). */
export const loadProblem = () => problem;

export function loadAll(): Data {
  const d = open();
  const rows: Record<Kind, [string, unknown][]> = { bed: [], planting: [], done: [], own: [], setting: [] };
  const stored = d.getAllSync<{ kind: Kind; id: string; json: string }>('SELECT kind, id, json FROM item');
  for (const { kind, id, json } of stored) {
    if (!Object.hasOwn(rows, kind)) continue;
    try {
      const value = JSON.parse(json);
      if (kind !== 'setting' && kind !== 'done' && value?.id !== id) continue;
      rows[kind].push([id, value]);
    } catch { /* counted below with the rows rejected by checkData */ }
  }
  const { data } = checkData({
    beds: rows.bed.map(r => r[1]), plantings: rows.planting.map(r => r[1]), own: rows.own.map(r => r[1]),
    done: Object.fromEntries(rows.done), settings: Object.fromEntries(rows.setting),
  });
  const kept = {
    bed: new Set(data.beds.map(b => b.id)), planting: new Set(data.plantings.map(p => p.id)),
    own: new Set(data.own.map(c => c.id)), done: new Set(Object.keys(data.done)),
    setting: new Set(rows.setting.filter(([k, v]) => Object.hasOwn(data.settings, k)
      && data.settings[k as keyof Data['settings']] === v).map(([k]) => k)),
  };
  const damaged = stored.filter(r => !Object.hasOwn(kept, r.kind) || !kept[r.kind].has(r.id));
  // Keep the original in place until a real edit replaces it. Archive each distinct version once,
  // before allowing any writes, including a whole-garden restore.
  if (damaged.length) tx(() => {
    d.execSync('CREATE TABLE IF NOT EXISTS rescue (kind TEXT, id TEXT, json TEXT, UNIQUE(kind,id,json))');
    for (const { kind, id } of damaged) {
      d.runSync('INSERT OR IGNORE INTO rescue SELECT kind,id,json FROM item WHERE kind=? AND id=?', kind, id);
    }
  });
  problem = damaged.length;
  return data;
}

export function put(kind: Kind, id: string, value: unknown) {
  open().runSync('INSERT OR REPLACE INTO item (kind, id, json) VALUES (?, ?, ?)', kind, id, JSON.stringify(value));
}

export function del(kind: Kind, ids: readonly string[]) {
  if (!ids.length) return;
  const d = open();
  tx(() => { for (const id of ids) d.runSync('DELETE FROM item WHERE kind = ? AND id = ?', kind, id); });
}

/** Replaces everything in one step (restoring a backup, or deleting everything). */
export function replaceAll(next: Data) {
  const d = open();
  tx(() => {
    d.runSync('DELETE FROM item');
    next.beds.forEach(b => put('bed', b.id, b));
    next.plantings.forEach(p => put('planting', p.id, p));
    next.own.forEach(c => put('own', c.id, c));
    Object.entries(next.done).forEach(([k, v]) => put('done', k, v));
    Object.entries(next.settings).forEach(([k, v]) => put('setting', k, v));
  });
}
