// Garden backup (free): every bed, every square, the jobs ticked, your own crops and your settings, in one small file,
// for a new phone or a reinstall. Restoring replaces the garden on this phone with the one in the file, after a yes.
import { checkData, type Data } from './model';
import { AppError } from './error-words';

export const BACKUP_KIND = 'sowplot-garden';

type Backup = { kind: typeof BACKUP_KIND; version: 1; savedAt: number } & Data;

/** The backup's file name, by the gardener's own calendar day. */
export const backupName = (d = new Date()) =>
  `sowplot-garden-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;

export function makeBackup(d: Data, now = Date.now()): string {
  const b: Backup = { kind: BACKUP_KIND, version: 1, savedAt: now, beds: d.beds, plantings: d.plantings, done: d.done, own: d.own, settings: d.settings };
  return JSON.stringify(b);
}

const NOT_A_BACKUP = "This file isn't a Sowplot garden backup. Choose the file Sowplot saved, named like sowplot-garden-2027-01-15.json.";

export type Restored = { next: Data; beds: number; squares: number };

/** Reads a backup, checked whole: a damaged file is refused, never half restored. Nothing is saved here. */
export function readBackup(text: string): Restored {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new AppError(NOT_A_BACKUP); }
  const b = raw as Partial<Backup>;
  if (!b || typeof b !== 'object' || b.kind !== BACKUP_KIND) throw new AppError(NOT_A_BACKUP);
  if (typeof b.version !== 'number' || !Number.isInteger(b.version) || b.version < 1) throw new AppError(NOT_A_BACKUP);
  if (b.version > 1) throw new AppError('This backup was made by a newer Sowplot. Update Sowplot from the App Store, then restore it again.');
  if (!Array.isArray(b.beds) || !Array.isArray(b.plantings) || !Array.isArray(b.own) || !b.done || typeof b.done !== 'object'
    || Array.isArray(b.done) || !b.settings || typeof b.settings !== 'object' || Array.isArray(b.settings)) throw new AppError(NOT_A_BACKUP);
  const { data, bad } = checkData({ beds: b.beds, plantings: b.plantings, done: b.done, own: b.own, settings: b.settings as Record<string, unknown> });
  if (bad) throw new AppError(`This backup is damaged: ${bad} ${bad === 1 ? 'entry' : 'entries'} in it can't be read. Nothing was changed.`);
  // A restored garden has been set up already: the welcome is not shown again.
  return { next: { ...data, settings: { ...data.settings, onboarded: true } }, beds: data.beds.length, squares: data.plantings.length };
}
