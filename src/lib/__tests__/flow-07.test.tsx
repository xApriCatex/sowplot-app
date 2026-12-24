/// <reference types="node" />
/* eslint-disable @typescript-eslint/no-require-imports -- js-yaml comes with the test tools and has no types here */
// The robot's first visit (e2e/flows/07-first-visit.yaml), step by step on the app's own screens, store and SQLite, in every
// month of the year: the robot itself only ever sees today's date. The steps are read from the flow file, and afterwards
// run.sh's own database checks for that flow run on the database this left behind, so what the robot expects is what the app
// does. Screens change here as Expo Router changes them; what the phone adds (scrolling, Apple's window) is only imitated.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useEffect, useState } from 'react';
import { AppState, Pressable, Text } from 'react-native';

import * as fakeRouter from '../../../test-support/fake-router';
import Garden from '../../app/(tabs)/index';
import Todo from '../../app/(tabs)/todo';
import BedScreen from '../../app/bed/[id]';
import Frost from '../../app/frost';
import Welcome from '../../app/welcome';
import { today } from '../dates';
import { plan, weeks } from '../garden';
import { blank } from '../model';
import { dropMoment, goodPlan, TICKED } from '../rate';
import * as store from '../store';

jest.setTimeout(60_000);
const mockApple = { asked: 0, shows: true, open: 0 };
jest.mock('expo-store-review', () => ({ isAvailableAsync: async () => true, requestReview: async () => { mockApple.asked++; mockApple.open = mockApple.shows ? Date.now() : 0; } }));
jest.mock('expo-sqlite', () => jest.requireActual('../../../test-support/fake-expo-sqlite'));
jest.mock('../paths.native', () => ({ support: () => ({ exists: true, create: () => undefined, uri: 'file:///support/' }), dirUri: () => '/support' }));
jest.mock('expo-router', () => jest.requireActual('../../../test-support/fake-router'));
jest.mock('expo-print', () => ({ printAsync: async () => undefined }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../pro', () => ({ ...jest.requireActual('../pro-common'), isPro: () => false, usePro: () => ({ pro: false }) }));

Object.defineProperty(AppState, 'currentState', { get: () => 'active', configurable: true }); // the app stays in front throughout
const E2E = join(__dirname, '../../../e2e');
const { Page, router } = fakeRouter;
const db = () => require('expo-sqlite').__fake.raw('sowplot.db') as { exec(s: string): void; close(): void; prepare(s: string): { all(): Record<string, unknown>[] } };

// ---- the app: the page on top, and the two tabs the flow uses ----
type Go = string | { pathname: string; params?: Record<string, string> };
type At = { path: string; params?: Record<string, string> };
const SCREENS: Record<string, () => React.JSX.Element | null> = { '/welcome': Welcome, '/': Garden, '/todo': Todo, '/bed/[id]': BedScreen, '/frost': Frost };
const at = (to: Go): At => (typeof to === 'string' ? { path: to } : { path: to.pathname, params: to.params });
let move: (f: (s: At[]) => At[]) => void = () => undefined;

function App() {
  const [stack, setStack] = useState<At[]>([{ path: store.getData().settings.onboarded ? '/' : '/welcome' }]);
  useEffect(() => { move = setStack; }, []);
  const top = stack[stack.length - 1];
  const Top = SCREENS[top.path];
  return (
    <>
      <Page key={top.path} on params={top.params}><Top /></Page>
      {top.path === '/' || top.path === '/todo' ? [['Garden', '/'], ['To do', '/todo']].map(([name, path]) => (
        <Pressable key={name} testID={`tab-${name}`} accessibilityLabel={name} onPress={() => setStack([{ path }])}><Text>{name}</Text></Pressable>
      )) : null}
    </>
  );
}

// ---- the robot: only the commands this flow uses; any other one stops the test ----
type Selector = string | { id?: string };
type Step = string | Record<string, unknown>;
type Node = ReturnType<typeof screen.getByTestId>;

/** What VoiceOver, and so the robot, reads at a node: its label if it has one (nothing inside it is met then), or its text. */
const said = (n: Node): string | null => n.props.accessibilityLabel
  ?? (n.type === 'Text' ? [n.children].flat(9).filter(x => typeof x === 'string').join('') : null);
function find(sel: Selector): Node[] {
  // As Maestro does it: the whole of the text or of the id, whatever its capitals.
  const re = new RegExp(`^(?:${typeof sel === 'string' ? sel : sel.id})$`, 'is');
  const out: Node[] = [];
  const walk = (n: Node) => {
    const text = typeof sel === 'string' ? said(n) : n.props.testID;
    if (typeof text === 'string' && re.test(text)) out.push(n);
    if (!n.props.accessibilityLabel) n.children.forEach(k => { if (typeof k !== 'string') walk(k); });
  };
  walk(screen.container);
  return out;
}
/** Apple's window, from when it was asked for, hides the app from the robot, and can be read itself only later: 9 s in one
 *  run, more than 14 in another. */
const FILLS_MS = 25_000;
const prompt = (sel: Selector) => sel === 'Not Now' && mockApple.open > 0 && Date.now() - mockApple.open >= FILLS_MS;
const seen = (sel: Selector) => (mockApple.open ? prompt(sel) : find(sel).length > 0);
const pass = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
async function until(ok: () => boolean, ms: number): Promise<boolean> {
  for (let t = 0; t < ms && !ok(); t += 250) await pass(250);
  return ok();
}
type When = { visible?: Selector; notVisible?: Selector };
const holds = async (w: When) => (w.visible === undefined || await until(() => seen(w.visible!), 7000))
  && (w.notVisible === undefined || await until(() => !seen(w.notVisible!), 7000));

async function run(steps: Step[], shots: string[]): Promise<void> {
  for (const s of steps) {
    const [name, arg] = (typeof s === 'string' ? [s, undefined] : Object.entries(s)[0]) as [string, any];
    const must = (ok: boolean) => { if (!ok) throw new Error(`the flow stops at ${JSON.stringify(s)} on ${today()}`); };
    if (name === 'launchApp') await render(<App />);
    else if (name === 'extendedWaitUntil') {
      const ok = await until(() => (arg.visible === undefined || seen(arg.visible)) && (arg.notVisible === undefined || !seen(arg.notVisible)), arg.timeout);
      must(ok || arg.optional === true);
    } else if (name === 'assertVisible') must(await holds({ visible: arg }));
    else if (name === 'assertNotVisible') must(await holds({ notVisible: arg }));
    else if (name === 'scrollUntilVisible') must(await holds({ visible: arg.element }));
    else if (name === 'waitForAnimationToEnd') await pass(500);
    else if (name === 'evalScript') { // the one script used here: leaving the phone alone for a while
      await pass(Number(/^\$\{var t = Date\.now\(\); while \(Date\.now\(\) - t < (\d+)\) \{\}\}$/.exec(arg)![1]));
    } else if (name === 'repeat') {
      for (let i = 0; i < arg.times && !seen(arg.while.notVisible); i++) await run(arg.commands, shots);
    }
    else if (name === 'takeScreenshot') shots.push(arg);
    else if (name === 'runFlow') { if (await holds(arg.when)) await run(arg.commands, shots); } else if (name === 'tapOn') {
      must(await holds({ visible: arg }));
      if (prompt(arg)) mockApple.open = 0;
      else await fireEvent.press(find(arg)[0]);
      await pass(1000);
    } else throw new Error(`this test does not know the robot's command ${name}`);
  }
}

/** run.sh's checks of the app's database after a flow: what each is called, what it needs and what the database says. */
function databaseChecks(flow: '03' | '07' = '07'): [string, string, string][] {
  const sh = readFileSync(join(E2E, 'run.sh'), 'utf8').replace(/\r\n/g, '\n');
  const part = new RegExp(`\\n {4}${flow}-\\*\\)\\n([\\s\\S]*?);;`).exec(sh)![1];
  const word = String.raw`("(?:[^"\\]|\\.)*"|'[^']*')`;
  const plain = (w: string) => (w[0] === "'" ? w.slice(1, -1) : w.slice(1, -1).replace(/\\([$"\\])/g, '$1'));
  const d = db();
  try {
    return [...part.matchAll(new RegExp(`check_rows ${word} ${word} ${word}`, 'g'))].map(m => {
      const [what, need, sql] = m.slice(1, 4).map(plain);
      return [what, need, d.prepare(sql).all().map(r => `${Object.values(r).join('|')};`).join('')];
    });
  } finally { d.close(); }
}

const stepsOf = (file: string) => (require('js-yaml').loadAll(readFileSync(join(E2E, 'flows', file), 'utf8')) as Step[][])[1];
const steps = stepsOf('07-first-visit.yaml');

/** The whole flow on this day, on an app with nothing in it, and run.sh's checks after it. */
async function visit(day: Date) {
  jest.useFakeTimers({ now: day, doNotFake: ['nextTick', 'setImmediate'] });
  store.replaceGarden(blank());
  delete store.getData().settings.rateAsked; // a new phone has no note of any rating
  const d = db();
  d.exec('DELETE FROM item');
  d.close();
  dropMoment();
  router.push.mockImplementation((to: Go) => move(s => [...s, at(to)]));
  router.replace.mockImplementation((to: Go) => move(s => [...s.slice(0, -1), at(to)]));
  router.back.mockImplementation(() => move(s => s.slice(0, -1)));
  router.dismissTo.mockImplementation((to: Go) => move(() => [at(to)]));
  router.navigate.mockImplementation((to: Go) => move(() => [at(to)]));
  const shots: string[] = [];
  await run(steps, shots);
  const checks = databaseChecks();
  expect(checks.length).toBe(3);
  for (const [what, need, got] of checks) expect([what, got]).toEqual([what, need]);
  expect(mockApple.asked).toBe(1);
  expect(shots).toEqual(expect.arrayContaining(['14-every-date', '15-garden-next']));
}

beforeEach(() => { mockApple.asked = 0; mockApple.shows = true; mockApple.open = 0; });
afterEach(() => { jest.useRealTimers(); });

const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2027, m, 15, 10, 0));
test.each(MONTHS.map(d => [d.toLocaleString('en', { month: 'long' }), d] as const))('in %s the robot\'s first visit ends as it expects, with one request for a rating', async (_, day) => {
  await visit(day);
});

// Flow 03 meets the garden flows 01 and 02 leave. From 8 March to 25 October the tomato's sowing week is past, and the
// ticked job folds away: until 2026-12-24 the flow expected it to stay put, and would have stopped every run and build.
test.each([...MONTHS, new Date(2027, 2, 7, 10, 0), new Date(2027, 2, 8, 10, 0), new Date(2027, 9, 25, 10, 0), new Date(2027, 9, 26, 10, 0)]
  .map(d => [d.toDateString(), d] as const))('flow 03 finds the tomato\'s job, ticks it and finds it again on %s', async (_, day) => {
  jest.useFakeTimers({ now: day, doNotFake: ['nextTick', 'setImmediate'] });
  store.replaceGarden({ ...blank(), settings: { ...blank().settings, onboarded: true, lastFrost: '04-20', firstFrost: '10-25' } });
  const b = store.addBed(4, 4);
  store.plant(b.id, [0], 'tomato');
  store.plant(b.id, [1], 'carrot');
  const shots: string[] = [];
  await run(stepsOf('03-todo.yaml'), shots);
  expect(shots).toEqual(['05-todo']);
  const checks = databaseChecks('03');
  expect(checks.length).toBe(1);
  for (const [what, need, got] of checks) expect([what, got]).toEqual([what, need]);
});

test('and where iOS shows no window of its own', async () => {
  mockApple.shows = false;
  await visit(new Date(2027, 5, 15, 10, 0));
});

test('the months do differ: this plan has late jobs in spring and summer, and nothing left to do by August', async () => {
  await visit(MONTHS[0]); // leaves the flow's own garden behind
  const garden = store.getData();
  const say = (d: Date) => {
    const p = plan(garden, today(d));
    if (p.kind !== 'jobs') throw new Error(p.kind);
    const w = weeks(p.jobs, {}, today(d));
    return `${w.late.length ? 'late' : ''}${w.weeks.length ? ' ahead' : ''}`.trim();
  };
  // Between the days walked above: on every day of the year the late ones, ticked, leave a plan that earns the request, and
  // are too few for the second one (rate.ts).
  for (let i = 0; i < 365; i++) {
    const day = today(new Date(2027, 0, 1 + i, 10, 0));
    const p = plan(garden, day);
    const done = p.kind === 'jobs' ? Object.fromEntries(weeks(p.jobs, {}, day).late.map(j => [j.key, day])) : {};
    expect([day, goodPlan({ ...garden, done }, day), Object.keys(done).length < TICKED]).toEqual([day, true, true]);
  }
  expect(MONTHS.map(say)).toEqual(['ahead', 'ahead', 'late ahead', 'late ahead', 'late ahead', 'late ahead', 'late ahead', 'late', 'late', 'late', 'ahead', 'ahead']);
});
