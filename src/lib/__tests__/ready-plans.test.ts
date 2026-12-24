/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock must run before the imports, and a test reopens the app with require() */
// Ready-made plans: they fill any bed from crops in the list, come out with every date and none too late in every region
// offered, and never replace anything the gardener chose. Saved on real SQLite, like store.test.ts.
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
  test('from the smallest bed they are offered for, each plan is told apart, until one square is changed, named or cleared', () => {
    for (const b of SIZES.filter(x => x.cols * x.rows >= READY_FROM)) for (const r of READY_PLANS) {
      const full = planted(b, readySquares(r, b));
      expect(readyPlanOf(b, full)?.id).toBe(r.id);
      expect(readyPlanOf(b, full.slice(1))).toBeNull();
      expect(readyPlanOf(b, full.map((p, i) => (i ? p : { ...p, crop: 'kale' })))).toBeNull();
      expect(readyPlanOf(b, full.map((p, i) => (i ? p : { ...p, variety: 'Sungold' })))).toBeNull();
    }
  });
});

describe('putting one in a bed', () => {
  test('it is saved whole, swapped for another while untouched, emptied again, and other beds are left alone', () => {
    let s = open();
    const other = s.addBed(2, 2);
    s.plant(other.id, [0], 'kale');
    const b = s.addBed(4, 4);
    s.setReadyPlan(b.id, 'mixed');
    s = open();
    const here = () => s.getData().plantings.filter(p => p.bedId === b.id);
    expect(readyPlanOf(b, s.getData().plantings)?.id).toBe('mixed');
    s.setReadyPlan(b.id, 'salad');
    s = open();
    expect(readyPlanOf(b, s.getData().plantings)?.id).toBe('salad');
    expect(here()).toHaveLength(16);
    s.setReadyPlan(b.id, null);
    s = open();
    expect(here()).toEqual([]);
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
  test('43bx: a phone that fills up halfway through a swap keeps the old plan whole, on screen and on disk', () => {
    let s = open();
    const b = s.addBed(4, 4);
    s.setReadyPlan(b.id, 'mixed');
    const raw = fake().raw('sowplot.db');
    raw.exec("CREATE TRIGGER late BEFORE INSERT ON item WHEN new.json LIKE '%\"cell\":15%' BEGIN SELECT RAISE(ABORT, 'disk full'); END;");
    raw.close();
    expect(() => s.setReadyPlan(b.id, 'salad')).toThrow(s.SAVE_FAILED);
    expect(readyPlanOf(b, s.getData().plantings)?.id).toBe('mixed');
    s = open();
    expect(readyPlanOf(b, s.getData().plantings)?.id).toBe('mixed');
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
