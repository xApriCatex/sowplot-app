/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock must run before the imports, and a test reopens the app with require() */
// The store against the app's own db.native.ts on real SQLite (Node's, test-support/fake-expo-sqlite.js): every change
// is saved, survives a restart, and a failed save or an unreadable garden never changes or overwrites anything.
jest.mock('expo-sqlite', () => jest.requireActual('../../../test-support/fake-expo-sqlite'));
jest.mock('../paths.native', () => ({ support: () => ({ exists: true, create: () => undefined, uri: 'file:///support/' }), dirUri: () => '/support' }));
let mockPro = false;
jest.mock('../pro', () => ({
  isPro: () => mockPro,
  NEEDS_PRO: { beds: 'More than 2 beds is part of Sowplot Pro.', own: 'Your own crops are part of Sowplot Pro.', print: 'Printing is part of Sowplot Pro.' },
}));

type Store = typeof import('../store');
const fake = () => require('expo-sqlite').__fake as { reset(): void; raw(f: string): { exec(s: string): void; close(): void; prepare(sql: string): { all(): { json: string }[] } } };
/** Opens the app afresh, as after closing it on the phone. */
const open = (): Store => { jest.resetModules(); return require('../store') as Store; };

beforeEach(() => { jest.resetModules(); fake().reset(); mockPro = false; });

test('beds, squares, ticks and frost dates are saved and come back after a restart', () => {
  let s = open();
  const b = s.addBed(4, 4);
  expect(b.name).toBe('Bed 1');
  s.plant(b.id, [0, 1, 1, 99], 'tomato'); // a repeated and an outside square are ignored
  s.setVariety(b.id, 0, '  Sungold  ');
  s.setFrost({ lastFrost: '04-15', firstFrost: '10-20', noFrost: false });
  s.tick(['2027:tomato:indoor'], true, '2027-02-20');
  s = open();
  const d = s.getData();
  expect(d.beds.map(x => x.name)).toEqual(['Bed 1']);
  expect(d.plantings.map(p => [p.cell, p.crop, p.variety]).sort()).toEqual([[0, 'tomato', 'Sungold'], [1, 'tomato', '']]);
  expect(d.settings.lastFrost).toBe('04-15');
  expect(d.done).toEqual({ '2027:tomato:indoor': '2027-02-20' });
});

test('replanting a square with the same crop keeps its variety; another crop clears it', () => {
  const s = open();
  const b = s.addBed(2, 2);
  s.plant(b.id, [0], 'tomato');
  s.setVariety(b.id, 0, 'Sungold');
  s.plant(b.id, [0], 'tomato');
  expect(s.getData().plantings[0].variety).toBe('Sungold');
  s.plant(b.id, [0], 'basil');
  expect(s.getData().plantings).toHaveLength(1);
  expect(s.getData().plantings[0]).toMatchObject({ crop: 'basil', variety: '' });
});

test('free: two beds; Pro: more, and own crops', () => {
  const s = open();
  s.addBed(4, 4);
  s.addBed(4, 4);
  expect(s.canAddBed()).toBe(false);
  expect(() => s.addBed(4, 4)).toThrow(/Pro/);
  expect(() => s.saveOwnCrop({ name: 'X', short: '', group: 'veg', tint: 0, perSquare: 4, hardiness: 'hardy', timings: [{ step: 'sow', weeks: 0, from: 'last' }], harvestDays: null, note: '' })).toThrow(/Pro/);
  mockPro = true;
  expect(s.addBed(4, 4).name).toBe('Bed 3');
  const c = s.saveOwnCrop({ name: '  Cherry  tomato ', short: '', group: 'fruit', tint: 6, perSquare: 1, hardiness: 'tender', timings: [{ step: 'plant', weeks: 1, from: 'last' }], harvestDays: 60, note: '' });
  expect(c).toMatchObject({ name: 'Cherry tomato', short: 'Ch', own: true });
  // Editing and deleting an own crop stay free once Pro is gone.
  mockPro = false;
  s.saveOwnCrop({ ...c, name: 'Cherry' });
  expect(s.getData().own[0].name).toBe('Cherry');
  s.plant(s.getData().beds[0].id, [0, 1], c.id);
  s.deleteOwnCrop(c.id);
  expect(open().getData()).toMatchObject({ own: [], plantings: [] });
});

