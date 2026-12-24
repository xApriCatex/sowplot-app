import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { currentDay } from '@/lib/clock';
import { goodPlan, startLook } from '@/lib/rate';
import { gardenWell, getData, onChange } from '@/lib/store';

/** For a page that shows a plan (one bed, or the whole To do list): while it is open, tells the rating request (rate.ts)
 *  whether the plan on it is a finished one, at every change to the garden, and when the page is left. */
export function useLook(bedId?: string) {
  useFocusEffect(useCallback(() => {
    const look = startLook(() => gardenWell() && goodPlan(getData(), currentDay(), bedId));
    const stop = onChange(look.check);
    return () => { stop(); look.leave(); };
  }, [bedId]));
}
