import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { advanceFixedTimestep, DEFAULT_FIXED_DT_SECONDS } from '../physics/core/engine';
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
} from '../physics/core/sandboxScene';
import { hitTestObject, renderSandboxCanvas } from '../scene/sandboxRenderer';
import {
  createDefaultViewport,
  DEFAULT_AXIS_CONFIG,
  panViewportByScreenDelta,
  screenToWorld,
  zoomViewportAtScreenPoint,
  type AxisConfig,
  type CanvasMode,
  type ViewportState,
} from '../scene/viewport';
import { degToRad, formatNumber, radToDeg, vec2, type Vec2 } from '../shared/math';
import { CompactSlider, PlaybackBar } from './controls';
import { formatSIValue } from './units';

const MILLISECONDS_PER_SECOND = 1000;
const WHEEL_ZOOM_STEP = 1.12;

const CANVAS_MODE_OPTIONS: readonly { readonly id: CanvasMode; readonly label: string }[] = [
  { id: 'blank', label: 'Blank' },
  { id: 'axes', label: 'Axes' },
  { id: 'grid', label: 'Grid' },
  { id: 'axis1d', label: '1D Axis' },
];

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

const AXIS_ANGLE_PRESETS_DEG = [0, 30, 45] as const;

interface SandboxPageProps {
  readonly leftOpen: boolean;
  readonly rightOpen: boolean;
  readonly onEnsureRightOpen: () => void;
}

