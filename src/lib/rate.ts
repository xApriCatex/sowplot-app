// Apple's own "enjoying Sowplot?" rating prompt, asked only once the app has proved itself: when the gardener ticks
// off their third job of the season's plan, and again at the twentieth. Never on first launch, never after an error,
// never in Sowplot's own words. iOS itself shows it at most 3 times a year and may show nothing.
import { AppState } from 'react-native';
import * as StoreReview from 'expo-store-review';

export const ASK_AT = [3, 20];

/** True when going from `before` to `after` jobs ticked crosses one of the milestones. */
export const crossesMilestone = (before: number, after: number) => ASK_AT.some(n => before < n && after >= n);

export async function maybeAskForRating(before: number, after: number): Promise<void> {
  if (!crossesMilestone(before, after)) return;
  try {
    if (!(await StoreReview.isAvailableAsync())) return;
    if (AppState.currentState !== 'active') return; // the person left while we asked; never prompt in the background
    await StoreReview.requestReview();
  } catch {
    // A rating prompt is never worth an error message.
  }
}
