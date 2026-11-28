// The planner's own sums: crop data, spacing, resizing, the season's dates and the week-by-week to-do list.
import { readBackup, makeBackup } from '../backup';
import { CROPS, fold, plantsIn, searchCrops, spacing } from '../crops';
import { addDays, frostsOf, seasonOf, weekStart } from '../dates';
import { cropDates, grown, jobKey, perSquareShort, plan, resized, seasonName, weeks, whenWeek } from '../garden';
import { blank, checkData, type Bed, type Data, isOwnCrop, type Planting } from '../model';
import { planHtml } from '../print';
import { PRESETS } from '../frost';

const bed = (id: string, cols = 4, rows = 4, name = 'Bed'): Bed => ({ id, name, cols, rows, createdAt: 1, updatedAt: 1 });
const pl = (bedId: string, cell: number, crop: string, variety = ''): Planting => ({ id: `${bedId}-${cell}`, bedId, cell, crop, variety, updatedAt: 1 });
const garden = (over: Partial<Data> = {}): Data => ({ ...blank(), ...over, settings: { ...blank().settings, onboarded: true, ...over.settings } });

describe('the crop list', () => {
  test('ids are unique and safe for job keys; letters are 1 to 3; colours exist', () => {
    const ids = new Set<string>();
    for (const c of CROPS) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(c.id).toMatch(/^[a-z0-9-]+$/);
      expect(c.short.length).toBeGreaterThanOrEqual(1);
      expect(c.short.length).toBeLessThanOrEqual(3);
      expect(c.tint).toBeGreaterThanOrEqual(0);
      expect(c.tint).toBeLessThanOrEqual(6);
      expect(c.timings.length).toBeGreaterThan(0);
      // Built-in crops pass the same check as a gardener's own (bar the own flag).
      expect(isOwnCrop({ ...c, id: `own-${c.id}`, own: true })).toBe(true);
    }
    expect(CROPS.length).toBeGreaterThanOrEqual(40);
  });
  test('two crops never share the letters on a square, so a printed plan reads unambiguously', () => {
    const seen = new Map<string, string>();
    for (const c of CROPS) {
      expect(seen.get(c.short.toLowerCase()) ?? c.id).toBe(c.id);
      seen.set(c.short.toLowerCase(), c.id);
    }
  });
  test('a start-indoors crop is planted out after it is started', () => {
    for (const c of CROPS) {
      const i = c.timings.findIndex(t => t.step === 'indoor');
      if (i < 0) continue;
      const out = c.timings[i + 1];
      expect(out?.step).toBe('transplant');
      expect(out.from === c.timings[i].from ? out.weeks > c.timings[i].weeks : true).toBe(true);
    }
  });
  test('frost-tender crops never go outside before the last frost', () => {
    for (const c of CROPS.filter(x => x.hardiness === 'tender')) {
      for (const t of c.timings.filter(x => x.step !== 'indoor' && x.from === 'last')) expect(t.weeks).toBeGreaterThanOrEqual(0);
    }
  });
  test('search ignores case, accents and word order, and matches the start of words', () => {
    expect(fold('Pak Choï!')).toBe('pak choi');
    expect(searchCrops(CROPS, 'TOM').some(c => c.id === 'tomato')).toBe(true);
    expect(searchCrops(CROPS, 'choi pak').map(c => c.id)).toContain('bok-choy');
    expect(searchCrops(CROPS, 'mato')).toEqual([]);
    expect(searchCrops(CROPS, '  ').length).toBe(CROPS.length);
  });
  test('spacing words and plant counts', () => {
    expect(spacing(16)).toBe('16 per square');
    expect(spacing(0.5)).toBe('1 plant per 2 squares');
    expect(spacing(1 / 9)).toBe('1 plant per 9 squares');
    expect(plantsIn(9, 3)).toBe(27);
    expect(plantsIn(0.5, 1)).toBe(1); // half a squash is still one plant
    expect(plantsIn(0.5, 4)).toBe(2);
    expect(plantsIn(1 / 9, 9)).toBe(1);
    expect(plantsIn(4, 0)).toBe(0);
    expect(perSquareShort(0.5)).toBe('½');
    expect(perSquareShort(0.25)).toBe('¼');
    expect(perSquareShort(1 / 9)).toBe('1/9');
  });
});

describe('frost presets', () => {
  test('every preset is two real dates, last before first', () => {
    for (const p of PRESETS) {
      expect(p.last).toMatch(/^\d{2}-\d{2}$/);
      expect(p.first).toMatch(/^\d{2}-\d{2}$/);
      expect(p.last < p.first).toBe(true);
    }
  });
});

