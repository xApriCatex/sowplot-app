import { Alert } from 'react-native';

import { dropMoment } from '@/lib/rate';

/** Asks before something that can't be undone. Resolves true if the user agrees. */
export function confirm(title: string, message: string, ok: string): Promise<boolean> {
  dropMoment(); // Apple's rating prompt never lands on a question
  return new Promise(resolve =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}

/** Says what went wrong, or what something needs. */
export function notify(title: string, message: string) {
  dropMoment(); // nor right after a failure or a refusal
  Alert.alert(title, message);
}