test('resizing keeps squares in their row and column and clears the rest, on disk too', () => {
  let s = open();
  const b = s.addBed(4, 2);
  s.plant(b.id, [3, 5], 'kale'); // row 0 col 3; row 1 col 1
  s.updateBed(b.id, { name: 'Front', cols: 2, rows: 2 });
  s = open();
  expect(s.getData().beds[0]).toMatchObject({ name: 'Front', cols: 2, rows: 2 });
  expect(s.getData().plantings.map(p => p.cell)).toEqual([3]);
});

test('deleting a bed deletes its squares too', () => {
  let s = open();
  const a = s.addBed(2, 2);
  const b = s.addBed(2, 2);
  s.plant(a.id, [0, 1], 'pea');
  s.plant(b.id, [0], 'pea');
  s.deleteBed(a.id);
  s = open();
  expect(s.getData().plantings.map(p => p.bedId)).toEqual([b.id]);
});

test('a failed save changes nothing, on screen or on disk', () => {
  let s = open();
  const b = s.addBed(2, 2);
  const raw = fake().raw('sowplot.db');
  raw.exec("CREATE TRIGGER no_more BEFORE INSERT ON item BEGIN SELECT RAISE(ABORT, 'disk full'); END;");
  raw.close();
  expect(() => s.plant(b.id, [0, 1], 'pea')).toThrow(s.SAVE_FAILED);
  expect(s.getData().plantings).toEqual([]);
  s = open();
  expect(s.getData().plantings).toEqual([]);
});

test('an unreadable garden is never saved over', () => {
  let s = open();
  s.addBed(2, 2);
  const raw = fake().raw('sowplot.db');
  raw.exec('ALTER TABLE item RENAME TO gone');
  raw.close();
  s = open();
  expect(s.gardenUnreadable()).toBe(true);
  expect(() => s.addBed(2, 2)).toThrow(s.READ_FAILED);
  const back = fake().raw('sowplot.db');
  back.exec('ALTER TABLE gone RENAME TO item');
  back.close();
  // Once it can be read again, the first change is refused (the screen was showing an empty stand-in), then it works.
  expect(() => s.addBed(2, 2)).toThrow(s.READ_BACK);
  expect(s.getData().beds).toHaveLength(1);
  expect(s.addBed(2, 2).name).toBe('Bed 2');
});

test('restoring a backup replaces the whole garden in one step', () => {
  let s = open();
  s.addBed(2, 2);
  const { makeBackup, readBackup } = require('../backup') as typeof import('../backup');
  const saved = makeBackup(s.getData());
  s.addBed(3, 3);
  s.replaceGarden(readBackup(saved).next);
  s = open();
  expect(s.getData().beds).toHaveLength(1);
});

test('43hn: each damaged setting survives replacement verbatim and counts until repaired', () => {
  open().addBed(2, 2);
  const raw = fake().raw('sowplot.db');
  for (const broken of ['  torn ', '"bad"']) {
    raw.exec(`INSERT OR REPLACE INTO item VALUES ('setting','units','${broken}')`);
    const s = open();
    s.dismissProblem();
    expect(s.fileData().missing).toBe(1);
    s.setSetting('units', 'cm');
    expect(open().fileData().missing).toBe(0);
  }
  expect(raw.prepare('SELECT json FROM rescue ORDER BY rowid').all().map(r => r.json)).toEqual(['  torn ', '"bad"']);
  raw.close();
});

