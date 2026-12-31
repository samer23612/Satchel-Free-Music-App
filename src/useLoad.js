import { useCallback, useEffect, useState } from 'react';
/** Runs load(signal) when a dependency changes and drops answers that arrive too late. */
export function useLoad(load, deps, on = true) {
  const [s, set] = useState({ data: null, error: null, busy: on });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) { set((x) => ({ ...x, busy: false })); return; }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 40000);
    let live = true;
    set((x) => ({ ...x, error: null, busy: true }));
    load(ctl.signal).then((data) => live && set({ data, error: null, busy: false }), (error) => live && set((x) => ({ ...x, error, busy: false }))).finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); ctl.abort(); };
  }, [...deps, on, n]);
  return { ...s, retry: useCallback(() => setN((x) => x + 1), []) };
}
