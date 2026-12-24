/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock must run before the imports, and a test reopens the app with require() */
// Ready-made plans: they fill any bed from crops in the list, come out with every date and none too late in every region
// offered, and never replace anything the gardener chose. Saved on real SQLite, like store.test.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { cropOf, grown, nextJobs, plan, usedCrops } from '../garden';
import { PRESETS } from '../frost';
import { blank, type Bed, checkData, type Data, MAX_SIDE, type Planting } from '../model';
import { READY_FROM, READY_PLANS, readyPlanOf, readySquares, readyWords } from '../ready-plans';

jest.mock('expo-sqlite', () => jest.requireActual('../../../test-support/fake-expo-sqlite'));
jest.mock('../paths.native', () => ({ support: () => ({ exists: true, create: () => undefined, uri: 'file:///support/' }), dirUri: () => '/support' }));
jest.mock('../pro', () => ({ isPro: () => false, NEEDS_PRO: { beds: 'Pro' } }));

type Store = typeof import('../store');
const fake = () => require('expo-sqlite').__fake as { reset(): void; raw(f: string): { exec(s: string): void; close(): void } };
const open = (): Store => { jest.resetModules(); return require('../store') as Store; };

const bed = (cols: number, rows: number): Bed => ({ id: 'b', name: 'Bed', cols, rows, createdAt: 1, updatedAt: 1 });
const planted = (b: Bed, crops: string[]): Planting[] => crops.map((crop, cell) => ({ id: `p${cell}`, bedId: b.id, cell, crop, variety: '', updatedAt: 1 }));
const SIZES = Array.from({ length: MAX_SIDE * MAX_SIDE }, (_, i) => bed((i % MAX_SIDE) + 1, Math.floor(i / MAX_SIDE) + 1));

beforeEach(() => { jest.resetModules(); fake().reset(); jest.spyOn(console, 'warn').mockImplementation(() => {}); });

describe('what the plans put in a bed', () => {
  test('every size of bed is filled, square by square, with crops from the list that take a square or less', () => {
    for (const b of SIZES) for (const r of READY_PLANS) {
      const crops = readySquares(r, b);
      expect(crops).toHaveLength(b.cols * b.rows);
      for (const id of crops) expect(cropOf(id, [])?.perSquare).toBeGreaterThanOrEqual(1);
      expect(checkData({ beds: [b], plantings: planted(b, crops) }).bad).toBe(0);
    }
  });
  test('the tall crop stands in the top row only, and never fills more than a quarter of a bed (rounded up)', () => {
    for (const b of SIZES) for (const r of READY_PLANS) {
      const at = readySquares(r, b).flatMap((id, cell) => (id === r.tall ? [cell] : []));
      expect(at.every(cell => cell < b.cols)).toBe(true);
      expect(at.length).toBeLessThanOrEqual(Math.ceil((b.cols * b.rows) / 4));
      if (r.tall) expect(at.length).toBeGreaterThan(0);
    }
  });
  test('a 4 × 4 bed holds every crop its plan names, and the words say exactly those', () => {
    const words = Object.fromEntries(READY_PLANS.map(r => [r.id, readyWords(r, bed(4, 4))]));
    expect(words).toEqual({
      mixed: 'Tomato, basil, lettuce, carrot, radish, bush beans, marigold',
      salad: 'Lettuce, spinach, radish, arugula, scallion, carrot, beet',
      summer: 'Tomato, pepper, basil, bush beans, marigold',
    });
  });
  test('in every region offered, every plan has all its dates and nothing that ripens after the first frost', () => {
    for (const today of ['2026-12-24', '2027-02-10', '2027-05-01']) for (const f of PRESETS) for (const r of READY_PLANS) {
      const b = bed(4, 4);
      const d: Data = { ...blank(), beds: [b], plantings: planted(b, readySquares(r, b)), settings: { ...blank().settings, lastFrost: f.last, firstFrost: f.first } };
      const p = plan(d, today);
      if (p.kind !== 'jobs') throw new Error(`${f.id} ${r.id}: ${p.kind}`);
      expect([f.id, r.id, p.undated, p.jobs.filter(j => j.frostLate).map(j => j.key)]).toEqual([f.id, r.id, [], []]);
      expect(new Set(p.jobs.map(j => j.crop.id)).size).toBe(grown(d).length);
    }
  });
  test('a bed counts as a ready plan only with that plan noted on it and every square as the plan left it', () => {
    for (const size of SIZES.filter(x => x.cols * x.rows >= READY_FROM)) for (const r of READY_PLANS) {
      const full = planted(size, readySquares(r, size));
      const b: Bed = { ...size, readyPlan: r.id };
      expect(readyPlanOf(b, full)?.id).toBe(r.id);
      expect(readyPlanOf(size, full)).toBeNull(); // the same squares, planted by hand
      expect(readyPlanOf({ ...size, readyPlan: READY_PLANS.find(x => x.id !== r.id)!.id }, full)).toBeNull();
      expect(readyPlanOf({ ...size, readyPlan: 'from-a-later-version' }, full)).toBeNull();
      expect(readyPlanOf(b, full.slice(1))).toBeNull();
      expect(readyPlanOf(b, full.map((p, i) => (i ? p : { ...p, crop: 'kale' })))).toBeNull();
      expect(readyPlanOf(b, full.map((p, i) => (i ? p : { ...p, variety: 'Sungold' })))).toBeNull();
      expect(readyPlanOf(b, full.map((p, i) => (i ? p : { ...p, updatedAt: 2 })))).toBeNull(); // planted again later
    }
  });
});

