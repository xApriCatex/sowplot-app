// The first five minutes on the real screens, over the app's own store and SQLite: a bed made is a bed on screen, an empty
// bed can be filled in one tap, the frost question comes with something to date and asks where you garden first, and the
// next date is said on the bed and on the Garden page.
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { ScrollView, StyleSheet } from 'react-native';

import * as fakeRouter from '../../../test-support/fake-router';
import Garden from '../../app/(tabs)/index';
import Todo from '../../app/(tabs)/todo';
import BedScreen from '../../app/bed/[id]';
import CropScreen from '../../app/crop/[id]';
import Frost from '../../app/frost';
import Pick from '../../app/pick';
import Welcome from '../../app/welcome';
import { short } from '../dates';
import { PRESETS } from '../frost';
import { blank } from '../model';
import { planHtml } from '../print';
import * as store from '../store';

jest.setTimeout(20_000); // the first test draws a whole screen for the first time: over 5 s on a busy PC
jest.mock('expo-sqlite', () => jest.requireActual('../../../test-support/fake-expo-sqlite'));
jest.mock('../paths.native', () => ({ support: () => ({ exists: true, create: () => undefined, uri: 'file:///support/' }), dirUri: () => '/support' }));
jest.mock('expo-router', () => jest.requireActual('../../../test-support/fake-router'));
jest.mock('expo-print', () => ({ printAsync: async () => undefined }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../pro', () => ({ ...jest.requireActual('../pro-common'), isPro: () => false, usePro: () => ({ pro: false }) }));

const { Page, went, resetRouter } = fakeRouter;
const tap = (name: string | RegExp, role: 'button' | 'radio' = 'button') => fireEvent.press(screen.getByRole(role, { name }));
/** Longer than a double tap. */
const pause = () => act(async () => { await jest.advanceTimersByTimeAsync(600); });
/** A date as the phone running this writes it (rule 41p). */
const on = (iso: string) => short(iso, true);
const DATES = { lastFrost: '04-15', firstFrost: '10-20', noFrost: false };

/** The order in which these words are met, reading down the page. */
const order = (...words: (string | RegExp)[]) => {
  const all = screen.getAllByText(/./).map(n => [n.props.children].flat(9).filter(x => typeof x === 'string' || typeof x === 'number').join(''));
  return words.map(w => all.findIndex(t => (typeof w === 'string' ? t === w : w.test(t))));
};
const rising = (list: number[]) => list.every((n, i) => n >= 0 && (i === 0 || n > list[i - 1]));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 10, 0), doNotFake: ['nextTick', 'setImmediate'] });
  store.replaceGarden(blank());
  resetRouter();
});
afterEach(() => { jest.useRealTimers(); });

