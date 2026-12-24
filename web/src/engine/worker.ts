/// <reference lib="webworker" />
import { summarizeNight } from './night';
import { addDays } from './time';
import type { Limits, NightSummary, Site, Target } from './types';

export interface CalendarJob {
  site: Site;
  target: Target;
  limits: Limits;
  startDate: string;
  days: number;
}

export type CalendarMessage = { type: 'nights'; nights: NightSummary[] } | { type: 'done' } | { type: 'error'; message: string };

const BATCH = 7;

self.onmessage = (ev: MessageEvent<CalendarJob>) => {
  const { site, target, limits, startDate, days } = ev.data;
  try {
    let batch: NightSummary[] = [];
    for (let i = 0; i < days; i++) {
      batch.push(summarizeNight(addDays(startDate, i), site, target, limits));
      if (batch.length === BATCH || i === days - 1) {
        self.postMessage({ type: 'nights', nights: batch } satisfies CalendarMessage);
        batch = [];
      }
    }
    self.postMessage({ type: 'done' } satisfies CalendarMessage);
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err) } satisfies CalendarMessage);
  }
};