describe('resizing a bed', () => {
  test('squares keep their row and column; those outside are lost', () => {
    const b = bed('b', 4, 2);
    const ps = [pl('b', 0, 'tomato'), pl('b', 3, 'basil'), pl('b', 5, 'carrot'), pl('b', 7, 'kale'), pl('x', 0, 'pea')];
    const r = resized(b, 2, 2, ps);
    expect(r.lost.map(p => p.cell).sort()).toEqual([3, 7]);
    // row 1 col 1 (cell 5 at 4 wide) is cell 3 at 2 wide
    expect(r.kept.map(p => [p.crop, p.cell])).toEqual([['tomato', 0], ['carrot', 3]]);
    const wider = resized(b, 6, 2, ps);
    expect(wider.lost).toEqual([]);
    expect(wider.kept.find(p => p.crop === 'kale')!.cell).toBe(9);
  });
});

describe('the season and its dates', () => {
  const s = { lastFrost: '04-15', firstFrost: '10-20', noFrost: false };
  test('planning in winter is for the coming spring', () => {
    expect(seasonOf('2026-11-28', s.lastFrost, s.firstFrost)).toBe(2027);
    expect(seasonOf('2027-01-10', s.lastFrost, s.firstFrost)).toBe(2027);
    expect(seasonOf('2027-07-01', s.lastFrost, s.firstFrost)).toBe(2027);
  });
  test('southern hemisphere: the first frost falls in the next calendar year', () => {
    const f = frostsOf(2026, '10-01', '04-20');
    expect(f).toEqual({ last: '2026-10-01', first: '2027-04-20' });
    expect(seasonName(2026, { lastFrost: '10-01', firstFrost: '04-20' })).toBe('2026–27');
    expect(seasonName(2027, s)).toBe('2027');
    expect(seasonOf('2027-03-01', '10-01', '04-20')).toBe(2026);
  });
  test('tomatoes: start indoors before the last frost, plant out after, pick later', () => {
    const tomato = CROPS.find(c => c.id === 'tomato')!;
    const d = cropDates(tomato, 2027, s);
    const indoor = d.find(x => x.step === 'indoor')!.date!;
    const out = d.find(x => x.step === 'transplant')!.date!;
    expect(indoor < '2027-04-15').toBe(true);
    expect(out >= '2027-04-15').toBe(true);
    const pick = d.find(x => x.step === 'harvest');
    if (tomato.harvestDays !== null) expect(pick!.date).toBe(addDays(out, tomato.harvestDays));
  });
  test('a step counted from an unset frost date has no date; no frost means no dates', () => {
    const fall = CROPS.find(c => c.timings.some(t => t.from === 'first'));
    if (fall) expect(cropDates(fall, 2027, { ...s, firstFrost: null }).some(x => x.date === null)).toBe(true);
    expect(cropDates(CROPS[0], 2027, { ...s, noFrost: true })).toEqual([]);
  });
});

