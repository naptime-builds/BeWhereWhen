import type { NightSummary } from '../engine/types';
import { addDays, dayOfWeek, formatDate } from '../engine/time';
import { HEAT_LABELS, HEAT_STEPS, heatIndex, heatInk, formatHours, moonPhaseName } from './format';
import { MoonIcon } from './MoonIcon';

interface Props {
  startDate: string;
  days: number;
  nights: Map<string, NightSummary>;
  today: string;
  south: boolean;
  onPick: (date: string) => void;
}

export function HeatLegend() {
  return (
    <div class="heat-legend" aria-label="Colour key: usable hours per night">
      <span class="heat-legend-title">Usable hours</span>
      <span class="swatch none" title="None" />
      {HEAT_STEPS.map((c, i) => (
        <span class="swatch" style={{ background: c }} title={`${HEAT_LABELS[i]} h`} />
      ))}
      <span class="heat-legend-ends"><span>0</span><span>8+</span></span>
    </div>
  );
}

export function Calendar({ startDate, days, nights, today, south, onPick }: Props) {
  // Group dates by month.
  const months: { key: string; dates: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(startDate, i);
    const key = d.slice(0, 7);
    if (months[months.length - 1]?.key !== key) months.push({ key, dates: [] });
    months[months.length - 1].dates.push(d);
  }

  return (
    <div class="calendar">
      {months.map(({ key, dates }) => (
        <section class="month">
          <h3>{formatDate(`${key}-01`, { month: 'long', year: 'numeric' })}</h3>
          <div class="grid" role="grid">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => (
              <div class="dow" aria-hidden="true">{d}</div>
            ))}
            {Array.from({ length: dayOfWeek(dates[0]) }, () => (
              <div />
            ))}
            {dates.map((d) => {
              const n = nights.get(d);
              const idx = n ? heatIndex(n.hours) : -1;
              const label = n
                ? `${formatDate(d)}: ${formatHours(n.hours)} usable, moon ${Math.round(n.moonIllum * 100)}% (${moonPhaseName(n.moonPhase)})`
                : `${formatDate(d)}: calculating`;
              return (
                <button
                  class={`day${n ? '' : ' pending'}${idx < 0 && n ? ' zero' : ''}${d === today ? ' today' : ''}`}
                  style={idx >= 0 ? { background: HEAT_STEPS[idx], color: heatInk(idx) } : undefined}
                  onClick={() => onPick(d)}
                  aria-label={label}
                  title={label}
                >
                  <span class="day-num">{Number(d.slice(8))}</span>
                  {n && <span class="day-moon"><MoonIcon phase={n.moonPhase} size={10} south={south} /></span>}
                  {n && <span class="day-hours">{n.hours > 0 ? n.hours.toFixed(1) : '–'}</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
