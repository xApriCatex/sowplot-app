import { useEffect, useRef, useState } from 'react';

import { fileData } from '@/lib/store';
import { confirm } from './confirm';

export async function gardenForFile() {
  const { data, missing } = fileData();
  if (missing && !await confirm('Use the rest of the garden?',
    `Sowplot couldn't read ${missing} saved ${missing === 1 ? 'entry' : 'entries'} and will leave ${missing === 1 ? 'it' : 'them'} out.`, 'Continue')) return null;
  return data;
}

// A later tap stops waiting; the second half of a double tap does not. Only the current request can clear its own label.
const DOUBLE_TAP_MS = 1000;
export function useFileAction(work: (signal: AbortSignal) => Promise<void>) {
  const current = useRef<AbortController | null>(null);
  const since = useRef(0);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => () => { current.current?.abort(); current.current = null; }, []);
  const press = async () => {
    if (current.current) {
      if (performance.now() - since.current < DOUBLE_TAP_MS) return;
      current.current.abort();
      current.current = null;
      setWaiting(false);
      return;
    }
    const run = new AbortController();
    current.current = run;
    since.current = performance.now();
    setWaiting(true);
    try { await work(run.signal); }
    finally {
      if (current.current === run) {
        current.current = null;
        setWaiting(false);
      }
    }
  };
  return { waiting, press };
}
