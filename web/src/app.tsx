import { useMemo, useState } from 'preact/hooks';
import { frameCheck } from './engine/camera';
import { CameraEditor, cameraSummary } from './ui/CameraEditor';
import type { Target } from './engine/types';
import { todayIn } from './engine/time';
import { SPANS, useAppState } from './state/store';
import { Calendar, HeatLegend } from './ui/Calendar';
import { BestNights } from './ui/BestNights';
import { NightView } from './ui/NightView';
import { TargetPicker } from './ui/TargetPicker';
import { SitePicker } from './ui/SitePicker';
import { LimitsEditor } from './ui/LimitsEditor';
import { useCalendar } from './ui/useCalendar';
import { SkyBadge } from './ui/SkyBadge';

type Panel = { kind: 'none' } | { kind: 'target' } | { kind: 'site' } | { kind: 'night'; date: string };

export function App() {
  const [state, update] = useAppState();
  const [panel, setPanel] = useState<Panel>({ kind: 'none' });
  const [tab, setTab] = useState<'calendar' | 'best'>('calendar');
  const [showLimits, setShowLimits] = useState(false);
  const [showCamera, setShowCamera] = useState(false);

  const site = state.sites.find((s) => s.id === state.siteId) ?? state.sites[0];
  const today = todayIn(site.tz);
  const startDate = state.startDate ?? today;
  const limits = useMemo(() => ({ ...state.limits, frame: frameCheck(state.camera) }), [state.limits, state.camera]);
  const { nights, done, error } = useCalendar(site, state.target, limits, startDate, state.spanDays);
  const nightList = useMemo(() => [...nights.values()], [nights]);
  const south = site.lat < 0;

  const pickTarget = (t: Target) => {
    update((s) => ({
      target: t,
      recentTargets: [t, ...s.recentTargets.filter((r) => r.id !== t.id)].slice(0, 8),
    }));
    setPanel({ kind: 'none' });
  };

  return (
    <div class={`app${state.redMode ? ' red' : ''}`}>
      <header class="top">
        <h1>BeWhereWhen</h1>
        <button
          class={`icon-btn red-toggle${state.redMode ? ' on' : ''}`}
          onClick={() => update({ redMode: !state.redMode })}
          aria-pressed={state.redMode}
          title="Night-vision red mode"
        >
          ● Red
        </button>
      </header>

      <main>
        <section class="setup">
          <button class="setup-row" onClick={() => setPanel({ kind: 'target' })}>
            <span class="setup-label">Target</span>
            <span class="setup-value">{state.target.name}</span>
            <span class="chev">›</span>
          </button>
          <button class="setup-row" onClick={() => setPanel({ kind: 'site' })}>
            <span class="setup-label">Site</span>
            <span class="setup-value">{site.name}<SkyBadge sky={site.sky} compact /></span>
            <span class="chev">›</span>
          </button>
          <button class="setup-row" onClick={() => setShowLimits((v) => !v)} aria-expanded={showLimits}>
            <span class="setup-label">Conditions</span>
            <span class="setup-value">
              sun &lt; {state.limits.sunMaxAlt}° · target &gt; {state.limits.objMinAlt}° · moon {state.limits.moonMaxIllum >= 1 ? 'ignored' : `down or ≤ ${Math.round(state.limits.moonMaxIllum * 100)}%`}
            </span>
            <span class="chev">{showLimits ? '⌃' : '⌄'}</span>
          </button>
          {showLimits && <LimitsEditor limits={state.limits} presetId={state.presetId} onChange={(limits, presetId) => update({ limits, presetId })} />}
          <button class="setup-row" onClick={() => setShowCamera((v) => !v)} aria-expanded={showCamera}>
            <span class="setup-label">Camera</span>
            <span class={`setup-value${state.camera.enabled ? '' : ' muted'}`}>{cameraSummary(state.camera)}</span>
            <span class="chev">{showCamera ? '⌃' : '⌄'}</span>
          </button>
          {showCamera && <CameraEditor camera={state.camera} onChange={(camera) => update({ camera })} />}
          <div class="range">
            <input
              type="date"
              value={startDate}
              aria-label="Start date"
              onChange={(e) => {
                const v = (e.target as HTMLInputElement).value;
                update({ startDate: v && v !== today ? v : null });
              }}
            />
            <div class="seg" role="group" aria-label="Range">
              {SPANS.map((s) => (
                <button class={state.spanDays === s.days ? 'on' : ''} onClick={() => update({ spanDays: s.days })}>{s.label}</button>
              ))}
            </div>
          </div>
        </section>

        <div class="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'calendar'} class={tab === 'calendar' ? 'on' : ''} onClick={() => setTab('calendar')}>Calendar</button>
          <button role="tab" aria-selected={tab === 'best'} class={tab === 'best' ? 'on' : ''} onClick={() => setTab('best')}>Best nights</button>
          <span class="progress" aria-live="polite">{error ? 'Error' : done ? '' : `${nights.size}/${state.spanDays}`}</span>
        </div>
        {error && <p class="error">Calculation failed: {error}</p>}

        {tab === 'calendar' ? (
          <>
            <HeatLegend />
            <Calendar startDate={startDate} days={state.spanDays} nights={nights} today={today} south={south} onPick={(date) => setPanel({ kind: 'night', date })} />
          </>
        ) : (
          <BestNights nights={nightList} tz={site.tz} south={south} onPick={(date) => setPanel({ kind: 'night', date })} />
        )}
        <p class="hint footer">Tap a night for its altitude chart, compass, camera frame and timeline. Planning runs on your phone and works offline; the map and light-pollution estimate need a connection.</p>
      </main>

      {panel.kind === 'target' && (
        <TargetPicker current={state.target} recent={state.recentTargets} onPick={pickTarget} onClose={() => setPanel({ kind: 'none' })} />
      )}
      {panel.kind === 'site' && (
        <SitePicker
          sites={state.sites}
          currentId={site.id}
          onSelect={(id) => {
            update({ siteId: id });
            setPanel({ kind: 'none' });
          }}
          onSave={(s) => {
            update((st) => ({
              sites: st.sites.some((x) => x.id === s.id) ? st.sites.map((x) => (x.id === s.id ? s : x)) : [...st.sites, s],
              siteId: s.id,
            }));
            setPanel({ kind: 'none' });
          }}
          onDelete={(id) =>
            update((st) => {
              const sites = st.sites.filter((x) => x.id !== id);
              return { sites, siteId: st.siteId === id ? sites[0].id : st.siteId };
            })
          }
          onClose={() => setPanel({ kind: 'none' })}
        />
      )}
      {panel.kind === 'night' && (
        <NightView
          date={panel.date}
          site={site}
          target={state.target}
          limits={limits}
          onClose={() => setPanel({ kind: 'none' })}
          onDate={(date) => setPanel({ kind: 'night', date })}
        />
      )}
      {state.redMode && <div class="red-overlay" aria-hidden="true" />}
    </div>
  );
}