/** Which ready plan this bed counts as, as the app has it now. */
const planOf = (s: Store, id: string) => readyPlanOf(s.getData().beds.find(x => x.id === id)!, s.getData().plantings)?.id ?? null;
/** The note as it is on disk: on the bed's own row. */
const noted = (s: Store, id: string) => s.fileData().data.beds.find(x => x.id === id)!.readyPlan;
const cropAt = (s: Store, id: string, cell: number) => s.getData().plantings.find(p => p.bedId === id && p.cell === cell)!.crop;

describe('putting one in a bed', () => {
  test('it is saved whole, swapped for another while untouched, emptied again, and other beds are left alone', () => {
    let s = open();
    const other = s.addBed(2, 2);
    s.plant(other.id, [0], 'kale');
    const b = s.addBed(4, 4);
    s.setReadyPlan(b.id, 'mixed');
    s = open();
    const here = () => s.getData().plantings.filter(p => p.bedId === b.id);
    expect(planOf(s, b.id)).toBe('mixed');
    s.setReadyPlan(b.id, 'salad');
    s = open();
    expect(planOf(s, b.id)).toBe('salad');
    expect(here()).toHaveLength(16);
    s.setReadyPlan(b.id, null);
    s = open();
    expect(here()).toEqual([]);
    expect(noted(s, b.id)).toBeUndefined();
    expect(noted(s, other.id)).toBeUndefined();
    expect(s.getData().plantings.map(p => p.crop)).toEqual(['kale']);
  });
  test('a bed with anything of the gardener\'s own in it is refused, whatever is asked, and stays as it was', () => {
    const s = open();
    const b = s.addBed(4, 4);
    s.plant(b.id, [3], 'kale');
    const one = s.getData().plantings;
    expect(() => s.setReadyPlan(b.id, 'mixed')).toThrow(/Nothing was replaced/);
    expect(() => s.setReadyPlan(b.id, null)).toThrow(/Nothing was replaced/);
    expect(s.getData().plantings).toEqual(one);
    s.clearSquares(b.id, [3]);
    s.setReadyPlan(b.id, 'mixed');
    s.setVariety(b.id, 0, 'Sungold');
    expect(() => s.setReadyPlan(b.id, 'salad')).toThrow(/Nothing was replaced/);
    expect(s.getData().plantings.find(p => p.bedId === b.id && p.cell === 0)).toMatchObject({ crop: 'tomato', variety: 'Sungold' });
  });
  test('the same squares planted by hand are the gardener\'s: no plan replaces them and nothing empties them', () => {
    let s = open();
    const b = s.addBed(4, 4);
    for (const r of READY_PLANS) {
      readySquares(r, b).forEach((crop, cell) => s.plant(b.id, [cell], crop));
      s = open();
      const mine = s.getData().plantings;
      expect(mine).toHaveLength(16);
      expect(planOf(s, b.id)).toBeNull();
      for (const other of [...READY_PLANS.map(x => x.id), null]) expect(() => s.setReadyPlan(b.id, other)).toThrow(/Nothing was replaced/);
      expect(s.getData().plantings).toEqual(mine);
    }
  });
  test.each<[string, (s: Store, id: string) => void]>([
    ['the same crop planted again in its square', (s, id) => s.plant(id, [0], cropAt(s, id, 0))],
    ['a square changed and changed back', (s, id) => { const was = cropAt(s, id, 5); s.plant(id, [5], 'kale'); s.plant(id, [5], was); }],
    ['a square cleared and planted again', (s, id) => { const was = cropAt(s, id, 5); s.clearSquares(id, [5]); s.plant(id, [5], was); }],
    ['a variety named and taken off again', (s, id) => { s.setVariety(id, 0, 'Sungold'); s.setVariety(id, 0, ''); }],
    ['the bed made longer and short again', (s, id) => { s.updateBed(id, { name: '', cols: 4, rows: 5 }); s.updateBed(id, { name: '', cols: 4, rows: 4 }); }],
  ])('any change by hand makes the bed the gardener\'s for good, even where every square ends up as it was: %s', (_, change) => {
    let s = open();
    const b = s.addBed(4, 4);
    s.setReadyPlan(b.id, 'mixed');
    const before = s.getData().plantings.map(p => `${p.cell}:${p.crop}:${p.variety}`).sort();
    // On a clock standing still, so that only the note can tell: the times on the squares are a second line (1.1.1 below).
    const clock = jest.spyOn(Date, 'now').mockReturnValue(s.getData().plantings[0].updatedAt);
    change(s, b.id);
    clock.mockRestore();
    for (const now of [s, open()]) {
      s = now;
      expect(s.getData().plantings.map(p => `${p.cell}:${p.crop}:${p.variety}`).sort()).toEqual(before);
      expect(noted(s, b.id)).toBeUndefined();
      expect(planOf(s, b.id)).toBeNull();
      expect(() => s.setReadyPlan(b.id, null)).toThrow(/Nothing was replaced/);
    }
  });
  test('each single change drops the note by itself; a new name for the bed, or a change of nothing, does not', () => {
    const s = open();
    const b = s.addBed(4, 4);
    const refill = () => { s.clearSquares(b.id, Array.from({ length: 16 }, (_, i) => i)); s.setReadyPlan(b.id, 'mixed'); expect(noted(s, b.id)).toBe('mixed'); };
    for (const change of [() => s.plant(b.id, [0], 'tomato'), () => s.clearSquares(b.id, [3]), () => s.setVariety(b.id, 0, 'Sungold'),
      () => s.updateBed(b.id, { name: '', cols: 4, rows: 5 })]) {
      refill();
      change();
      expect(noted(s, b.id)).toBeUndefined();
      s.updateBed(b.id, { name: '', cols: 4, rows: 4 });
    }
    refill();
    s.updateBed(b.id, { name: 'Back bed', cols: 4, rows: 4 });
    s.setVariety(b.id, 0, ' ');
    s.clearSquares(b.id, []);
    expect(planOf(s, b.id)).toBe('mixed');
  });
  test('a change by hand that could not be saved leaves the note and the squares as they were', () => {
    let s = open();
    const b = s.addBed(4, 4);
    s.setReadyPlan(b.id, 'mixed');
    const raw = fake().raw('sowplot.db');
    raw.exec("CREATE TRIGGER late BEFORE INSERT ON item WHEN new.kind = 'bed' BEGIN SELECT RAISE(ABORT, 'disk full'); END;");
    raw.close();
    for (const change of [() => s.plant(b.id, [5], 'kale'), () => s.clearSquares(b.id, [5]), () => s.setVariety(b.id, 5, 'x')]) expect(change).toThrow(s.SAVE_FAILED);
    expect(planOf(s, b.id)).toBe('mixed');
    s = open();
    expect(planOf(s, b.id)).toBe('mixed');
    expect(s.getData().plantings).toHaveLength(16);
  });
  test('43bx: a phone that fills up halfway through a swap keeps the old plan whole, on screen and on disk', () => {
    let s = open();
    const b = s.addBed(4, 4);
    s.setReadyPlan(b.id, 'mixed');
    const raw = fake().raw('sowplot.db');
    raw.exec("CREATE TRIGGER late BEFORE INSERT ON item WHEN new.json LIKE '%\"cell\":15%' BEGIN SELECT RAISE(ABORT, 'disk full'); END;");
    raw.close();
    expect(() => s.setReadyPlan(b.id, 'salad')).toThrow(s.SAVE_FAILED);
    expect(planOf(s, b.id)).toBe('mixed');
    s = open();
    expect(planOf(s, b.id)).toBe('mixed');
  });
});