describe('the plan and the to-do list', () => {
  const settings = { lastFrost: '04-15', firstFrost: '10-20', noFrost: false, units: 'ft' as const, onboarded: true };
  test('each state: no frost, no dates, empty, jobs', () => {
    expect(plan(garden({ settings: { ...settings, noFrost: true } }), '2027-01-10').kind).toBe('noFrost');
    expect(plan(garden(), '2027-01-10').kind).toBe('noDate');
    expect(plan(garden({ settings, beds: [bed('b')] }), '2027-01-10').kind).toBe('empty');
    const p = plan(garden({ settings, beds: [bed('b')], plantings: [pl('b', 0, 'tomato'), pl('b', 1, 'tomato'), pl('b', 2, 'carrot')] }), '2027-01-10');
    expect(p.kind).toBe('jobs');
    if (p.kind !== 'jobs') return;
    const dates = p.jobs.map(j => j.date);
    expect([...dates].sort()).toEqual(dates);
    const tomatoJob = p.jobs.find(j => j.crop.id === 'tomato')!;
    expect(tomatoJob.plants).toBe(2);
    expect(tomatoJob.key).toBe(jobKey(2027, 'tomato', tomatoJob.step));
  });
  test('plantings in a deleted bed, or of a deleted crop, are left out', () => {
    const g = grown({ beds: [bed('b')], plantings: [pl('b', 0, 'lettuce'), pl('gone', 0, 'kale'), pl('b', 1, 'own-gone')], own: [] });
    expect(g.map(x => x.crop.id)).toEqual(['lettuce']);
    expect(g[0].plants).toBe(4);
  });
  test('late jobs come first, ticked earlier ones are only counted, later weeks follow in order', () => {
    const today = '2027-04-14';
    const p = plan(garden({ settings, beds: [bed('b')], plantings: [pl('b', 0, 'tomato'), pl('b', 1, 'pea'), pl('b', 2, 'bean-bush')] }), today);
    if (p.kind !== 'jobs') throw new Error('expected jobs');
    const past = p.jobs.filter(j => weekStart(j.date) < weekStart(today));
    expect(past.length).toBeGreaterThan(1);
    const done = { [past[0].key]: '2027-03-01' };
    const w = weeks(p.jobs, done, today);
    expect(w.doneEarlier).toBe(1);
    expect(w.late.length).toBe(past.length - 1);
    expect(w.late.some(j => j.key === past[0].key)).toBe(false);
    const starts = w.weeks.map(x => x.start);
    expect([...starts].sort()).toEqual(starts);
    expect(starts.every(x => x >= weekStart(today))).toBe(true);
  });
  test('week names', () => {
    expect(whenWeek(weekStart('2027-04-14'), '2027-04-14')).toBe('This week');
    expect(whenWeek(addDays(weekStart('2027-04-14'), 7), '2027-04-14')).toBe('Next week');
    expect(whenWeek(addDays(weekStart('2027-04-14'), 21), '2027-04-14')).toBe('In 3 weeks');
  });
});

describe('stored data is checked', () => {
  test('damage is dropped and counted: bad beds, squares outside their bed, duplicate squares, bad ticks', () => {
    const r = checkData({
      beds: [bed('b', 2, 2), { id: 'x', cols: 99 }],
      plantings: [pl('b', 0, 'kale'), pl('b', 4, 'kale'), { ...pl('b', 0, 'pea'), id: 'dup' }, pl('nope', 0, 'kale')],
      done: { '2027:kale:plant': '2027-04-01', 'junk': 'x' },
      own: [{ id: 'own-x', name: '' }],
      settings: { lastFrost: '13-40', units: 'cm' },
    });
    expect(r.data.beds.map(b => b.id)).toEqual(['b']);
    expect(r.data.plantings.map(p => p.id)).toEqual(['b-0']);
    expect(Object.keys(r.data.done)).toEqual(['2027:kale:plant']);
    expect(r.data.settings.lastFrost).toBeNull();
    expect(r.data.settings.units).toBe('cm');
    expect(r.bad).toBe(1 + 3 + 1 + 1 + 1);
  });
});

describe('backup', () => {
  test('a backup comes back whole, as set up', () => {
    const g = garden({ settings: { lastFrost: '04-15', firstFrost: null, noFrost: false, units: 'ft', onboarded: false }, beds: [bed('b')], plantings: [pl('b', 3, 'tomato', 'Sungold')] });
    const r = readBackup(makeBackup(g));
    expect(r.beds).toBe(1);
    expect(r.squares).toBe(1);
    expect(r.next.plantings[0].variety).toBe('Sungold');
    expect(r.next.settings.onboarded).toBe(true);
  });
  test('another file, a newer version or a damaged one is refused, never half restored', () => {
    expect(() => readBackup('not json')).toThrow(/isn't a Sowplot garden backup/);
    expect(() => readBackup(JSON.stringify({ kind: 'other' }))).toThrow(/isn't a Sowplot/);
    const g = JSON.parse(makeBackup(garden({ beds: [bed('b')] })));
    expect(() => readBackup(JSON.stringify({ ...g, version: 2 }))).toThrow(/newer Sowplot/);
    expect(() => readBackup(JSON.stringify({ ...g, plantings: [pl('b', 99, 'kale')] }))).toThrow(/damaged/);
  });
});

describe('printed plan', () => {
  test('names typed by the gardener are escaped, and each bed is drawn with its squares', () => {
    const g = garden({ settings: { lastFrost: '04-15', firstFrost: '10-20', noFrost: false, units: 'ft', onboarded: true },
      beds: [bed('b', 2, 1, '<script>x</script>')], plantings: [pl('b', 0, 'tomato', 'A & "B"')] });
    const html = planHtml(g, '2027-01-10');
    expect(html).not.toContain('<script>x');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; &quot;B&quot;');
    expect((html.match(/<td>/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(html).toContain('Season 2027');
  });
});
