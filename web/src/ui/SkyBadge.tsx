import { BORTLE_LABELS } from '../engine/lightPollution';

// Ordinal ramp for Bortle 1 (darkest sky) to 9 (brightest).
const STEPS = ['#0e3d7e', '#0f4a96', '#1b64be', '#257de0', '#338ced', '#6aabf1', '#9dc8f7', '#cce3fd', '#eef5fe'];

interface Props {
  sky: { sqm: number; bortle: number } | null | undefined;
  loading?: boolean;
  error?: string | null;
  compact?: boolean;
}

export function SkyBadge({ sky, loading, error, compact }: Props) {
  if (loading) return <span class="sky-badge muted">Estimating light pollution…</span>;
  if (error) return <span class="sky-badge muted">{error}</span>;
  if (!sky) return null;
  if (compact) return <span class="sky-chip" title={BORTLE_LABELS[sky.bortle]}>Bortle {sky.bortle}</span>;
  return (
    <div class="sky-badge">
      <div class="sky-top">
        <b>Bortle {sky.bortle}</b>
        <span>{BORTLE_LABELS[sky.bortle]}</span>
        <span class="sky-sqm">≈ {sky.sqm.toFixed(1)} mag/arcsec²</span>
      </div>
      <div class="bortle-meter" aria-hidden="true">
        {STEPS.map((c, i) => (
          <span class={i + 1 === sky.bortle ? 'on' : ''} style={{ background: c }}>{i + 1}</span>
        ))}
      </div>
      <span class="hint">Estimated from NASA VIIRS night-lights imagery; usually right to within about one class. Darker is better.</span>
    </div>
  );
}
