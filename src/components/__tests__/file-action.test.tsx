// The label turns into "tap to cancel" under the finger: the second half of a double tap must not cancel what it started.
import { act, renderHook } from '@testing-library/react-native';

import { useFileAction } from '../file-action';

test('43ce, 43hk: a double tap keeps the action going; a later tap gives it up', async () => {
  let at = 5000;
  const clock = jest.spyOn(performance, 'now').mockImplementation(() => at);
  const signals: AbortSignal[] = [];
  const h = await renderHook(() => useFileAction(signal => { signals.push(signal); return new Promise<void>(() => {}); }));
  await act(async () => { void h.result.current.press(); });
  at += 300;
  await act(async () => { void h.result.current.press(); });
  expect(signals).toHaveLength(1);
  expect(signals[0].aborted).toBe(false);
  expect(h.result.current.waiting).toBe(true);
  at += 2000;
  await act(async () => { void h.result.current.press(); });
  expect(signals[0].aborted).toBe(true);
  expect(h.result.current.waiting).toBe(false);
  clock.mockRestore();
});
