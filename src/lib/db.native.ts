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
  let unparsed = 0;
  const rows: Record<Kind, [string, unknown][]> = { bed: [], planting: [], done: [], own: [], setting: [] };
  for (const r of d.getAllSync<{ kind: string; id: string; json: string }>('SELECT kind, id, json FROM item')) {
    if (!(r.kind in rows)) { unparsed++; continue; }
    try { rows[r.kind as Kind].push([r.id, JSON.parse(r.json)]); } catch { unparsed++; }
  }
  const { data, bad } = checkData({
    beds: rows.bed.map(r => r[1]), plantings: rows.planting.map(r => r[1]), own: rows.own.map(r => r[1]),
    done: Object.fromEntries(rows.done), settings: Object.fromEntries(rows.setting),
  });
  problem = bad + unparsed;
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
