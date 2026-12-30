import { formatNumber } from '../shared/math';

export interface CompactSliderProps {
  readonly label: string;
  readonly valueText: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onChange: (nextValue: number) => void;
}

export function CompactSlider({
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
}: CompactSliderProps) {
  return (
    <label className="slider-row">
      <div className="slider-row__head">
        <span className="slider-row__label">{label}</span>
        <span className="slider-row__value">{valueText}</span>
      </div>
      <input
        type="range"
        className="subtle-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export interface PlaybackBarProps {
  readonly isRunning: boolean;
  readonly timeSeconds: number;
  readonly playLabel?: string;
  readonly canStep?: boolean;
  readonly onTogglePlay: () => void;
  readonly onStepOnce: () => void;
  readonly onReset: () => void;
  readonly onCenterView: () => void;
}

export function PlaybackBar({
  isRunning,
  timeSeconds,
  playLabel = 'Play',
  canStep = true,
  onTogglePlay,
  onStepOnce,
  onReset,
  onCenterView,
}: PlaybackBarProps) {
  return (
    <div className="playback-bar" role="toolbar" aria-label="Simulation playback">
      <div className="playback-bar__controls">
        <button
          type="button"
          className={isRunning ? 'chip-btn chip-btn--active' : 'chip-btn'}
          onClick={onTogglePlay}
          title="Play or pause simulation (Space)"
        >
          {isRunning ? 'Pause' : playLabel}
        </button>
        <button
          type="button"
          className="chip-btn"
          onClick={onStepOnce}
          disabled={isRunning || !canStep}
          title="Advance one fixed simulation step"
        >
          Step
        </button>
        <button type="button" className="chip-btn" onClick={onReset}>
          Reset
        </button>
        <button type="button" className="chip-btn" onClick={onCenterView}>
          Center
        </button>
      </div>

      <div className="playback-bar__clock">
        <span>TIME:</span>
        <strong>{formatNumber(timeSeconds, 3)} s</strong>
      </div>
    </div>
  );
}
