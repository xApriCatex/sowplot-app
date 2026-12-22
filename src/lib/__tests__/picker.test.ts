import { pickText } from '../share.native';
import { getDocumentAsync } from 'expo-document-picker';
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({}));
const mockDelete = jest.fn();
jest.mock('expo-file-system', () => ({
  File: class {
    exists = true;
    uri: string;
    constructor(uri: string) { this.uri = uri; }
    delete() { mockDelete(this.uri); }
    async text() { return this.uri; }
  },
}));

test('43hk: abandon a stuck picker, retry, discard the late copy without freeing the new one', async () => {
  const pick = getDocumentAsync as jest.Mock;
  let first!: (v: unknown) => void;
  let second!: (v: unknown) => void;
  pick.mockReturnValueOnce(new Promise(r => { first = r; })).mockReturnValueOnce(new Promise(r => { second = r; }));
  const stop = new AbortController();
  const old = pickText(stop.signal);
  stop.abort();
  const current = pickText();
  expect(pick).toHaveBeenCalledTimes(2);
  first({ assets: [{ uri: 'old' }] });
  expect(await old).toBeNull();
  expect(mockDelete).toHaveBeenCalledWith('old');
  expect(await pickText()).toBeNull();
  second({ assets: [{ uri: 'new' }] });
  expect(await current).toBe('new');
  expect(mockDelete).toHaveBeenCalledWith('new');
});
