/* eslint-disable @typescript-eslint/no-require-imports -- reopen the purchase module for each phone */
import { SKU, WAITING } from '../pro-common';

const paid = { productId: SKU, id: 'one', purchaseState: 'purchased' };
type Purchase = typeof paid & { revocationDateIOS?: number };
let update: (p: Purchase) => Promise<void>;
let error: (e: { code: string }) => void;
let active: (s: string) => void;
const mockState = { currentState: 'active', addEventListener: (_: string, f: typeof active) => { active = f; } };
jest.mock('react-native', () => ({ AppState: mockState }));
jest.mock('../paths.native', () => ({ support: () => ({ exists: true }) }));
jest.mock('expo-file-system', () => ({ File: class { exists = false; write() { throw Error(); } } }));
const mockSave = jest.fn();
const mockRead = jest.fn();
jest.mock('../secret', () => ({ readSecret: mockRead, writeSecret: mockSave }));
const mockKit = {
  ErrorCode: { Pending: 'pending', DeferredPayment: 'deferred', UserCancelled: 'cancel' },
  purchaseUpdatedListener: (f: typeof update) => { update = f; },
  purchaseErrorListener: (f: typeof error) => { error = f; },
  initConnection: async () => true, fetchProducts: async () => [],
  finishTransaction: jest.fn(), requestPurchase: jest.fn(), restorePurchases: jest.fn(),
  getAvailablePurchases: jest.fn(),
};
jest.mock('expo-iap', () => mockKit);
let pro: typeof import('../pro.native');
let history: Purchase[];
const flush = async () => { for (let i = 0; i < 35; i++) await Promise.resolve(); };
beforeEach(() => {
  jest.resetModules();
  jest.resetAllMocks();
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockState.currentState = 'active';
  mockRead.mockResolvedValue(null);
  mockSave.mockResolvedValue(true);
  mockKit.finishTransaction.mockResolvedValue(undefined);
  history = [];
  mockKit.getAvailablePurchases.mockImplementation(async o => o.onlyIncludeActiveItemsIOS ? [] : history);
  pro = require('../pro.native');
});
afterEach(() => { jest.useRealTimers(); });

test('43hi: closing the sheet and failed Restore keep the reason and block another purchase', async () => {
  await pro.buy();
  error({ code: 'pending' });
  await pro.refresh();
  await pro.buy();
  expect(mockKit.requestPurchase).toHaveBeenCalledTimes(1);
  mockKit.restorePurchases.mockRejectedValueOnce(Error());
  await pro.restore();
  expect(pro._state()).toMatchObject({ status: 'waiting', error: WAITING, busy: false });
  expect(await pro.restore()).toBe('none');
  expect(pro._state()).toMatchObject({ status: 'free', error: null });
});

test('43hm: pending, cancellation and approval cannot release Restore', async () => {
  await pro.buy();
  error({ code: 'cancel' });
  const restoring = pro.restore();
  error({ code: 'cancel' });
  expect(pro._state().busy).toBe(true);
  error({ code: 'pending' });
  expect(pro._state().busy).toBe(true);
  history = [paid];
  const approval = update(paid);
  expect(pro._state().busy).toBe(true);
  await approval;
  await restoring;
  expect(pro._state().busy).toBe(false);
});

test('43hm: one minute back on screen, then check and ignore late errors during a retry', async () => {
  let reject!: (e: unknown) => void;
  mockKit.requestPurchase.mockReturnValueOnce(new Promise((_, no) => { reject = no; }));
  const first = pro.buy();
  await flush();
  mockState.currentState = 'inactive';
  jest.advanceTimersByTime(70000);
  expect(pro._state().busy).toBe(true);
  mockState.currentState = 'active';
  active('active');
  await flush();
  jest.advanceTimersByTime(60000);
  await flush();
  expect(pro._state().busy).toBe(false);
  expect(mockKit.getAvailablePurchases).toHaveBeenCalledTimes(2);
  await pro.buy();
  reject({ code: 'cancel' });
  await first;
  error({ code: 'cancel' });
  expect(pro._state().busy).toBe(true);
  await update(paid);
  expect(pro.isPro()).toBe(true);
});

