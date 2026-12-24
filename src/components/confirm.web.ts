import { dropMoment } from '@/lib/rate';

export function confirm(title: string, message: string, _ok: string): Promise<boolean> {
  dropMoment();
  return Promise.resolve(window.confirm(`${title}\n\n${message}`));
}

export function notify(title: string, message: string) {
  dropMoment();
  window.alert(`${title}\n\n${message}`);
}
