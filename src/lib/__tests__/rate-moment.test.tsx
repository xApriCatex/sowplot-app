// When Apple's rating prompt comes up (43fx, 41r), on the real screens: back on the Garden page after looking at a finished
// plan with its dates. Never on opening the app, never after something went wrong, never twice for one moment, never once
// the person has gone.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, AppState } from 'react-native';

import * as fakeRouter from '../../../test-support/fake-router';
import Garden from '../../app/(tabs)/index';
import Todo from '../../app/(tabs)/todo';
import RootLayout from '../../app/_layout';
import BedScreen from '../../app/bed/[id]';
import Pro from '../../app/pro';
import { confirm, notify } from '../../components/confirm';
import { blank, type Data, type Planting } from '../model';
import { askOnGarden, dropMoment, goodPlan, MOMENT_MS, startLook, watchLeaving } from '../rate';
import * as store from '../store';

jest.setTimeout(20_000); // the first test draws a whole screen for the first time: over 5 s on a busy PC
const mockAsked = { n: 0, refuses: false };
const mockDb = { full: false, unreadable: 0 };
jest.mock('expo-store-review', () => ({ isAvailableAsync: async () => true, requestReview: async () => { if (mockAsked.refuses) throw new Error('no window'); mockAsked.n++; } }));
jest.mock('../db', () => {
  const write = () => { if (mockDb.full) throw new Error('database or disk is full'); };
  const M = jest.requireActual('../model');
  return { loadAll: () => M.blank(), loadProblem: () => mockDb?.unreadable ?? 0, put: write, del: write, replaceAll: write, batch: (f: () => void) => { write(); f(); } };
});
jest.mock('expo-router', () => jest.requireActual('../../../test-support/fake-router'));
jest.mock('../share', () => ({ sweepShares: () => undefined }));
jest.mock('expo-print', () => ({ printAsync: async () => undefined }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../pro', () => ({ ...jest.requireActual('../pro-common'), isPro: () => false, usePro: () => ({ pro: false, product: 'ready' }), loadPrice: async () => undefined, startPro: async () => undefined }));

const { Page } = fakeRouter;
const TODAY = '2026-12-24';
const squares = (n: number, crop = 'kale', bedId = 'b1'): Planting[] => Array.from({ length: n }, (_, cell) => ({ id: `${bedId}-${cell}`, bedId, cell, crop, variety: '', updatedAt: 1 }));
const ticks = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${2000 + i}:kale:indoor`, '2026-05-01']));
/** A garden with one 4 × 4 bed, `n` squares of it planted with kale, and the frost dates of US zone 6. */
const garden = (n: number, over: Partial<Omit<Data, 'settings'>> & { settings?: Partial<Data['settings']> } = {}): Data => ({
  ...blank(), beds: [{ id: 'b1', name: 'Bed 1', cols: 4, rows: 4, createdAt: 1, updatedAt: 1 }], plantings: squares(n), ...over,
  settings: { ...blank().settings, onboarded: true, lastFrost: '04-15', firstFrost: '10-20', ...over.settings },
});

type Where = 'garden' | 'todo' | 'bed' | 'pro' | 'crops';
const inBed = { id: 'b1' };
function App({ at }: { at: Where }) {
  return (
    <>
      <Page on={at === 'garden'}><Garden /></Page>
      <Page on={at === 'todo'}><Todo /></Page>
      {at === 'bed' ? <Page on params={inBed}><BedScreen /></Page> : null}
      {at === 'pro' ? <Page on><Pro /></Page> : null}
    </>
  );
}

let foreground = 'active';
Object.defineProperty(AppState, 'currentState', { get: () => foreground, configurable: true });
let toApp: ((s: string) => void)[] = [];
let view: Awaited<ReturnType<typeof render>>;
let stop = () => {};

const later = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const go = async (at: Where) => { await view.rerender(<App at={at} />); };
const app = (s: 'active' | 'background' | 'inactive') => act(async () => { foreground = s; [...toApp].forEach(f => f(s)); });
const used = () => store.getData().settings.rateAsked;
/** The app as just opened, on the Garden page, holding this garden. */
async function open(d: Data) {
  store.replaceGarden(d);
  if (d.settings.rateAsked === undefined) store.setSetting('rateAsked', undefined); // as 1.1.1 left it: no note yet
  dropMoment();
  view = await render(<App at="garden" />);
}
/** Looks at a page for `ms`, then goes back to the Garden page and stays there. */
async function look(at: Where, ms = 6000, stay = 3000) {
  await go(at);
  await later(ms);
  await go('garden');
  await later(stay);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 10, 0), doNotFake: ['nextTick', 'setImmediate'] });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  toApp = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (s: string) => void) => { toApp.push(f); return { remove: () => { toApp = toApp.filter(x => x !== f); } }; }) as never);
  mockAsked.n = 0; mockAsked.refuses = false; mockDb.full = false; mockDb.unreadable = 0; foreground = 'active';
  stop = watchLeaving(); // the root layout does this at launch
});
afterEach(() => { stop(); jest.useRealTimers(); });

describe('the moment', () => {
  test.each<[string, Where]>([['the bed itself', 'bed'], ['the To do list', 'todo']])('back on the Garden page from a planned bed with dates (%s): asked once, and never again', async (_, at) => {
    await open(garden(8));
    await look(at, 6000, 1000);
    expect(mockAsked.n).toBe(0); // the page settles first
    await later(1000);
    expect(mockAsked.n).toBe(1);
    expect(used()).toBe(1);
    await look('bed');
    await look('todo');
    await later(600_000);
    expect(mockAsked.n).toBe(1);
  });
  test('less than half a bed, no dates yet, or a glance of three seconds is not a finished plan looked at', async () => {
    await open(garden(7));
    await look('bed');
    expect(mockAsked.n).toBe(0);
    await act(async () => { store.replaceGarden(garden(8, { settings: { lastFrost: null, firstFrost: null } })); });
    await look('bed');
    expect(mockAsked.n).toBe(0);
    await act(async () => { store.replaceGarden(garden(8)); });
    await look('bed', 3000);
    expect(mockAsked.n).toBe(0);
    await look('bed', 4500);
    expect(mockAsked.n).toBe(1);
  });
  test('a ready plan nobody has touched counts once its dates were looked through, or a square was changed', async () => {
    const fill = async () => { await open(garden(0)); await act(async () => { store.setReadyPlan('b1', 'mixed'); }); };
    await fill();
    await look('bed');
    expect(mockAsked.n).toBe(0);
    await look('todo');
    expect(mockAsked.n).toBe(1);
    await view.unmount();
    mockAsked.n = 0;
    store.replaceGarden(blank());
    store.setSetting('rateAsked', 0);
    await fill();
    await act(async () => { store.setSetting('rateAsked', 0); store.plant('b1', [5], 'kale'); });
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test('the same squares as a ready plan, but planted by hand, are the gardener\'s own plan: the bed itself is enough', async () => {
    await open(garden(0));
    await act(async () => { store.setReadyPlan('b1', 'mixed'); });
    const crops = [...store.getData().plantings].sort((a, b) => a.cell - b.cell).map(p => p.crop);
    await act(async () => { store.setReadyPlan('b1', null); crops.forEach((c, cell) => store.plant('b1', [cell], c)); });
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test('where there is no frost, the planned bed itself is enough', async () => {
    await open(garden(8, { settings: { lastFrost: null, firstFrost: null, noFrost: true } }));
    await look('todo'); // that page only says there are no dates
    expect(mockAsked.n).toBe(0);
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test('opening the app never asks, however much is planned, and nor does coming back to it', async () => {
    await open(garden(16));
    await later(60_000);
    await app('background');
    await app('active');
    await later(60_000);
    expect(mockAsked.n).toBe(0);
    expect(used()).toBe(0);
  });
});

describe('someone updating from 1.1.1', () => {
  test.each([0, 2, 3, 19, 20, 40])('with %i jobs ticked: not asked on opening', async n => {
    await open(garden(16, { done: ticks(n) }));
    await later(60_000);
    expect(mockAsked.n).toBe(0);
    expect(used()).toBe(n >= 20 ? 2 : n >= 3 ? 1 : 0);
  });
  test('asked by 1.1.1 at the third tick: not again until twenty, also when ticks are taken back first', async () => {
    await open(garden(16, { done: ticks(3) }));
    await act(async () => { store.tick(Object.keys(ticks(3)), false, TODAY); });
    await look('bed');
    expect(mockAsked.n).toBe(0);
    await act(async () => { store.tick(Object.keys(ticks(20)), true, TODAY); });
    await look('bed');
    expect(mockAsked.n).toBe(1);
    expect(used()).toBe(2);
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test('ticking three jobs on this version first uses nothing up', async () => {
    await open(garden(16));
    await act(async () => { store.tick(Object.keys(ticks(5)), true, TODAY); });
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test.each([[0, 0], [3, 1], [20, 2]])('the first tick writes down what was used up before it (%i ticked: %i), also before the Garden page was ever seen', async (n, asks) => {
    store.replaceGarden(garden(16, { done: ticks(n) }));
    store.setSetting('rateAsked', undefined);
    const more = Object.keys(ticks(30)).slice(20);
    mockDb.full = true;
    expect(() => store.tick(more, true, TODAY)).toThrow(store.SAVE_FAILED);
    expect(used()).toBeUndefined();
    mockDb.full = false;
    store.tick(more, true, TODAY);
    expect(used()).toBe(asks);
  });
});

describe('(a) gone before the prompt came: dropped, never kept for later', () => {
  test.each<[string, () => Promise<unknown>, () => Promise<unknown>]>([
    ['to another page', () => go('crops'), () => go('garden')],
    ['out of the app', () => app('background'), () => app('active')],
    ['the phone was put to sleep', () => app('inactive'), () => app('active')],
  ])('%s', async (_, away, back) => {
    await open(garden(8));
    await look('bed', 6000, 500);
    await away();
    await later(5000);
    await back();
    await later(60_000);
    expect(mockAsked.n).toBe(0);
    expect(used()).toBe(0); // and nothing is remembered as asked
    await look('bed'); // the next look at the plan earns a new one
    expect(mockAsked.n).toBe(1);
  });
  test('the app left on the bed or the list, and hours later back to the Garden page: nothing pops up', async () => {
    for (const at of ['bed', 'todo'] as const) {
      await open(garden(8));
      await go(at);
      await later(6000);
      await app('background');
      jest.setSystemTime(Date.now() + 5 * 3600_000);
      await app('active');
      await later(500);
      await go('garden');
      await later(60_000);
      expect(mockAsked.n).toBe(0);
      await view.unmount();
    }
  });
  test('the app left for a moment on another page, after the plan was looked at: nothing pops up on the Garden page', async () => {
    await open(garden(8));
    await go('bed');
    await later(6000);
    await go('crops');
    await app('background');
    await later(10_000); // well inside the two minutes
    await app('active');
    await look('crops', 500);
    expect(mockAsked.n).toBe(0);
  });
  test('time away from the app is not time spent looking: back on the page, it counts from nothing', async () => {
    await open(garden(8));
    await go('bed');
    await later(3000);
    await app('inactive');
    await later(10_000);
    await app('active');
    await later(3000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await go('bed');
    await app('inactive');
    await app('active');
    await later(4500);
    await go('garden');
    await later(3000);
    expect(mockAsked.n).toBe(1);
  });
  test('the root of the app watches for that from launch', async () => {
    stop();
    expect(toApp).toHaveLength(0);
    const root = await render(<RootLayout />);
    await open(garden(8));
    await go('bed');
    await later(6000);
    await go('crops');
    await app('inactive');
    await app('active');
    await look('crops', 500);
    expect(mockAsked.n).toBe(0);
    await root.unmount();
  });
  test('two minutes spent elsewhere in the app, or the clock moved, ends the moment', async () => {
    await open(garden(8));
    await go('bed');
    await later(6000);
    await go('crops');
    await later(MOMENT_MS + 1000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await go('bed');
    await later(6000);
    await go('crops');
    jest.setSystemTime(Date.now() - 3600_000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
  });
});

describe('(b) "already asked" is remembered only when it is true', () => {
  test('a full phone: nothing is asked and nothing remembered; with room again the next look asks', async () => {
    await open(garden(8, { settings: { rateAsked: 0 } }));
    mockDb.full = true;
    await look('bed');
    expect(mockAsked.n).toBe(0);
    expect(used()).toBe(0);
    mockDb.full = false;
    await look('bed');
    expect(mockAsked.n).toBe(1);
    expect(Alert.alert).not.toHaveBeenCalled(); // the app's own note: nobody is told about it
  });
  test('iOS refusing to put the prompt up does not count as asked', async () => {
    await open(garden(8));
    mockAsked.refuses = true;
    await look('bed');
    expect(used()).toBe(0);
    mockAsked.refuses = false;
    await look('bed');
    expect(mockAsked.n).toBe(1);
    expect(used()).toBe(1);
  });
});

test('one moment is good for one ask, even when iOS refused it and the page is shown again at once', async () => {
  let n = 0;
  const show = async () => { askOnGarden(() => garden(8, { settings: { rateAsked: n } }), x => { n = x; return true; }, () => true); await later(3000); };
  const lookAtIt = async () => { const l = startLook(() => true); await later(6000); l.leave(); };
  await lookAtIt();
  mockAsked.refuses = true;
  await show();
  expect(n).toBe(0);
  mockAsked.refuses = false;
  await show();
  expect(mockAsked.n).toBe(0);
  await lookAtIt(); // the plan looked at again
  await show();
  expect([mockAsked.n, n]).toEqual([1, 1]);
});

describe('(c) not while something needs attention, and not after something failed', () => {
  test('not while something is wrong with the saved garden', async () => {
    let well = true;
    const l = startLook(() => true);
    await later(6000);
    l.leave();
    askOnGarden(() => garden(8), () => true, () => well);
    await later(500);
    well = false; // found out during the wait
    await later(5000);
    expect(mockAsked.n).toBe(0);
  });
  test('nor while saved rows cannot be read, also once the warning about them was tapped away', async () => {
    mockDb.unreadable = 2;
    await open(garden(8));
    await look('bed');
    expect(mockAsked.n).toBe(0);
    await act(async () => { store.dismissProblem(); });
    await look('bed');
    await look('todo');
    expect(mockAsked.n).toBe(0);
  });
  test('a plan with a missing date, a crop too late to ripen or a job already late does not count', () => {
    const d = garden(8);
    expect(goodPlan(d, TODAY)).toBe(true);
    expect(goodPlan(d, TODAY, 'b1')).toBe(true);
    const garlic = { ...garden(9), plantings: [...squares(8), { ...squares(9)[8], crop: 'garlic' }] };
    expect(goodPlan(garlic, TODAY, 'b1')).toBe(true);
    const noAutumn = { ...garlic, settings: { ...garlic.settings, firstFrost: null } };
    expect(goodPlan(noAutumn, TODAY)).toBe(false);
    expect(goodPlan(noAutumn, TODAY, 'b1')).toBe(false);
    const tooLate = garden(8, { plantings: squares(8, 'sweet-potato'), settings: { lastFrost: '05-15', firstFrost: '08-20' } });
    expect(goodPlan(tooLate, TODAY)).toBe(false);
    expect(goodPlan(tooLate, TODAY, 'b1')).toBe(false);
    for (const at of [undefined, 'b1']) { // the sowing weeks ago is still open: in red on the list, and said on the bed
      expect(goodPlan(d, '2027-04-01', at)).toBe(false);
      expect(goodPlan({ ...d, done: { '2027:kale:indoor': '2027-03-04' } }, '2027-04-01', at)).toBe(false);
      expect(goodPlan({ ...d, done: { '2027:kale:indoor': '2027-03-04', '2027:kale:transplant': '2027-03-25' } }, '2027-04-01', at)).toBe(true);
    }
    const two = { ...d, beds: [...d.beds, { ...d.beds[0], id: 'b2' }], plantings: [...squares(8), ...squares(8, 'garlic', 'b2')] };
    expect([goodPlan(two, '2027-04-01', 'b1'), goodPlan(two, '2027-04-01', 'b2'), goodPlan(two, '2027-04-01')]).toEqual([false, true, false]); // a bed answers for its own jobs
    expect(goodPlan(d, TODAY, 'gone')).toBe(false);
  });
  test.each<[string, () => unknown]>([
    ['a message: something failed or was refused', () => notify("Couldn't save", 'There may be no room left.')],
    ['a question', () => { void confirm('Delete Bed 1?', '', 'Delete'); }],
  ])('%s, before or during the wait, ends the moment', async (_, trouble) => {
    await open(garden(8));
    await go('bed');
    await later(6000);
    await go('crops');
    await act(async () => { trouble(); });
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await look('bed', 6000, 500);
    await act(async () => { trouble(); });
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test('a tick that could not be saved ends the look at the list: leaving it earns nothing, the next look does', async () => {
    await open(garden(8));
    await go('todo');
    await later(6000);
    mockDb.full = true;
    await fireEvent.press(screen.getByTestId('job-2027:kale:indoor'));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    mockDb.full = false;
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await go('todo'); // however long the list is read after a failure on it, that visit earns nothing
    mockDb.full = true;
    await fireEvent.press(screen.getByTestId('job-2027:kale:indoor'));
    mockDb.full = false;
    await fireEvent.press(screen.getByTestId('job-2027:kale:indoor'));
    await later(60_000);
    await app('background');
    await app('active'); // nor does leaving the app and coming back to it make it a new visit
    await later(60_000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await look('todo', 3500); // a new look starts from nothing
    expect(mockAsked.n).toBe(0);
    await look('todo', 4500);
    expect(mockAsked.n).toBe(1);
  });
  test('a question asked on the bed itself ends the look too, whatever the answer was', async () => {
    await open(garden(8));
    await go('bed');
    await later(6000);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete this bed' }));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    await later(6000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test('leaving the Garden page does not end the look the next page has already begun', async () => {
    const leave = askOnGarden(() => garden(8), () => true, () => true);
    const l = startLook(() => true); // on the phone the new page can come up before the old one is told it was left
    leave();
    await later(6000);
    l.leave();
    askOnGarden(() => garden(8), () => true, () => true);
    await later(3000);
    expect(mockAsked.n).toBe(1);
  });
  test('only time spent on a finished plan counts: from when it became one, and from nothing again after it was not', async () => {
    const spring = async () => { jest.setSystemTime(new Date(2027, 3, 1, 10, 0)); await open(garden(8)); };
    await spring(); // two jobs of March are still open
    await go('todo');
    await later(20_000);
    await fireEvent.press(screen.getByRole('button', { name: 'Tick all late jobs done' }));
    await later(1000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0); // twenty seconds on a list with late jobs, one on a finished plan
    await go('todo');
    await later(3000);
    const untick = (on: boolean) => act(async () => { store.tick(['2027:kale:transplant'], on, '2027-04-01'); });
    await untick(false);
    await later(3000);
    await untick(true);
    await later(3000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0); // three seconds twice are not four at a stretch
    await go('todo');
    await untick(false);
    await later(3000);
    await untick(true);
    await later(4500);
    await go('garden');
    await later(3000);
    expect(mockAsked.n).toBe(1);
  });
  test('a bed with a job from an earlier week still open does not count, on its own page either', async () => {
    jest.setSystemTime(new Date(2027, 3, 1, 10, 0));
    await open(garden(8));
    await look('bed', 20_000);
    expect(mockAsked.n).toBe(0);
    await act(async () => { store.tick(['2027:kale:indoor', '2027:kale:transplant'], true, '2027-04-01'); });
    await look('bed');
    expect(mockAsked.n).toBe(1);
  });
  test('nobody is asked on the way out of the price page', async () => {
    await open(garden(8));
    await go('bed');
    await later(6000);
    await go('pro');
    await later(1000);
    await go('garden');
    await later(10_000);
    expect(mockAsked.n).toBe(0);
  });
  test('41r: read again right before asking, not only when the wait began', async () => {
    await open(garden(8));
    await look('bed', 6000, 500);
    await act(async () => { store.setSetting('rateAsked', 2); }); // a backup restored meanwhile, say
    await later(10_000);
    expect(mockAsked.n).toBe(0);
    await act(async () => { store.setSetting('rateAsked', 0); });
    await look('bed', 6000, 500);
    foreground = 'inactive'; // a call came in, and no word of it reached the app yet
    await later(10_000);
    expect(mockAsked.n).toBe(0);
  });
});
