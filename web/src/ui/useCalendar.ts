import { useEffect, useState } from 'preact/hooks';
import type { Limits, NightSummary, Site, Target } from '../engine/types';
import type { CalendarJob, CalendarMessage } from '../engine/worker';

export interface CalendarResult {
  nights: Map<string, NightSummary>;
  done: boolean;
  error: string | null;
}

/** Computes per-night summaries in a Web Worker, streaming results in weekly batches. */
export function useCalendar(site: Site, target: Target, limits: Limits, startDate: string, days: number): CalendarResult {
  const [result, setResult] = useState<CalendarResult>({ nights: new Map(), done: false, error: null });

  useEffect(() => {
    setResult({ nights: new Map(), done: false, error: null });
    const worker = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<CalendarMessage>) => {
      const msg = ev.data;
      if (msg.type === 'nights') {
        setResult((r) => {
          const nights = new Map(r.nights);
          for (const n of msg.nights) nights.set(n.date, n);
          return { ...r, nights };
        });
      } else if (msg.type === 'done') {
        setResult((r) => ({ ...r, done: true }));
      } else {
        setResult((r) => ({ ...r, done: true, error: msg.message }));
      }
    };
    worker.postMessage({ site, target, limits, startDate, days } satisfies CalendarJob);
    return () => worker.terminate();
  }, [site, target, limits, startDate, days]);

  return result;
}