// fixtures/v1.1.1 was written by the live version's own code (c818982): a garden made in it, and two 1.2.0 backups restored
// in it and changed there. In each, the squares of the first bed are a ready plan's, or were.
describe('backups, both ways', () => {
  const file = (name: string) => readFileSync(join(__dirname, 'fixtures/v1.1.1', name), 'utf8');
  const { makeBackup, readBackup } = jest.requireActual<typeof import('../backup')>('../backup');
  test('one from 1.1.1 opens unchanged, and every bed in it counts as planted by hand', () => {
    let s = open();
    s.replaceGarden(readBackup(file('backup.json')).next);
    s = open();
    const was = JSON.parse(file('backup.json')) as Data;
    const now = s.getData();
    const byId = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1));
    expect(byId(now.beds)).toEqual(byId(was.beds));
    expect(byId(now.plantings)).toEqual(byId(was.plantings));
    expect([now.own, now.done]).toEqual([was.own, was.done]);
    expect(now.settings).toEqual({ ...was.settings, rateAsked: 0 });
    const [b] = was.beds;
    expect(now.plantings.filter(p => p.bedId === b.id).sort((x, y) => x.cell - y.cell).map(p => p.crop)).toEqual(readySquares(READY_PLANS[0], b));
    expect(planOf(s, b.id)).toBeNull();
    expect(() => s.setReadyPlan(b.id, null)).toThrow(/Nothing was replaced/);
  });
  test('one from this version keeps the note, and the bed is still a ready plan on the other phone', () => {
    let s = open();
    const a = s.addBed(4, 4);
    const b = s.addBed(3, 3);
    s.setReadyPlan(a.id, 'mixed');
    s.setReadyPlan(b.id, 'salad');
    s.plant(b.id, [0], 'kale');
    const saved = makeBackup(s.getData());
    fake().reset();
    s = open();
    s.replaceGarden(readBackup(saved).next);
    s = open();
    expect([planOf(s, a.id), planOf(s, b.id)]).toEqual(['mixed', null]);
    s.setReadyPlan(a.id, null);
    expect(s.getData().plantings.filter(p => p.bedId === a.id)).toEqual([]);
  });
  test.each(['from-1.2.0-one-square-changed.json', 'from-1.2.0-changed-and-changed-back.json'])('1.1.1 keeps the note when it changes the bed; back here it no longer counts: %s', name => {
    const s = open();
    s.replaceGarden(readBackup(file(name)).next);
    const [b] = s.getData().beds;
    expect(b.readyPlan).toBe('mixed');
    expect(planOf(s, b.id)).toBeNull();
    expect(() => s.setReadyPlan(b.id, 'salad')).toThrow(/Nothing was replaced/);
  });
  test('a damaged note costs only the note, never the bed or its squares', () => {
    for (const broken of [7, '', null, 'x'.repeat(500), { id: 'mixed' }]) {
      const b = { ...bed(4, 4), readyPlan: broken };
      const { data, bad } = checkData({ beds: [b], plantings: planted(bed(4, 4), readySquares(READY_PLANS[0], bed(4, 4))) });
      expect([bad, data.beds, data.plantings.length]).toEqual([0, [bed(4, 4)], 16]);
      expect('readyPlan' in data.beds[0]).toBe(false);
    }
  });
});

