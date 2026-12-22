// Shared between the phone (pro.native.ts) and the browser preview (pro.ts). Copied from Plainbill's unlock-common.ts.
import { FREE_BEDS, MAX_BEDS } from './model';

export const SKU = 'sowplot.pro';

export type ProState = {
  /** 'waiting': an Ask to Buy request is with the family organiser. It never unlocks anything until Apple says it was bought. */
  status: 'checking' | 'free' | 'waiting' | 'owned';
  /** The local price from the App Store. Null until it answers: no price is ever made up. */
  price: string | null;
  /** 'failed' when the App Store could not be reached or did not offer the product. */
  product: 'loading' | 'ready' | 'failed';
  busy: boolean;
  error: string | null;
};

export type RestoreResult = 'restored' | 'none' | 'failed';

/** What Pro adds, in the words the paywall and every "needs Pro" message use. */
export const PRO_FEATURES = [
  `Up to ${MAX_BEDS} beds (free has ${FREE_BEDS})`,
  'Your own crops, with their own spacing and timing',
  'A printable plan of every bed, with its sowing and planting dates',
] as const;

/** What stays free for everyone, said on the Pro screen. */
export const FREE_FOREVER = [
  `${FREE_BEDS} beds of any size up to 12 × 12, with every square planted as you like and its variety written on it`,
  'The whole crop list, with plants per square for each',
  'Your sowing and planting calendar and to-do list, from your own frost dates',
  'Backup to a file and restore, for a new phone',
  'No ads, no account, no internet needed, ever',
] as const;

export const NEEDS_PRO = {
  beds: `More than ${FREE_BEDS} beds is part of Sowplot Pro. Your beds and everything in them stay yours either way.`,
  own: 'Your own crops are part of Sowplot Pro. Every crop in the list, and writing a variety on any square, stays free.',
  full: `Sowplot holds up to ${MAX_BEDS} beds. Delete or reuse a bed to add another.`,
  print: 'The printable plan is part of Sowplot Pro.',
} as const;

export const NO_STORE = "Couldn't reach the App Store. Check your connection and try again.";
/** Rule 43ht: said for every failure that isn't the connection, never Apple's raw text. */
export const BUY_FAILED = "The purchase didn't go through. Try again in a moment. If you have already paid, tap Restore purchase.";
/** Rule 42a: a copy of the app without the App Store part never unlocks; it says so instead. */
export const STORE_MISSING = "This copy of Sowplot can't reach the App Store, so Pro can't be bought or checked here. Everything free still works.";
export const CHECK_FAILED = "Couldn't check your Pro purchase on this phone just now. If you bought Pro, tap Restore purchase.";
export const WAITING = 'Waiting for approval. Pro unlocks as soon as the purchase is approved.';
