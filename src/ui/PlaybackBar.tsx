import { formatNumber } from '../shared/format';

interface PlaybackBarProps {
  readonly isRunning: boolean;
  readonly timeSeconds: number;
  readonly onTogglePlay: () => void;
  readonly onStepOnce: () => void;
  readonly onResetSimulation: () => void;
  readonly onResetView: () => void;
}

export function PlaybackBar({
  isRunning,
  timeSeconds,
  onTogglePlay,
  onStepOnce,
  onResetSimulation,
  onResetView,
}: PlaybackBarProps) {
  return (
    <div className="playback-bar" role="toolbar" aria-label="Управление симуляцией">
      <div className="playback-bar__buttons">
        <button
          type="button"
          className={isRunning ? 'btn btn--primary' : 'btn btn--accent'}
          onClick={onTogglePlay}
        >
          {isRunning ? 'Пауза' : 'Старт'}
        </button>
        <button
          type="button"
          className="btn"
          onClick={onStepOnce}
          disabled={isRunning}
          title="Выполнить один фиксированный шаг симуляции"
        >
          Шаг
        </button>
        <button type="button" className="btn" onClick={onResetSimulation}>
          Сброс
        </button>
        <button type="button" className="btn" onClick={onResetView}>
          Центр камеры
        </button>
      </div>

      <div className="playback-bar__clock">
        <span className="playback-bar__clock-label">t =</span>
        <span className="playback-bar__clock-value">{formatNumber(timeSeconds, 2)} s</span>
      </div>
    </div>
  );
}
