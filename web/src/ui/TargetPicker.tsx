import { useMemo, useState } from 'preact/hooks';
import type { Target } from '../engine/types';
import { CORE_TARGET, PLANETS, TYPE_LABELS, entryTarget, parseDec, parseRA, planetTarget, searchCatalog } from '../engine/catalog';
import { Sheet } from './Sheet';

interface Props {
  current: Target;
  recent: Target[];
  onPick: (t: Target) => void;
  onClose: () => void;
}

export function TargetPicker({ current, recent, onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [ra, setRa] = useState('');
  const [dec, setDec] = useState('');
  const [customName, setCustomName] = useState('');
  const results = useMemo(() => searchCatalog(query, query ? 40 : 110), [query]);
  const raVal = parseRA(ra);
  const decVal = parseDec(dec);

  const row = (t: Target, sub?: string) => (
    <li>
      <button class={`list-row${t.id === current.id ? ' selected' : ''}`} onClick={() => onPick(t)}>
        <span class="row-title">{t.name}</span>
        {sub && <span class="row-sub">{sub}</span>}
      </button>
    </li>
  );

  return (
    <Sheet title="Choose a target" onClose={onClose}>
      <input
        class="search"
        type="search"
        placeholder="Search M31, NGC 7000, Orion, Heart…"
        value={query}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        autoFocus
      />

      {!query && (
        <>
          <div class="chips">
            <button class={`chip${current.id === 'core' ? ' on' : ''}`} onClick={() => onPick(CORE_TARGET)}>Milky Way core</button>
            {PLANETS.map((p) => (
              <button class={`chip${current.id === p.toLowerCase() ? ' on' : ''}`} onClick={() => onPick(planetTarget(p))}>{p}</button>
            ))}
          </div>
          {recent.length > 0 && (
            <>
              <h3 class="list-head">Recent</h3>
              <ul class="list">{recent.map((t) => row(t, t.kind === 'fixed' ? t.subtitle : undefined))}</ul>
            </>
          )}
          <h3 class="list-head">Messier catalog</h3>
        </>
      )}

      <ul class="list">
        {results.map((e) => {
          const t = entryTarget(e);
          return row(t, [e.aliases.slice(0, 2).join(', '), TYPE_LABELS[e.type] ?? e.type, e.constellation, e.mag !== null ? `mag ${e.mag}` : null].filter(Boolean).join(' · '));
        })}
      </ul>
      {query && !results.length && <p class="empty">Nothing in the catalog matches “{query}”. Enter coordinates below instead.</p>}

      <details class="card">
        <summary>Custom coordinates (J2000)</summary>
        <label>Name<input value={customName} placeholder="My target" onInput={(e) => setCustomName((e.target as HTMLInputElement).value)} /></label>
        <label>RA<input value={ra} placeholder="5h35m17s or 83.82°" onInput={(e) => setRa((e.target as HTMLInputElement).value)} /></label>
        <label>Dec<input value={dec} placeholder="-5°23′28″ or -5.39" onInput={(e) => setDec((e.target as HTMLInputElement).value)} /></label>
        {(ra && raVal === null) || (dec && decVal === null) ? <p class="error">Check the coordinates: RA is 0–24 h (or degrees), Dec −90 to +90.</p> : null}
        <button
          class="primary"
          disabled={raVal === null || decVal === null}
          onClick={() =>
            onPick({
              kind: 'fixed',
              id: `custom:${raVal!.toFixed(4)},${decVal!.toFixed(4)}`,
              name: customName.trim() || `RA ${raVal!.toFixed(2)}h Dec ${decVal!.toFixed(1)}°`,
              subtitle: 'Custom coordinates',
              ra: raVal!,
              dec: decVal!,
            })
          }
        >
          Use these coordinates
        </button>
      </details>
      <p class="hint">Catalog data: OpenNGC by Mattia Verga, CC-BY-SA-4.0.</p>
    </Sheet>
  );
}