describe('what comes next, and what is already in use', () => {
  const b = bed(4, 4);
  const d: Data = { ...blank(), beds: [b], plantings: planted(b, readySquares(READY_PLANS[0], b)), settings: { ...blank().settings, lastFrost: '04-15', firstFrost: '10-20' } };
  const jobs = (today: string) => { const p = plan(d, today); return p.kind === 'jobs' ? p.jobs : []; };
  test('the next jobs run from this week on, without the ticked ones; earlier open ones are only counted', () => {
    const winter = nextJobs(jobs('2026-12-24'), {}, '2026-12-24', 3);
    expect(winter.late).toBe(0);
    expect(winter.next.map(j => j.key)).toEqual(['2027:tomato:indoor', '2027:basil:indoor', '2027:marigold:indoor']);
    expect(nextJobs(jobs('2026-12-24'), { '2027:tomato:indoor': '2026-12-24' }, '2026-12-24', 1).next.map(j => j.key)).toEqual(['2027:basil:indoor']);
    const spring = nextJobs(jobs('2027-03-15'), { '2027:basil:indoor': '2027-03-04' }, '2027-03-15', 1);
    expect(spring.late).toBe(2); // tomato and marigold, started indoors by now
    expect(spring.next.map(j => j.key)).toEqual(['2027:radish:sow']);
  });
  test('crops in use: this bed first, the latest planted first, each once, and never one that is gone', () => {
    const p = (bedId: string, cell: number, crop: string, updatedAt: number): Planting => ({ id: `${bedId}${cell}`, bedId, cell, crop, variety: '', updatedAt });
    const list = [p('x', 0, 'pea', 99), p('b', 0, 'tomato', 1), p('b', 1, 'kale', 5), p('b', 2, 'tomato', 3), p('x', 1, 'kale', 100), p('b', 3, 'own-gone', 9)];
    expect(usedCrops({ plantings: list, own: [] }, 'b', 5).map(c => c.id)).toEqual(['kale', 'tomato', 'pea']);
    expect(usedCrops({ plantings: list, own: [] }, 'b', 2).map(c => c.id)).toEqual(['kale', 'tomato']);
  });
});

