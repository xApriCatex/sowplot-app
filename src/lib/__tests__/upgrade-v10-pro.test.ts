// Update proof for 1.0.1 (APP-CHECKLIST 43ez, 43gp): someone who bought Pro on the live 1.0 (build 1) still has Pro after
// the App Store updates them to this version. The 1.0 purchase code is copied word for word from the live build's commit
// (932df235) into fixtures/v1.0 (identical to this version's apart from line endings); it runs first on a fake keychain
// and a fake Application Support folder, then this version's code opens what it left. The simulator cannot buy, so this
// is the purchase half of the upgrade run.
/* eslint-disable @typescript-eslint/no-require-imports -- each version's purchase code is loaded fresh after its fakes */

type Pro = typeof import('../pro.native');

const mockDisk = new Map<string, string>();
const mockChain = new Map<string, string>();
const mockKeychain = { refuseWrites: false };
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockChain.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => {
    if (mockKeychain.refuseWrites) throw new Error('keychain busy');
    mockChain.set(k, v);
  },
}));
jest.mock('expo-file-system', () => {
  const uriOf = (parts: unknown[]) => parts.map(p => (typeof p === 'string' ? p : (p as { uri: string }).uri)).join('/');
  class Directory {
    uri: string;
    constructor(...parts: unknown[]) { this.uri = uriOf(parts); }
    get exists() { return true; }
    create() {}
  }
  class File {
    uri: string;
    constructor(...parts: unknown[]) { this.uri = uriOf(parts); }
    get exists() { return mockDisk.has(this.uri); }
    textSync() { return mockDisk.get(this.uri) ?? ''; }
    async write(t: string) { mockDisk.set(this.uri, t); }
    async move(to: { uri: string }) { mockDisk.set(to.uri, mockDisk.get(this.uri) ?? ''); mockDisk.delete(this.uri); }
    delete() { mockDisk.delete(this.uri); }
  }
  return { File, Directory, Paths: { document: { uri: 'docs', parentDirectory: { uri: 'app' } } } };
});

type Store = 'owned' | 'not owned' | 'offline';
const kit = { store: 'owned' as Store };
const PRO = { productId: 'sowplot.pro', purchaseState: 'purchased' };
const mockIap = {
  ErrorCode: { UserCancelled: 'user-cancelled', DeferredPayment: 'deferred-payment', Pending: 'pending' },
  initConnection: async () => kit.store !== 'offline',
  getAvailablePurchases: async () => {
    if (kit.store === 'offline') throw new Error('offline');
    return kit.store === 'owned' ? [PRO] : [];
  },
  finishTransaction: async () => {},
  restorePurchases: async () => {},
  fetchProducts: async () => [{ id: 'sowplot.pro', displayPrice: '$9.99' }],
  requestPurchase: async () => {},
  purchaseUpdatedListener: () => ({ remove() {} }),
  purchaseErrorListener: () => ({ remove() {} }),
};

function load(path: string): Pro {
  let pro!: Pro;
  jest.isolateModules(() => {
    jest.doMock('expo-iap', () => mockIap);
    const rn = require('react-native');
    Object.defineProperty(rn.AppState, 'currentState', { get: () => 'active', configurable: true });
    jest.spyOn(rn.AppState, 'addEventListener').mockImplementation((() => ({ remove() {} })) as never);
    pro = require(path);
  });
  return pro;
}
const OLD = './fixtures/v1.0/pro.native';
const NEW = '../pro.native';
const settle = () => new Promise(r => setTimeout(r, 50));

const realSetTimeout = global.setTimeout;
beforeEach(() => {
  // The one-minute "ask the App Store again" timers would keep jest waiting after the last test; they are not needed here.
  jest.spyOn(global, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) =>
    ((ms ?? 0) >= 60_000 ? 0 : realSetTimeout(fn, ms))) as unknown as typeof setTimeout);
  mockDisk.clear();
  mockChain.clear();
  mockKeychain.refuseWrites = false;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

/** Opens 1.0 with the App Store giving `store`, and lets its saves finish. */
async function on10(store: Store) {
  kit.store = store;
  const old = load(OLD);
  await old.startPro();
  await settle();
  return old;
}
async function newOpens(store: Store) {
  kit.store = store;
  const pro = load(NEW);
  await pro.startPro();
  await settle();
  return pro;
}

describe('Pro bought on 1.0 is kept after the update to 1.0.1', () => {
  it('opens with Pro offline (the update lands, no signal on first launch)', async () => {
    expect((await on10('owned')).isPro()).toBe(true);
    expect(mockChain.size + mockDisk.size).toBeGreaterThan(1); // both copies saved by 1.0
    expect((await newOpens('offline')).isPro()).toBe(true);
  });

  it('opens with Pro when the App Store answers', async () => {
    await on10('owned');
    expect((await newOpens('owned')).isPro()).toBe(true);
  });

  it('opens with Pro offline when 1.0 could only save the file copy (keychain refused)', async () => {
    mockKeychain.refuseWrites = true;
    expect((await on10('owned')).isPro()).toBe(true);
    expect(mockChain.size).toBe(0);
    mockKeychain.refuseWrites = false;
    expect((await newOpens('offline')).isPro()).toBe(true);
  });

  it('opens with Pro offline when only the keychain copy is left (the file was lost)', async () => {
    await on10('owned');
    mockDisk.clear();
    expect((await newOpens('offline')).isPro()).toBe(true);
  });

  it('someone who never bought stays free, and a refund recorded on 1.0 stays recorded', async () => {
    await on10('not owned');
    expect((await newOpens('offline')).isPro()).toBe(false);
    mockDisk.clear();
    mockChain.clear();
    await on10('owned');
    await on10('not owned'); // refunded while on 1.0
    expect((await newOpens('offline')).isPro()).toBe(false);
  });
});
