import type { NightSummary } from '../engine/types';
import { formatDate, formatTime } from '../engine/time';
import { formatHours, moonPhaseName } from './format';
import { MoonIcon } from './MoonIcon';

interface Props {
  nights: NightSummary[];
  tz: string;
  south: boolean;
  onPick: (date: string) => void;
}

export function BestNights({ nights, tz, south, onPick }: Props) {
  const best = nights
    .filter((n) => n.hours > 0)
    .sort((a, b) => b.hours - a.hours || a.date.localeCompare(b.date))
    .slice(0, 15);
  if (!best.length) return <p class="empty">No usable nights in this range. Try relaxing the conditions or extending the dates.</p>;
  const max = best[0].hours;
  return (
    <ol class="best">
      {best.map((n) => (
        <li>
          <button onClick={() => onPick(n.date)}>
            <span class="best-date">{formatDate(n.date)}</span>
            <span class="best-bar" aria-hidden="true"><i style={{ width: `${(n.hours / max) * 100}%` }} /></span>
            <span class="best-hours">{formatHours(n.hours)}</span>
            <span class="best-detail">
              {n.windows.map((w) => `${formatTime(w.start, tz)}–${formatTime(w.end, tz)}`).join(', ')}
              {' · '}
              <MoonIcon phase={n.moonPhase} size={11} south={south} /> {Math.round(n.moonIllum * 100)}% {moonPhaseName(n.moonPhase).toLowerCase()}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