describe('the note of rating requests used up', () => {
  const ticks = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${2000 + i}:tomato:indoor`, '2026-05-01']));
  test('it is saved and read back; a damaged one is dropped and shuts nothing else out', () => {
    let s = open();
    s.addBed(2, 2);
    s.setSetting('rateAsked', 1);
    s = open();
    expect(s.getData().settings.rateAsked).toBe(1);
    for (const broken of [-1, 1.5, 'x', 1e9]) expect(checkData({ settings: { rateAsked: broken, units: 'cm' } })).toMatchObject({ bad: 0, data: { settings: { units: 'cm' } } });
    expect(checkData({ settings: { rateAsked: 1.5 } }).data.settings.rateAsked).toBeUndefined();
  });
  test.each([[0, 0], [4, 1]])('from a garden 1.1.1 left with %i ticks, the first tick here saves that %i were used up', (n, asks) => {
    const { readBackup } = jest.requireActual<typeof import('../backup')>('../backup');
    const was = readBackup(readFileSync(join(__dirname, 'fixtures/v1.1.1/backup.json'), 'utf8')).next;
    let s = open();
    s.replaceGarden({ ...was, done: ticks(n) });
    const raw = fake().raw('sowplot.db');
    raw.exec("DELETE FROM item WHERE kind = 'setting' AND id = 'rateAsked'"); // 1.1.1 kept no such note
    raw.close();
    s = open();
    expect(s.getData().settings.rateAsked).toBeUndefined();
    s.tick(['2027:tomato:indoor', '2027:basil:indoor', '2027:marigold:indoor'], true, '2027-03-15');
    expect(open().getData().settings.rateAsked).toBe(asks);
  });
  test('40j: a restore never forgets a request, whether the file or the phone holds the higher count', () => {
    const { makeBackup, readBackup } = require('../backup') as typeof import('../backup');
    let s = open();
    s.setSetting('rateAsked', 2);
    s.replaceGarden(readBackup(makeBackup({ ...blank(), settings: { ...blank().settings, rateAsked: 1 } })).next);
    s = open();
    expect(s.getData().settings.rateAsked).toBe(2);
    fake().reset();
    s = open();
    s.replaceGarden(readBackup(makeBackup({ ...blank(), done: ticks(4) })).next); // a 1.1.1 backup: asked at its third tick
    s = open();
    expect(s.getData().settings.rateAsked).toBe(1);
  });
});
