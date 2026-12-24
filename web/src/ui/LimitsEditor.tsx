import type { Limits } from '../engine/types';
import { PRESETS } from '../state/store';

interface Props {
  limits: Limits;
  presetId: string | null;
  onChange: (limits: Limits, presetId: string | null) => void;
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  help: string;
  onInput: (v: number) => void;
}

function Slider({ label, value, min, max, step, unit, help, onInput }: SliderProps) {
  return (
    <label class="slider">
      <span class="slider-top">
        <span>{label}</span>
        <b>{value}{unit}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onInput={(e) => onInput(Number((e.target as HTMLInputElement).value))} />
      <span class="hint">{help}</span>
    </label>
  );
}

export function LimitsEditor({ limits, presetId, onChange }: Props) {
  const preset = PRESETS.find((p) => p.id === presetId);
  const set = (patch: Partial<Limits>) => onChange({ ...limits, ...patch }, null);
  return (
    <div class="limits">
      <div class="chips">
        {PRESETS.map((p) => (
          <button class={`chip${p.id === presetId ? ' on' : ''}`} onClick={() => onChange(p.limits, p.id)}>{p.label}</button>
        ))}
        {!preset && <span class="chip on static">Custom</span>}
      </div>
      {preset && <p class="hint">{preset.hint}</p>}
      <Slider
        label="Sun below"
        value={limits.sunMaxAlt}
        min={-18}
        max={0}
        step={1}
        unit="°"
        help="−18° astronomical dark · −12° nautical · −6° civil"
        onInput={(v) => set({ sunMaxAlt: v })}
      />
      <Slider
        label="Target above"
        value={limits.objMinAlt}
        min={0}
        max={60}
        step={1}
        unit="°"
        help="Higher means less atmosphere and haze. Landscapes can go near 0°."
        onInput={(v) => set({ objMinAlt: v })}
      />
      <Slider
        label="Moon below"
        value={limits.moonMaxAlt}
        min={-10}
        max={30}
        step={1}
        unit="°"
        help="The moon counts as up above this altitude."
        onInput={(v) => set({ moonMaxAlt: v })}
      />
      <Slider
        label="…unless it is at most"
        value={Math.round(limits.moonMaxIllum * 100)}
        min={0}
        max={100}
        step={5}
        unit="% lit"
        help="A thin crescent barely brightens the sky. 0% means any moon above the limit spoils the night. 100% ignores the moon."
        onInput={(v) => set({ moonMaxIllum: v / 100 })}
      />
    </div>
  );
}