test('43hm: a failed save leaves the transaction unfinished and a stale key cannot undo a refund', async () => {
  mockRead.mockResolvedValueOnce(undefined).mockResolvedValue('1 42');
  mockSave.mockResolvedValue(false);
  mockKit.getAvailablePurchases.mockResolvedValueOnce([paid]);
  await pro.startPro();
  await flush();
  expect(mockKit.finishTransaction).not.toHaveBeenCalled();
  await pro.refresh();
  mockKit.getAvailablePurchases.mockRejectedValue(Error());
  await pro.refresh();
  expect(pro.isPro()).toBe(false);
});

test('43hu: grant immediately, wait for a save before finishing, retain across lag, then honour a refund', async () => {
  await pro.startPro();
  const notice = update(paid);
  expect(pro.isPro()).toBe(true);
  expect(mockKit.finishTransaction).not.toHaveBeenCalled();
  await notice;
  expect(mockKit.finishTransaction).toHaveBeenCalled();
  await pro.refresh();
  expect(pro.isPro()).toBe(true);
  history = [{ ...paid, revocationDateIOS: 1 }];
  await pro.refresh();
  expect(pro.isPro()).toBe(false);
});

test('43hu: refunded before delivery, another transaction, failed history and a synced account switch', async () => {
  await pro.startPro();
  history = [{ ...paid, revocationDateIOS: 1 }];
  await update(paid);
  expect(pro.isPro()).toBe(false);
  await update({ ...paid, id: 'two' });
  await pro.refresh();
  expect(pro.isPro()).toBe(true);
  mockKit.getAvailablePurchases.mockResolvedValueOnce([]).mockRejectedValueOnce(Error());
  await pro.restore();
  expect(pro.isPro()).toBe(true);
  expect(await pro.restore()).toBe('none');
  expect(pro.isPro()).toBe(false);
});

test('43hu: an older history answer cannot revoke a newer purchase, and a live refund ends protection', async () => {
  await pro.startPro();
  let answer!: (v: Purchase[]) => void;
  mockKit.getAvailablePurchases.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
  const old = update(paid);
  await flush();
  const next = { ...paid, id: 'two' };
  await update(next);
  answer([{ ...paid, revocationDateIOS: 1 }]);
  await old;
  expect(pro.isPro()).toBe(true);
  history = [next];
  await update({ ...next, revocationDateIOS: 2 });
  await flush();
  expect(pro.isPro()).toBe(false);
});

test('43hm: Restore takes over from Buy and cannot end a wait that started during sync', async () => {
  let reject!: (e: unknown) => void;
  mockKit.requestPurchase.mockReturnValueOnce(new Promise((_, no) => { reject = no; }));
  const buy = pro.buy();
  await flush();
  const restore = pro.restore();
  error({ code: 'cancel' });
  reject({ code: 'cancel' });
  expect(pro._state().busy).toBe(true);
  error({ code: 'pending' });
  await buy;
  await restore;
  expect(pro._state()).toMatchObject({ busy: false, status: 'waiting', error: WAITING });
});

test('43hu: a notice during Restore is newer than that account sync', async () => {
  await pro.startPro();
  const restore = pro.restore();
  await update(paid);
  expect(await restore).toBe('restored');
  expect(pro.isPro()).toBe(true);
});

test('43hm: a late keychain read cannot contradict the store after a negative check', async () => {
  mockRead.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined).mockResolvedValue('1 42');
  await pro.startPro();
  mockKit.getAvailablePurchases.mockRejectedValue(Error());
  await pro.refresh();
  expect(pro.isPro()).toBe(false);
});

test('43hm: the duplicate error of a rejected purchase does not release a second Buy', async () => {
  mockKit.requestPurchase.mockRejectedValueOnce({ code: 'cancel' });
  await pro.buy();
  expect(pro._state().busy).toBe(false);
  await pro.buy();
  error({ code: 'cancel' });
  expect(pro._state().busy).toBe(true);
});

test('43hu: an explicit refund beats the same stale transaction still on the active list', async () => {
  await pro.startPro();
  await update(paid);
  mockKit.getAvailablePurchases.mockResolvedValue([paid]);
  await update({ ...paid, revocationDateIOS: 2 });
  await flush();
  expect(pro.isPro()).toBe(false);
});