test('43hn: a full phone that refuses the copy still opens the garden, and nothing replaces the damaged row until it is copied', () => {
  open().addBed(2, 2);
  const raw = fake().raw('sowplot.db');
  raw.exec("INSERT INTO item VALUES ('setting','units','torn')");
  raw.exec("CREATE TABLE rescue (kind TEXT, id TEXT, json TEXT, UNIQUE(kind,id,json)); CREATE TRIGGER full BEFORE INSERT ON rescue BEGIN SELECT RAISE(ABORT, 'full'); END");
  const s = open();
  expect(s.gardenUnreadable()).toBe(false);
  expect(s.getData().beds).toHaveLength(1);
  expect(() => s.setSetting('units', 'cm')).toThrow(/Couldn't save/);
  expect(() => s.setFrost({ lastFrost: '04-01', firstFrost: null, noFrost: false })).toThrow(/Couldn't save/);
  const units = () => raw.prepare("SELECT json FROM item WHERE id = 'units'").all().map(r => r.json);
  expect(units()).toEqual(['torn']);
  raw.exec('DROP TRIGGER full');
  s.setFrost({ lastFrost: '04-01', firstFrost: null, noFrost: false });
  s.setSetting('units', 'cm');
  s.setSetting('units', 'ft');
  expect(units()).toEqual(['"ft"']);
  expect(raw.prepare('SELECT json FROM rescue').all().map(r => r.json)).toEqual(['torn']);
  raw.close();
});

test('43hs: no file of stand-ins, and count each damaged row once even after dismissal and restart', () => {
  open();
  const raw = fake().raw('sowplot.db');
  raw.exec("INSERT INTO item VALUES ('bed','a','{'),('planting','b','{}'),('setting','onboarded','true')");
  raw.close();
  const s = open();
  s.dismissProblem();
  expect(() => s.fileData()).toThrow(/2/);
  s.addBed(2, 3);
  expect(open().fileData()).toMatchObject({ missing: 2, data: { beds: [{ cols: 2 }] } });
});

test('43hn: saving another date does not repair an unreadable date with a blank', () => {
  open().addBed(2, 2);
  const raw = fake().raw('sowplot.db');
  raw.exec("INSERT INTO item VALUES ('setting','lastFrost','broken')");
  raw.close();
  open().setFrost({ lastFrost: null, firstFrost: '10-15', noFrost: false });
  expect(open().fileData().missing).toBe(1);
  open().setFrost({ lastFrost: '04-01', firstFrost: '10-15', noFrost: false });
  expect(open().fileData().missing).toBe(0);
});

test('43hs: a garden with unreadable rows stays unwell when the warning is tapped away, until they are mended', () => {
  open().addBed(2, 2);
  expect(open().gardenWell()).toBe(true);
  const raw = fake().raw('sowplot.db');
  raw.exec("INSERT INTO item VALUES ('setting','units','torn')");
  raw.close();
  let s = open();
  expect(s.gardenWell()).toBe(false);
  s.dismissProblem();
  expect(s.gardenWell()).toBe(false);
  s.setSetting('units', 'cm');
  s = open();
  expect(s.gardenWell()).toBe(true);
  const gone = fake().raw('sowplot.db');
  gone.exec('ALTER TABLE item RENAME TO gone');
  gone.close();
  expect(open().gardenWell()).toBe(false);
});

test('43hs: both file actions ask before using a partial garden and honour Cancel', async () => {
  open().addBed(3, 2);
  const raw = fake().raw('sowplot.db');
  raw.exec("INSERT INTO item VALUES ('own','a','{}'),('setting','units','bad')");
  raw.close();
  const s = open();
  s.dismissProblem();
  const ask = jest.spyOn(require('../../components/confirm'), 'confirm').mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const { gardenForFile } = require('../../components/file-action');
  expect(await gardenForFile()).toBeNull();
  expect(ask).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('2 saved entries'), 'Continue');
  expect(await gardenForFile()).toEqual(s.getData());
});
