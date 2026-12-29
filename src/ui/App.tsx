import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { advanceFixedTimestep, DEFAULT_FIXED_DT_SECONDS } from '../physics/engine';
import {
  addSandboxObject,
  clearSandboxObjects,
  createInitialSandboxState,
  getVectorGeometry,
  MAX_BODY_RADIUS_METERS,
  MAX_SURFACE_LENGTH_METERS,
  MAX_VECTOR_MAGNITUDE_METERS,
  MIN_BODY_RADIUS_METERS,
  MIN_SURFACE_LENGTH_METERS,
  moveSandboxObject,
  removeSandboxObject,
  resetSandboxClock,
  stepSandboxState,
  updateSandboxObject,
  type BodyShape,
  type ObjectRole,
  type SandboxState,
  type SceneObject,
  type SceneObjectKind,
} from '../physics/sandboxScene';
import {
  DEFAULT_AXIS_CONFIG,
  type AxisConfig,
  type CanvasMode,
} from '../scene/canvas2d';
import { degToRad, formatNumber, radToDeg, type Vec2 } from '../shared/math';
import { CanvasStage } from './CanvasStage';
import { formatSIValue } from './units';

/** Milliseconds in one second (ms / s). */
const MILLISECONDS_PER_SECOND = 1000;

const CANVAS_MODE_OPTIONS: readonly { readonly id: CanvasMode; readonly label: string }[] = [
  { id: 'blank', label: 'Blank' },
  { id: 'axes', label: 'Axes' },
  { id: 'grid', label: 'Grid' },
  { id: 'axis1d', label: '1D Axis' },
];

const CANVAS_MODE_TITLES: Record<CanvasMode, string> = {
  blank: 'BLANK',
  axes: 'AXES',
  grid: 'GRID',
  axis1d: '1D AXIS',
};

const OBJECT_KIND_LABELS: Record<SceneObjectKind, string> = {
  vector: 'Vector',
  body: 'Body',
  surface: 'Surface',
};

const ROLE_OPTIONS: readonly {
  readonly id: ObjectRole;
  readonly label: string;
  readonly colorVar: string;
}[] = [
  { id: 'default', label: 'Default', colorVar: 'var(--phys-default)' },
  { id: 'velocity', label: 'Velocity', colorVar: 'var(--phys-velocity)' },
  { id: 'force', label: 'Force', colorVar: 'var(--phys-force)' },
  { id: 'accent', label: 'Accent', colorVar: 'var(--phys-accent)' },
];

const ROLE_COLOR_VAR: Record<ObjectRole, string> = {
  default: 'var(--phys-default)',
  velocity: 'var(--phys-velocity)',
  force: 'var(--phys-force)',
  accent: 'var(--phys-accent)',
};

/** Fixed simulation timestep in milliseconds for header telemetry. */
const FIXED_DT_MS = DEFAULT_FIXED_DT_SECONDS * MILLISECONDS_PER_SECOND;

const AXIS_ANGLE_PRESETS_DEG = [0, 30, 45] as const;

interface CompactSliderProps {
  readonly label: string;
  readonly valueText: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onChange: (nextValue: number) => void;
}