describe('making the first bed', () => {
  test('it opens straight away, ready to plant: no frost form in between', async () => {
    await render(<Welcome />);
    await tap('Get started');
    await tap('4 × 8 ft', 'radio');
    await pause();
    await tap('Make a 4 × 8 bed');
    const [bed] = store.getData().beds;
    expect(bed).toMatchObject({ cols: 4, rows: 8 });
    expect(store.getData().settings.onboarded).toBe(true);
    expect(went()).toEqual([['replace', '/'], ['push', { pathname: '/bed/[id]', params: { id: bed.id } }]]);
  });
  test('the second half of a double tap on Get started never makes a bed: both buttons are in the same place', async () => {
    await render(<Welcome />);
    await tap('Get started');
    await tap('Make a 4 × 4 bed');
    expect(store.getData().beds).toEqual([]);
    await pause();
    await tap('Make a 4 × 4 bed');
    expect(store.getData().beds).toHaveLength(1);
  });
  test('skipping goes to the Garden page and nowhere else', async () => {
    await render(<Welcome />);
    await tap('Get started');
    await tap('Skip for now');
    expect(store.getData().beds).toEqual([]);
    expect(went()).toEqual([['replace', '/']]);
  });
  test('the button that goes on is never inside the scrolling part, on both pages', async () => {
    await render(<Welcome />);
    const scroll = () => within(screen.getByTestId('scroll'));
    expect(scroll().queryByRole('button', { name: 'Get started' })).toBeNull();
    await tap('Get started');
    expect(scroll().queryByRole('button', { name: 'Make a 4 × 4 bed' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Make a 4 × 4 bed' })).toBeTruthy();
  });
  test('an empty Garden page asks for a bed, not for frost dates', async () => {
    store.setSetting('onboarded', true);
    await render(<Page on><Garden /></Page>);
    expect(screen.getByRole('button', { name: 'Add a bed' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set frost dates' })).toBeNull();
    await act(async () => { store.addBed(4, 4); });
    expect(screen.getByRole('button', { name: 'Set frost dates' })).toBeTruthy();
  });
});

describe('the first bed', () => {
  const open = async (cols = 4, rows = 4) => {
    const b = store.addBed(cols, rows);
    await render(<Page on params={{ id: b.id }}><BedScreen /></Page>);
    return b;
  };
  test('empty: three ready plans; one tap fills it and says so, with the way to its dates', async () => {
    const b = await open();
    expect(screen.queryByText('This bed is planned')).toBeNull();
    await fireEvent.press(screen.getByTestId('ready-mixed'));
    expect(store.getData().plantings.filter(p => p.bedId === b.id)).toHaveLength(16);
    expect(screen.getByText('This bed is planned')).toBeTruthy();
    expect(screen.getByText(/^16 squares, 110 plants\./)).toBeTruthy();
    expect(screen.getByText(/tallest plants are along the top edge/)).toBeTruthy();
    await tap('Get my dates');
    expect(went()).toEqual([['push', '/frost']]);
  });
  test('choosing a plan brings the filled squares back into view: with large text the plans sit below them', async () => {
    const scrollTo = (ScrollView as unknown as { prototype: { scrollTo: jest.Mock } }).prototype.scrollTo;
    await open();
    scrollTo.mockClear();
    await fireEvent.press(screen.getByTestId('ready-summer'));
    expect(scrollTo.mock.calls).toEqual([[{ y: 0, animated: true }]]);
  });
  test('the plans can be swapped or taken out until a square is changed by hand; then they are gone', async () => {
    const b = await open();
    await fireEvent.press(screen.getByTestId('ready-mixed'));
    await tap('Salad bed', 'radio');
    expect(store.getData().plantings.some(p => p.crop === 'spinach')).toBe(true);
    expect(screen.queryByText(/tallest plants/)).toBeNull(); // nothing tall in it
    await tap('Empty the bed');
    expect(store.getData().plantings).toEqual([]);
    await fireEvent.press(screen.getByTestId('ready-summer'));
    await act(async () => { store.plant(b.id, [5], 'kale'); });
    expect(screen.queryByRole('radio', { name: 'Salad bed' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Empty the bed' })).toBeNull();
    expect(screen.queryByTestId('ready-mixed')).toBeNull();
    expect(screen.getByText('This bed is planned')).toBeTruthy();
  });
  test('the same squares planted by hand: no other plan to tap, no "Empty the bed"', async () => {
    const b = await open();
    await fireEvent.press(screen.getByTestId('ready-mixed'));
    const crops = [...store.getData().plantings].sort((x, y) => x.cell - y.cell).map(p => p.crop);
    await tap('Empty the bed');
    await act(async () => { crops.forEach((c, cell) => store.plant(b.id, [cell], c)); });
    expect(screen.getByText('This bed is planned')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Empty the bed' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Salad bed' })).toBeNull();
  });
  test('a bed of one or two squares offers none', async () => {
    await open(2, 1);
    expect(screen.queryByText('Or start with a ready plan')).toBeNull();
  });
  test('with frost dates: its next three jobs, and every date one tap away on the To do tab under this page', async () => {
    store.setFrost(DATES);
    const b = await open();
    await act(async () => { store.plant(b.id, [0], 'tomato'); store.plant(b.id, [1], 'carrot'); });
    expect(screen.getByText('When to sow and plant')).toBeTruthy();
    expect(screen.getByLabelText(`Start indoors: Tomato. About ${on('2027-02-25')} · in 9 weeks`)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Get my dates' })).toBeNull();
    await tap('See every date');
    expect(went()).toEqual([['dismissTo', '/todo']]); // push or navigate would lay a second set of tabs over this one
  });
  test.each([['last spring frost', { lastFrost: null, firstFrost: '10-20', noFrost: false }, 'tomato', 'Tomato', /autumn frost, which/],
    ['first autumn frost', { lastFrost: '04-15', firstFrost: null, noFrost: false }, 'garlic', 'Garlic', /spring frost, which/]] as const)(
    'the To do list, the crop page and the printed plan name the missing %s too', async (name, frost, crop, Crop, wrong) => {
      store.setFrost(frost);
      const b = store.addBed(4, 4);
      store.plant(b.id, [0], crop);
      const { unmount } = await render(<Page on><Todo /></Page>);
      expect(screen.getByText(`${Crop} is counted from your ${name}, which isn't set.`)).toBeTruthy();
      expect(screen.queryByText(wrong)).toBeNull();
      await unmount();
      await render(<Page on params={{ id: crop }}><CropScreen /></Page>);
      expect(screen.getByText(`Some dates count from the ${name}, which isn't set.`)).toBeTruthy();
      expect(screen.queryByText(wrong)).toBeNull();
      expect(screen.getByRole('button', { name: 'Set frost dates' })).toBeTruthy();
      const html = planHtml(store.getData(), '2026-12-24');
      expect(html).toContain(`<p>${Crop}: counted from the ${name}, which isn't set.</p>`);
      expect(html).not.toMatch(wrong);
    });
  test('a missing frost date is named as the crops need it, with the way to set it, also when nothing could be dated', async () => {
    const b = await open();
    const says = (words: RegExp) => screen.queryAllByText(words).length;
    const buttons = () => ['Set frost dates', 'See every date', 'Get my dates'].filter(name => screen.queryByRole('button', { name }));
    await act(async () => { store.setFrost({ lastFrost: null, firstFrost: '10-20', noFrost: false }); store.plant(b.id, [0], 'tomato'); });
    expect(says(/^Tomato is counted from your last spring frost, which isn't set\.$/)).toBe(1);
    expect(says(/autumn/)).toBe(0);
    expect(buttons()).toEqual(['Set frost dates']); // no job at all has a date
    await act(async () => { store.plant(b.id, [1], 'garlic'); store.plant(b.id, [2], 'basil'); });
    expect(says(/^Basil, Tomato are counted from your last spring frost, which isn't set\.$/)).toBe(1);
    expect(says(/autumn/)).toBe(0); // garlic has its date
    expect(buttons()).toEqual(['Set frost dates', 'See every date']);
    await act(async () => { store.setFrost({ lastFrost: '04-15', firstFrost: null, noFrost: false }); });
    expect(says(/^Garlic is counted from your first autumn frost, which isn't set\.$/)).toBe(1);
    expect(says(/spring/)).toBe(0);
    expect(buttons()).toEqual(['Set frost dates', 'See every date']);
    await tap('Set frost dates');
    expect(went()).toEqual([['push', '/frost']]);
    await act(async () => { store.setFrost(DATES); });
    expect(says(/isn't set/)).toBe(0);
    expect(buttons()).toEqual(['See every date']);
  });
  test('where there is no frost it promises no dates', async () => {
    store.setFrost({ lastFrost: null, firstFrost: null, noFrost: true });
    await open();
    await fireEvent.press(screen.getByTestId('ready-salad'));
    expect(screen.getByText('This bed is planned')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Get my dates' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'See every date' })).toBeNull();
  });
});

describe('the frost question', () => {
  test('where you garden comes first; one tap and Save sets both dates', async () => {
    await render(<Frost />);
    expect(rising(order('Where do you garden?', PRESETS[0].label, 'Or set your own dates', 'Last spring frost', 'First autumn frost'))).toBe(true);
    await tap('US zone 6', 'radio');
    expect(screen.getByText(`This season: last frost ${on('2027-04-15')}, first frost ${on('2027-10-20')}.`)).toBeTruthy();
    expect(within(screen.getByTestId('scroll')).queryByRole('button', { name: 'Save' })).toBeNull(); // always on screen
    await tap('Save');
    expect(store.getData().settings).toMatchObject(DATES);
    expect(went()).toEqual([['back', undefined]]);
  });
  test('with nothing chosen the button says "Not now" and saves nothing; clearing saved dates can still be saved', async () => {
    const view = await render(<Frost />);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await tap('Not now');
    expect(store.getData().settings.lastFrost).toBeNull();
    expect(went()).toEqual([['back', undefined]]);
    await view.unmount();
    store.setFrost(DATES);
    await render(<Frost />);
    await tap('Clear last spring frost');
    await tap('Clear first autumn frost');
    await tap('Save');
    expect(store.getData().settings).toMatchObject({ lastFrost: null, firstFrost: null });
  });
});

describe('back on the Garden page, and planting more', () => {
  test('it names the next job and when, or how many are waiting; nothing before there are dates', async () => {
    store.setSetting('onboarded', true);
    const b = store.addBed(4, 4);
    store.setReadyPlan(b.id, 'mixed');
    await render(<Page on><Garden /></Page>);
    expect(screen.queryByTestId('next-job')).toBeNull();
    await act(async () => { store.setFrost(DATES); });
    expect(screen.getByTestId('next-job').props.accessibilityLabel).toBe(`Next: Start indoors: Tomato. About ${on('2027-02-25')} · in 9 weeks`);
    await act(async () => { store.tick(['2027:tomato:indoor'], true, '2026-12-24'); });
    expect(screen.getByTestId('next-job').props.accessibilityLabel).toBe(`Next: Start indoors: Basil and 1 more. About ${on('2027-03-04')} · in 10 weeks`);
    await fireEvent.press(screen.getByTestId('next-job'));
    expect(went()).toEqual([['navigate', '/todo']]);
  });
  test('the crop list puts crops already in the beds on top, until something is searched for', async () => {
    const b = store.addBed(4, 4);
    const params = { bed: b.id, cells: '1' };
    const view = await render(<Page on params={params}><Pick /></Page>);
    expect(screen.queryByText('Already in your beds')).toBeNull();
    await view.unmount();
    store.plant(b.id, [0], 'tomato');
    await render(<Page on params={params}><Pick /></Page>);
    expect(rising(order('Already in your beds', 'Tomato', 'Every crop', 'Arugula (rocket)'))).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Search crops'), 'tom');
    expect(screen.queryByTestId('used-tomato')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search crops'), '');
    await fireEvent.press(screen.getByTestId('used-tomato'));
    expect(store.getData().plantings.map(p => [p.cell, p.crop])).toEqual([[0, 'tomato'], [1, 'tomato']]);
  });
});

test('the page button sits under the scrolling part, at full width on a phone', async () => {
  await render(<Welcome />);
  const style = StyleSheet.flatten(screen.getByTestId('footer').props.style);
  expect(style).toMatchObject({ width: '100%' });
});
