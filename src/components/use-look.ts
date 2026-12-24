import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

import { currentDay } from '@/lib/clock';
import { goodPlan, noteLook } from '@/lib/rate';
import { gardenWell, getData } from '@/lib/store';

/** For a page that shows a plan (one bed, or the whole To do list): when it is left, tells the rating request how long it
 *  was open and whether the plan on it had come out well. Time away from the app does not count as looking. */
export function useLook(bedId?: string) {
  useFocusEffect(useCallback(() => {
    let since = performance.now();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') since = performance.now(); });
    return () => {
      sub.remove();
      noteLook(performance.now() - since, gardenWell() && goodPlan(getData(), currentDay(), bedId));
    };
  }, [bedId]));
}
