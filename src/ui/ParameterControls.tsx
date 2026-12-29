import type { ParameterSpec } from '../physics/types';
import { formatSIValue, getDisplayUnit } from './units';

interface ParameterControlsProps<TParams extends Record<string, number>> {
  readonly parameters: readonly ParameterSpec<Extract<keyof TParams, string>>[];
  readonly values: TParams;
  readonly onChange: <TKey extends Extract<keyof TParams, string>>(
    key: TKey,
    siValue: number,
  ) => void;
  readonly onResetParams: () => void;
}

export function ParameterControls<TParams extends Record<string, number>>({
  parameters,
  values,
  onChange,
  onResetParams,
}: ParameterControlsProps<TParams>) {
  return (
    <section className="panel-section">
      <div className="panel-section__header">
        <h2 className="panel-section__title">Параметры</h2>
        <button type="button" className="btn btn--ghost" onClick={onResetParams}>
          По умолчанию
        </button>
      </div>

      <div className="param-list">
        {parameters.map((spec) => {
          const conversion = getDisplayUnit(spec.unit);
          const siValue = values[spec.key] ?? spec.defaultValue;
          const displayValue = conversion.toDisplay(siValue);
          const displayMin = conversion.toDisplay(spec.min);
          const displayMax = conversion.toDisplay(spec.max);
          const displayStep = conversion.toDisplay(spec.step);

          return (
            <label key={spec.key} className="param-row">
              <div className="param-row__top">
                <span className="param-row__label">{spec.label}</span>
                <span className="param-row__value">{formatSIValue(siValue, spec.unit)}</span>
              </div>
              <input
                type="range"
                className="param-row__slider"
                min={displayMin}
                max={displayMax}
                step={displayStep}
                value={displayValue}
                onChange={(event) => {
                  const nextDisplay = Number(event.target.value);
                  onChange(spec.key, conversion.fromDisplay(nextDisplay));
                }}
              />
            </label>
          );
        })}
      </div>
    </section>
  );
}