export function SandboxPage({ leftOpen, rightOpen, onEnsureRightOpen }: SandboxPageProps) {
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('axes');
  const [axis, setAxis] = useState<AxisConfig>(DEFAULT_AXIS_CONFIG);
  const [sandbox, setSandbox] = useState<SandboxState>(() => createInitialSandboxState());
  const [selectedId, setSelectedId] = useState<string | null>('obj-1');
  const [isRunning, setIsRunning] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPointerRef = useRef<Vec2 | null>(null);
  const draggedObjectIdRef = useRef<string | null>(null);
  const accumulatorRef = useRef(0);
  const lastFrameMsRef = useRef<number | null>(null);

  const [viewport, setViewport] = useState<ViewportState>(() =>
    createDefaultViewport(800, 600, DEFAULT_AXIS_CONFIG),
  );
  const [pointerWorld, setPointerWorld] = useState<Vec2 | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    setViewport((prev) => ({ ...prev, axis }));
  }, [axis]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const widthPx = Math.max(1, Math.floor(rect.width));
      const heightPx = Math.max(1, Math.floor(rect.height));
      setViewport((prev) =>
        prev.widthPx === widthPx && prev.heightPx === heightPx
          ? prev
          : { ...prev, widthPx, heightPx },
      );
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const backingW = Math.max(1, Math.round(viewport.widthPx * dpr));
    const backingH = Math.max(1, Math.round(viewport.heightPx * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderSandboxCanvas(ctx, viewport, canvasMode, sandbox.objects, selectedId);
  }, [viewport, canvasMode, sandbox.objects, selectedId]);

  const selectedObject: SceneObject | null = useMemo(
    () => sandbox.objects.find((item) => item.id === selectedId) ?? null,
    [sandbox.objects, selectedId],
  );

  const handleAddObject = useCallback(
    (kind: SceneObjectKind) => {
      setSandbox((prev) => {
        const { state, createdId } = addSandboxObject(prev, kind);
        setSelectedId(createdId);
        onEnsureRightOpen();
        return state;
      });
    },
    [onEnsureRightOpen],
  );

  const handleRemoveObject = useCallback((id: string) => {
    setSandbox((prev) => removeSandboxObject(prev, id));
    setSelectedId((current) => (current === id ? null : current));
  }, []);

  const handleUpdateSelected = useCallback(
    (updater: (obj: SceneObject) => SceneObject) => {
      if (!selectedId) return;
      setSandbox((prev) => updateSandboxObject(prev, selectedId, updater));
    },
    [selectedId],
  );

  const handleResetClock = useCallback(() => {
    setIsRunning(false);
    accumulatorRef.current = 0;
    setSandbox((prev) => resetSandboxClock(prev));
  }, []);

  const handleCenterView = useCallback(() => {
    setViewport((prev) => createDefaultViewport(prev.widthPx, prev.heightPx, prev.axis));
  }, []);

  const getLocalPoint = (clientX: number, clientY: number): Vec2 | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return vec2(clientX - rect.left, clientY - rect.top);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    lastPointerRef.current = point;
    setIsDragging(true);

    const hitId = hitTestObject(viewport, sandbox.objects, point);
    if (hitId) {
      draggedObjectIdRef.current = hitId;
      setSelectedId(hitId);
    } else {
      draggedObjectIdRef.current = null;
      setSelectedId(null);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) return;

    if (draggedObjectIdRef.current) {
      const worldPos = screenToWorld(viewport, point);
      setPointerWorld(worldPos);
      setSandbox((prev) => moveSandboxObject(prev, draggedObjectIdRef.current ?? '', worldPos));
      lastPointerRef.current = point;
      return;
    }

    if (lastPointerRef.current) {
      const prevPoint = lastPointerRef.current;
      lastPointerRef.current = point;
      setViewport((vp) => {
        const next = panViewportByScreenDelta(vp, prevPoint, point);
        setPointerWorld(screenToWorld(next, point));
        return next;
      });
      return;
    }

    setPointerWorld(screenToWorld(viewport, point));
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    lastPointerRef.current = null;
    draggedObjectIdRef.current = null;
    setIsDragging(false);
  };

  const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) return;
    const factor = event.deltaY < 0 ? WHEEL_ZOOM_STEP : 1 / WHEEL_ZOOM_STEP;
    setViewport((prev) => zoomViewportAtScreenPoint(prev, point, factor));
  };

  const axisAngleDeg = Math.round(radToDeg(axis.rotationRadians));

  return (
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
                onChange={(deg) => setAxis((prev) => ({ ...prev, rotationRadians: degToRad(deg) }))}
              />

              <div className="preset-row">
                {AXIS_ANGLE_PRESETS_DEG.map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    className={axisAngleDeg === deg ? 'mini-btn mini-btn--active' : 'mini-btn'}
                    onClick={() => setAxis((prev) => ({ ...prev, rotationRadians: degToRad(deg) }))}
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
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setSandbox((prev) => clearSandboxObjects(prev));
                    setSelectedId(null);
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="add-row">
              <button type="button" className="mini-btn" onClick={() => handleAddObject('vector')}>
                + Vector
              </button>
              <button type="button" className="mini-btn" onClick={() => handleAddObject('body')}>
                + Body
              </button>
              <button type="button" className="mini-btn" onClick={() => handleAddObject('surface')}>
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
                      obj.id === selectedId ? 'object-item object-item--selected' : 'object-item'
                    }
                  >
                    <button
                      type="button"
                      className="object-item__select"
                      onClick={() => {
                        setSelectedId(obj.id);
                        onEnsureRightOpen();
                      }}
                    >
                      <span className="object-item__name">{obj.label || 'Untitled'}</span>
                      <span className="object-item__kind">{OBJECT_KIND_LABELS[obj.kind]}</span>
                    </button>
                    <button
                      type="button"
                      className="object-item__remove"
                      aria-label={`Delete ${obj.label}`}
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
        <div ref={containerRef} className="canvas-stage">
          <canvas
            ref={canvasRef}
            className={isDragging ? 'canvas-el canvas-el--dragging' : 'canvas-el'}
            style={{ width: `${viewport.widthPx}px`, height: `${viewport.heightPx}px` }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              if (!lastPointerRef.current) setPointerWorld(null);
            }}
            onWheel={handleWheel}
            onDoubleClick={handleCenterView}
          />
          <div className="canvas-hud" aria-live="off">
            <span>SCALE: {Math.round(viewport.pixelsPerMeter)} px/m</span>
            {canvasMode !== 'blank' && pointerWorld ? (
              <span>
                CURSOR: ({formatNumber(pointerWorld.x, 2)}, {formatNumber(pointerWorld.y, 2)}) m
              </span>
            ) : (
              <span>SCROLL: ZOOM · DBL-CLICK: CENTER</span>
            )}
          </div>
        </div>

        <PlaybackBar
          isRunning={isRunning}
          timeSeconds={sandbox.timeSeconds}
          onTogglePlay={() => setIsRunning((running) => !running)}
          onStepOnce={() => setSandbox((prev) => stepSandboxState(prev, DEFAULT_FIXED_DT_SECONDS))}
          onReset={handleResetClock}
          onCenterView={handleCenterView}
        />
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
                  <h2 className="sidebar-block__title">{OBJECT_KIND_LABELS[selectedObject.kind]}</h2>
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
                          obj.kind === 'vector' ? { ...obj, origin: { ...obj.origin, x } } : obj,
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
                          obj.kind === 'vector' ? { ...obj, origin: { ...obj.origin, y } } : obj,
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
                              <dt style={{ color: hue }}>{sym}ₓ</dt>
                              <dd>{formatSIValue(geom.vector.x, 'm')}</dd>
                            </div>
                            <div className="readout-line">
                              <dt style={{ color: hue }}>{sym}ᵧ</dt>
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
                        obj.kind === 'body' ? { ...obj, position: { ...obj.position, x } } : obj,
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
                        obj.kind === 'body' ? { ...obj, position: { ...obj.position, y } } : obj,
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
                        obj.kind === 'surface' ? { ...obj, center: { ...obj.center, x } } : obj,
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
                        obj.kind === 'surface' ? { ...obj, center: { ...obj.center, y } } : obj,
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
  );
}