function CompactSlider({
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

export function App() {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('axes');
  const [axis, setAxis] = useState<AxisConfig>(DEFAULT_AXIS_CONFIG);

  const [sandbox, setSandbox] = useState<SandboxState>(() => createInitialSandboxState());
  const [selectedId, setSelectedId] = useState<string | null>('obj-1');
  const [isRunning, setIsRunning] = useState(false);
  const [resetViewSignal, setResetViewSignal] = useState(0);

  const accumulatorRef = useRef(0);
  const lastFrameMsRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isRunning) {
      lastFrameMsRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (nowMs: number) => {
      if (lastFrameMsRef.current === null) {
        lastFrameMsRef.current = nowMs;
      }
      const rawFrameDtSeconds = (nowMs - lastFrameMsRef.current) / MILLISECONDS_PER_SECOND;
      lastFrameMsRef.current = nowMs;

      setSandbox((prev) => {
        const result = advanceFixedTimestep({
          state: prev,
          accumulatorSeconds: accumulatorRef.current,
          rawFrameDtSeconds,
          fixedDtSeconds: DEFAULT_FIXED_DT_SECONDS,
          stepFn: stepSandboxState,
        });
        accumulatorRef.current = result.accumulatorSeconds;
        return result.state;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameMsRef.current = null;
    };
  }, [isRunning]);

  const selectedObject: SceneObject | null = useMemo(
    () => sandbox.objects.find((item) => item.id === selectedId) ?? null,
    [sandbox.objects, selectedId],
  );

  const handleAddObject = useCallback((kind: SceneObjectKind) => {
    setSandbox((prev) => {
      const { state, createdId } = addSandboxObject(prev, kind);
      setSelectedId(createdId);
      setRightOpen(true);
      return state;
    });
  }, []);

  const handleRemoveObject = useCallback((id: string) => {
    setSandbox((prev) => removeSandboxObject(prev, id));
    setSelectedId((current) => (current === id ? null : current));
  }, []);

  const handleClearObjects = useCallback(() => {
    setSandbox((prev) => clearSandboxObjects(prev));
    setSelectedId(null);
  }, []);

  const handleMoveObject = useCallback((id: string, worldPos: Vec2) => {
    setSandbox((prev) => moveSandboxObject(prev, id, worldPos));
  }, []);

  const handleUpdateSelected = useCallback(
    (updater: (obj: SceneObject) => SceneObject) => {
      if (!selectedId) {
        return;
      }
      setSandbox((prev) => updateSandboxObject(prev, selectedId, updater));
    },
    [selectedId],
  );

  const handleStepOnce = useCallback(() => {
    setSandbox((prev) => stepSandboxState(prev, DEFAULT_FIXED_DT_SECONDS));
  }, []);

  const handleResetClock = useCallback(() => {
    setIsRunning(false);
    accumulatorRef.current = 0;
    setSandbox((prev) => resetSandboxClock(prev));
  }, []);

  const axisAngleDeg = Math.round(radToDeg(axis.rotationRadians));

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__group">
          <button
            type="button"
            className={leftOpen ? 'chip-btn chip-btn--active' : 'chip-btn'}
            onClick={() => setLeftOpen((open) => !open)}
            title="Toggle left sidebar"
          >
            Menu
          </button>
          <h1 className="topbar__title">Physics Visualize // Sandbox</h1>
        </div>

        <div className="topbar__group">
          <span className="topbar__telemetry">
            MODE: {CANVAS_MODE_TITLES[canvasMode]} · DT: {formatNumber(FIXED_DT_MS, 2)} ms
          </span>
          <button
            type="button"
            className={rightOpen ? 'chip-btn chip-btn--active' : 'chip-btn'}
            onClick={() => setRightOpen((open) => !open)}
            title="Toggle properties inspector"
          >
            Properties
          </button>
        </div>
      </header>

      <div className="workspace">
        {leftOpen && (
          <aside className="sidebar sidebar--left" aria-label="Canvas and object menu">
            <section className="sidebar-block">
              <h2 className="sidebar-block__title">Canvas Mode</h2>
              <div className="seg-grid">
                {CANVAS_MODE_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={canvasMode === option.id ? 'seg-btn seg-btn--active' : 'seg-btn'}
                    onClick={() => setCanvasMode(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </section>

            {canvasMode !== 'blank' && (
              <section className="sidebar-block">
                <h2 className="sidebar-block__title">Axis Orientation</h2>

                <div className="axis-row">
                  <span className="axis-row__name">X Axis</span>
                  <div className="seg-inline">
                    <button
                      type="button"
                      className={axis.xDirection === 1 ? 'seg-btn seg-btn--active' : 'seg-btn'}
                      onClick={() => setAxis((prev) => ({ ...prev, xDirection: 1 }))}
                    >
                      → Right
                    </button>
                    <button
                      type="button"
                      className={axis.xDirection === -1 ? 'seg-btn seg-btn--active' : 'seg-btn'}
                      onClick={() => setAxis((prev) => ({ ...prev, xDirection: -1 }))}
                    >
                      ← Left
                    </button>
                  </div>
                </div>

                {canvasMode !== 'axis1d' && (
                  <div className="axis-row">
                    <span className="axis-row__name">Y Axis</span>
                    <div className="seg-inline">
                      <button
                        type="button"
                        className={axis.yDirection === 1 ? 'seg-btn seg-btn--active' : 'seg-btn'}
                        onClick={() => setAxis((prev) => ({ ...prev, yDirection: 1 }))}
                      >
                        ↑ Up
                      </button>
                      <button
                        type="button"
                        className={axis.yDirection === -1 ? 'seg-btn seg-btn--active' : 'seg-btn'}
                        onClick={() => setAxis((prev) => ({ ...prev, yDirection: -1 }))}
                      >
                        ↓ Down
                      </button>
                    </div>
                  </div>
                )}

                <CompactSlider
                  label="Axis rotation"
                  valueText={`${axisAngleDeg} °`}
                  min={-180}
                  max={180}
                  step={5}
                  value={axisAngleDeg}
                  onChange={(deg) =>
                    setAxis((prev) => ({ ...prev, rotationRadians: degToRad(deg) }))
                  }
                />

                <div className="preset-row">
                  {AXIS_ANGLE_PRESETS_DEG.map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      className={axisAngleDeg === deg ? 'mini-btn mini-btn--active' : 'mini-btn'}
                      onClick={() =>
                        setAxis((prev) => ({ ...prev, rotationRadians: degToRad(deg) }))
                      }
                    >
                      {deg}°
                    </button>
                  ))}
                </div>

                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={axis.showTicks}
                    onChange={(event) =>
                      setAxis((prev) => ({ ...prev, showTicks: event.target.checked }))
                    }
                  />
                  <span>Ticks & labels</span>
                </label>
              </section>
            )}

            <section className="sidebar-block sidebar-block--grow">
              <div className="sidebar-block__head">
                <h2 className="sidebar-block__title">Objects</h2>
                {sandbox.objects.length > 0 && (
                  <button type="button" className="text-btn" onClick={handleClearObjects}>
                    Clear
                  </button>
                )}
              </div>

              <div className="add-row">
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => handleAddObject('vector')}
                >
                  + Vector
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => handleAddObject('body')}
                >
                  + Body
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => handleAddObject('surface')}
                >
                  + Surface
                </button>
              </div>

              {sandbox.objects.length === 0 ? (
                <p className="muted-note">
                  Canvas is empty. Add a vector, body, or surface using the buttons above.
                </p>
              ) : (
                <ul className="object-list">
                  {sandbox.objects.map((obj) => (
                    <li
                      key={obj.id}
                      className={
                        obj.id === selectedId
                          ? 'object-item object-item--selected'
                          : 'object-item'
                      }
                    >
                      <button
                        type="button"
                        className="object-item__select"
                        onClick={() => {
                          setSelectedId(obj.id);
                          setRightOpen(true);
                        }}
                      >
                        <span className="object-item__name">{obj.label || 'Untitled'}</span>
                        <span className="object-item__kind">{OBJECT_KIND_LABELS[obj.kind]}</span>
                      </button>
                      <button
                        type="button"
                        className="object-item__remove"
                        aria-label={`Delete ${obj.label}`}
                        title="Delete object"
                        onClick={() => handleRemoveObject(obj.id)}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        )}

        <main className="stage-column">
          <CanvasStage
            mode={canvasMode}
            axis={axis}
            objects={sandbox.objects}
            selectedId={selectedId}
            resetViewSignal={resetViewSignal}
            onSelectObject={setSelectedId}
            onMoveObject={handleMoveObject}
          />

          <div className="playback-bar" role="toolbar" aria-label="Simulation playback">
            <div className="playback-bar__controls">
              <button
                type="button"
                className={isRunning ? 'chip-btn chip-btn--active' : 'chip-btn'}
                onClick={() => setIsRunning((running) => !running)}
              >
                {isRunning ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={handleStepOnce}
                disabled={isRunning}
                title="Advance one fixed simulation step"
              >
                Step
              </button>
              <button type="button" className="chip-btn" onClick={handleResetClock}>
                Reset
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => setResetViewSignal((count) => count + 1)}
              >
                Center
              </button>
            </div>

            <div className="playback-bar__clock">
              <span>TIME:</span>
              <strong>{formatNumber(sandbox.timeSeconds, 3)} s</strong>
            </div>
          </div>
        </main>

        {rightOpen && (
          <aside className="sidebar sidebar--right" aria-label="Selected object properties">
            {!selectedObject ? (
              <section className="sidebar-block">
                <h2 className="sidebar-block__title">Properties</h2>
                <p className="muted-note">
                  Select an object on the canvas or in the left menu to adjust its properties.
                </p>
              </section>
            ) : (
              <>
                <section className="sidebar-block">
                  <div className="sidebar-block__head">
                    <h2 className="sidebar-block__title">
                      {OBJECT_KIND_LABELS[selectedObject.kind]}
                    </h2>
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => handleRemoveObject(selectedObject.id)}
                    >
                      Delete
                    </button>
                  </div>

                  <label className="text-field">
                    <span className="slider-row__label">Label</span>
                    <input
                      type="text"
                      className="text-input"
                      value={selectedObject.label}
                      maxLength={16}
                      onChange={(event) => {
                        const nextLabel = event.target.value;
                        handleUpdateSelected((obj) => ({ ...obj, label: nextLabel }));
                      }}
                    />
                  </label>

                  {selectedObject.kind !== 'surface' && (
                    <div className="role-row">
                      {ROLE_OPTIONS.map((roleOpt) => (
                        <button
                          key={roleOpt.id}
                          type="button"
                          className={
                            selectedObject.role === roleOpt.id
                              ? 'mini-btn mini-btn--active'
                              : 'mini-btn'
                          }
                          onClick={() =>
                            handleUpdateSelected((obj) =>
                              obj.kind === 'surface' ? obj : { ...obj, role: roleOpt.id },
                            )
                          }
                        >
                          <span
                            className="role-swatch"
                            style={{ backgroundColor: roleOpt.colorVar }}
                          />
                          {roleOpt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {selectedObject.kind === 'vector' && (
                  <>
                    <section className="sidebar-block">
                      <CompactSlider
                        label="Origin x₀"
                        valueText={formatSIValue(selectedObject.origin.x, 'm')}
                        min={-6}
                        max={6}
                        step={0.1}
                        value={selectedObject.origin.x}
                        onChange={(x) =>
                          handleUpdateSelected((obj) =>
                            obj.kind === 'vector'
                              ? { ...obj, origin: { ...obj.origin, x } }
                              : obj,
                          )
                        }
                      />
                      <CompactSlider
                        label="Origin y₀"
                        valueText={formatSIValue(selectedObject.origin.y, 'm')}
                        min={-6}
                        max={6}
                        step={0.1}
                        value={selectedObject.origin.y}
                        onChange={(y) =>
                          handleUpdateSelected((obj) =>
                            obj.kind === 'vector'
                              ? { ...obj, origin: { ...obj.origin, y } }
                              : obj,
                          )
                        }
                      />
                      <CompactSlider
                        label="Magnitude |v|"
                        valueText={formatSIValue(selectedObject.magnitude, 'm')}
                        min={0}
                        max={MAX_VECTOR_MAGNITUDE_METERS}
                        step={0.1}
                        value={selectedObject.magnitude}
                        onChange={(magnitude) =>
                          handleUpdateSelected((obj) =>
                            obj.kind === 'vector' ? { ...obj, magnitude } : obj,
                          )
                        }
                      />
                      <CompactSlider
                        label="Angle θ₀"
                        valueText={formatSIValue(selectedObject.angle, 'rad')}
                        min={-180}
                        max={180}
                        step={5}
                        value={Math.round(radToDeg(selectedObject.angle))}
                        onChange={(deg) =>
                          handleUpdateSelected((obj) =>
                            obj.kind === 'vector' ? { ...obj, angle: degToRad(deg) } : obj,
                          )
                        }
                      />
                      <CompactSlider
                        label="Rotation ω"
                        valueText={formatSIValue(selectedObject.angularRate, 'rad/s')}
                        min={-180}
                        max={180}
                        step={5}
                        value={Math.round(radToDeg(selectedObject.angularRate))}
                        onChange={(degPerSec) =>
                          handleUpdateSelected((obj) =>
                            obj.kind === 'vector'
                              ? { ...obj, angularRate: degToRad(degPerSec) }
                              : obj,
                          )
                        }
                      />

                      <label className="check-row">
                        <input
                          type="checkbox"
                          checked={selectedObject.showProjections}
                          onChange={(event) => {
                            const showProjections = event.target.checked;
                            handleUpdateSelected((obj) =>
                              obj.kind === 'vector' ? { ...obj, showProjections } : obj,
                            );
                          }}
                        />
                        <span>Show projections</span>
                      </label>
                    </section>

                    <section className="sidebar-block">
                      <h2 className="sidebar-block__title">Readouts</h2>
                      {(() => {
                        const geom = getVectorGeometry(selectedObject);
                        const hue = ROLE_COLOR_VAR[selectedObject.role];
                        const sym = selectedObject.label.trim() || 'v';
                        return (
                          <>
                            <div className="equation-box">
                              <span style={{ color: hue }}>{sym}</span> = (|{sym}| cos θ, |{sym}| sin θ)
                            </div>
                            <dl className="readout-list">
                              <div className="readout-line">
                                <dt>
                                  <span style={{ color: hue }}>{sym}ₓ</span>
                                </dt>
                                <dd>{formatSIValue(geom.vector.x, 'm')}</dd>
                              </div>
                              <div className="readout-line">
                                <dt>
                                  <span style={{ color: hue }}>{sym}ᵧ</span>
                                </dt>
                                <dd>{formatSIValue(geom.vector.y, 'm')}</dd>
                              </div>
                              <div className="readout-line">
                                <dt>Angle θ</dt>
                                <dd>{formatSIValue(geom.effectiveAngleRadians, 'rad')}</dd>
                              </div>
                              <div className="readout-line">
                                <dt>Tip</dt>
                                <dd>
                                  ({formatNumber(geom.tip.x, 2)}, {formatNumber(geom.tip.y, 2)}) m
                                </dd>
                              </div>
                            </dl>
                          </>
                        );
                      })()}
                    </section>
                  </>
                )}

                {selectedObject.kind === 'body' && (
                  <section className="sidebar-block">
                    <CompactSlider
                      label="Position x"
                      valueText={formatSIValue(selectedObject.position.x, 'm')}
                      min={-6}
                      max={6}
                      step={0.1}
                      value={selectedObject.position.x}
                      onChange={(x) =>
                        handleUpdateSelected((obj) =>
                          obj.kind === 'body'
                            ? { ...obj, position: { ...obj.position, x } }
                            : obj,
                        )
                      }
                    />
                    <CompactSlider
                      label="Position y"
                      valueText={formatSIValue(selectedObject.position.y, 'm')}
                      min={-6}
                      max={6}
                      step={0.1}
                      value={selectedObject.position.y}
                      onChange={(y) =>
                        handleUpdateSelected((obj) =>
                          obj.kind === 'body'
                            ? { ...obj, position: { ...obj.position, y } }
                            : obj,
                        )
                      }
                    />
                    <CompactSlider
                      label="Radius r"
                      valueText={formatSIValue(selectedObject.radius, 'm')}
                      min={MIN_BODY_RADIUS_METERS}
                      max={MAX_BODY_RADIUS_METERS}
                      step={0.05}
                      value={selectedObject.radius}
                      onChange={(radius) =>
                        handleUpdateSelected((obj) =>
                          obj.kind === 'body' ? { ...obj, radius } : obj,
                        )
                      }
                    />
                    <div className="axis-row">
                      <span className="axis-row__name">Shape</span>
                      <div className="seg-inline">
                        {(['circle', 'box'] as readonly BodyShape[]).map((shape) => (
                          <button
                            key={shape}
                            type="button"
                            className={
                              selectedObject.shape === shape ? 'seg-btn seg-btn--active' : 'seg-btn'
                            }
                            onClick={() =>
                              handleUpdateSelected((obj) =>
                                obj.kind === 'body' ? { ...obj, shape } : obj,
                              )
                            }
                          >
                            {shape === 'circle' ? 'Circle' : 'Box'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                )}

                {selectedObject.kind === 'surface' && (
                  <section className="sidebar-block">
                    <CompactSlider
                      label="Center x"
                      valueText={formatSIValue(selectedObject.center.x, 'm')}
                      min={-6}
                      max={6}
                      step={0.1}
                      value={selectedObject.center.x}
                      onChange={(x) =>
                        handleUpdateSelected((obj) =>
                          obj.kind === 'surface'
                            ? { ...obj, center: { ...obj.center, x } }
                            : obj,
                        )
                      }
                    />
                    <CompactSlider
                      label="Center y"
                      valueText={formatSIValue(selectedObject.center.y, 'm')}
                      min={-6}
                      max={6}
                      step={0.1}
                      value={selectedObject.center.y}
                      onChange={(y) =>
                        handleUpdateSelected((obj) =>
                          obj.kind === 'surface'
                            ? { ...obj, center: { ...obj.center, y } }
                            : obj,
                        )
                      }
                    />
                    <CompactSlider
                      label="Length"
                      valueText={formatSIValue(selectedObject.length, 'm')}
                      min={MIN_SURFACE_LENGTH_METERS}
                      max={MAX_SURFACE_LENGTH_METERS}
                      step={0.2}
                      value={selectedObject.length}
                      onChange={(length) =>
                        handleUpdateSelected((obj) =>
                          obj.kind === 'surface' ? { ...obj, length } : obj,
                        )
                      }
                    />
                    <CompactSlider
                      label="Tilt angle"
                      valueText={formatSIValue(selectedObject.angle, 'rad')}
                      min={-90}
                      max={90}
                      step={5}
                      value={Math.round(radToDeg(selectedObject.angle))}
                      onChange={(deg) =>
                        handleUpdateSelected((obj) =>
                          obj.kind === 'surface' ? { ...obj, angle: degToRad(deg) } : obj,
                        )
                      }
                    />
                  </section>
                )}
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
