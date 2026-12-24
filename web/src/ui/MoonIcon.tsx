interface Props {
  /** 0 new, 90 first quarter, 180 full, 270 last quarter */
  phase: number;
  size?: number;
  /** Southern-hemisphere observers see the lit side mirrored. */
  south?: boolean;
}

export function MoonIcon({ phase, size = 14, south = false }: Props) {
  const r = 10;
  const p = ((phase % 360) + 360) % 360;
  const cos = Math.cos((p * Math.PI) / 180);
  const rx = Math.abs(cos) * r;
  const litRight = p < 180;
  const crescent = cos > 0;
  const sweep1 = litRight ? 1 : 0;
  const sweep2 = crescent ? (litRight ? 0 : 1) : litRight ? 1 : 0;
  const d = `M0,${-r} A${r},${r} 0 0 ${sweep1} 0,${r} A${rx},${r} 0 0 ${sweep2} 0,${-r}Z`;
  return (
    <svg class="moon-icon" width={size} height={size} viewBox="-11 -11 22 22" aria-hidden="true">
      <circle r={r} fill="#2b3345" stroke="#566079" stroke-width="1" />
      <path d={d} fill="#e8e4d4" transform={south ? 'scale(-1,1)' : undefined} />
    </svg>
  );
}
