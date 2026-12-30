import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { advanceFixedTimestep, DEFAULT_FIXED_DT_SECONDS } from '../physics/core/engine';
import {
  computeAnalyticalMetrics,
  createDefaultProjectileParams,
  createInitialProjectileState,
  MAX_GRAVITY_M_S2,
  MAX_INITIAL_SPEED_M_S,
  observeProjectile,
  STANDARD_GRAVITY_M_S2,
  stepProjectileState,
  type ProjectileParams,
  type ProjectileState,
} from '../physics/kinematics/projectile';
import {
  ballPositionFromScreen,
  createProjectileViewport,
  hitTestProjectileHandle,
  launchVelocityFromTipScreen,
  renderProjectileCanvas,
} from '../scene/projectileRenderer';
import {
  panViewportByScreenDelta,
  ROLE_COLORS,
  screenToWorld,
  zoomViewportAtScreenPoint,
  type ViewportState,
} from '../scene/viewport';
import { degToRad, formatNumber, radToDeg, vec2, type Vec2 } from '../shared/math';
import { CompactSlider, PlaybackBar } from './controls';
import { TimeSeriesPlot, type TimeSeriesPoint } from './TimeSeriesPlot';
import { formatSIValue } from './units';

const MILLISECONDS_PER_SECOND = 1000;
const WHEEL_ZOOM_STEP = 1.12;
const SLIDER_MIN_X_METERS = -20;
const SLIDER_MAX_X_METERS = 20;
const SLIDER_MAX_HEIGHT_METERS = 20;

type DragMode = 'none' | 'ball' | 'velocity-tip' | 'pan';
type HoverTarget = 'none' | 'ball' | 'velocity-tip';

const GRAVITY_PRESETS: readonly { readonly label: string; readonly g: number }[] = [
  { label: 'Earth', g: STANDARD_GRAVITY_M_S2 },
  { label: 'Moon', g: 1.62 },
  { label: 'Mars', g: 3.72 },
  { label: '0g', g: 0 },
];

interface ProjectilePageProps {
  readonly leftOpen: boolean;
  readonly rightOpen: boolean;
}

export function ProjectilePage({ leftOpen, rightOpen }: ProjectilePageProps) {
  const [params, setParams] = useState<ProjectileParams>(() => createDefaultProjectileParams());
  const [simState, setSimState] = useState<ProjectileState>(() =>
    createInitialProjectileState(createDefaultProjectileParams()),
  );
  const [isRunning, setIsRunning] = useState(false);

  const [showGrid, setShowGrid] = useState(false);
  const [showComponents, setShowComponents] = useState(true);
  const [showGravity, setShowGravity] = useState(true);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPointerRef = useRef<Vec2 | null>(null);
  const dragModeRef = useRef<DragMode>('none');
  const accumulatorRef = useRef(0);
  const lastFrameMsRef = useRef<number | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [viewport, setViewport] = useState<ViewportState>(() => createProjectileViewport(800, 600));
  const [pointerWorld, setPointerWorld] = useState<Vec2 | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverTarget, setHoverTarget] = useState<HoverTarget>('none');

  const canDragLaunchHandle = !isRunning && simState.timeSeconds === 0;

  // Fixed-timestep simulation loop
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

      setSimState((prev) => {
        const result = advanceFixedTimestep({
          state: prev,
          accumulatorSeconds: accumulatorRef.current,
          rawFrameDtSeconds,
          fixedDtSeconds: DEFAULT_FIXED_DT_SECONDS,
          stepFn: (s, dt) => stepProjectileState(s, paramsRef.current, dt),
        });
        accumulatorRef.current = result.accumulatorSeconds;
        if (result.state.landed) {
          setIsRunning(false);
        }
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

  // Spacebar shortcut for Play/Pause
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
        return;
      }
      event.preventDefault();
      setIsRunning((running) => !running);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // ResizeObserver for canvas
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

  // Render projectile canvas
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
    renderProjectileCanvas(ctx, viewport, simState, params, {
      showGrid,
      showComponents,
      showGravity,
      canDragLaunchHandle,
      isHoveringBall: !isRunning && (hoverTarget === 'ball' || dragModeRef.current === 'ball'),
    });
  }, [
    viewport,
    simState,
    params,
    showGrid,
    showComponents,
    showGravity,
    canDragLaunchHandle,
    isRunning,
    hoverTarget,
  ]);

  const updateLaunchParams = useCallback((patch: Partial<ProjectileParams>) => {
    setIsRunning(false);
    accumulatorRef.current = 0;
    setParams((prev) => {
      const next = { ...prev, ...patch };
      setSimState(createInitialProjectileState(next));
      return next;
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    setSimState((prev) => {
      if (prev.landed) {
        accumulatorRef.current = 0;
        return createInitialProjectileState(paramsRef.current);
      }
      return prev;
    });
    setIsRunning((running) => !running);
  }, []);

  const handleStepOnce = useCallback(() => {
    setSimState((prev) => stepProjectileState(prev, paramsRef.current, DEFAULT_FIXED_DT_SECONDS));
  }, []);

  const handleReset = useCallback(() => {
    setIsRunning(false);
    accumulatorRef.current = 0;
    setSimState(createInitialProjectileState(paramsRef.current));
  }, []);

  const handleCenterView = useCallback(() => {
    setViewport((prev) => createProjectileViewport(prev.widthPx, prev.heightPx));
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

    if (!isRunning) {
      const hit = hitTestProjectileHandle(viewport, simState, point, canDragLaunchHandle);
      if (hit === 'ball') {
        dragModeRef.current = 'ball';
        return;
      }
      if (hit === 'velocity-tip') {
        dragModeRef.current = 'velocity-tip';
        return;
      }
    }
    dragModeRef.current = 'pan';
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) return;

    if (dragModeRef.current === 'ball') {
      const nextPos = ballPositionFromScreen(viewport, point);
      updateLaunchParams(nextPos);
      setPointerWorld(screenToWorld(viewport, point));
      lastPointerRef.current = point;
      return;
    }

    if (dragModeRef.current === 'velocity-tip') {
      const nextVel = launchVelocityFromTipScreen(viewport, simState.position, point);
      updateLaunchParams(nextVel);
      setPointerWorld(screenToWorld(viewport, point));
      lastPointerRef.current = point;
      return;
    }

    if (dragModeRef.current === 'pan' && lastPointerRef.current) {
      const prev = lastPointerRef.current;
      lastPointerRef.current = point;
      setViewport((vp) => {
        const next = panViewportByScreenDelta(vp, prev, point);
        setPointerWorld(screenToWorld(next, point));
        return next;
      });
      return;
    }

    setPointerWorld(screenToWorld(viewport, point));
    if (!isRunning) {
      const hit = hitTestProjectileHandle(viewport, simState, point, canDragLaunchHandle);
      setHoverTarget(hit ?? 'none');
    } else if (hoverTarget !== 'none') {
      setHoverTarget('none');
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    lastPointerRef.current = null;
    dragModeRef.current = 'none';
    setIsDragging(false);
  };

  const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) return;
    const factor = event.deltaY < 0 ? WHEEL_ZOOM_STEP : 1 / WHEEL_ZOOM_STEP;
    setViewport((prev) => zoomViewportAtScreenPoint(prev, point, factor));
  };

  const observables = useMemo(() => observeProjectile(simState, params), [simState, params]);
  const analytical = useMemo(() => computeAnalyticalMetrics(params), [params]);

  const speedSeries: readonly TimeSeriesPoint[] = useMemo(
    () => simState.history.map((s) => ({ t: s.t, value: s.speed })),
    [simState.history],
  );
  const vxSeries: readonly TimeSeriesPoint[] = useMemo(
    () => simState.history.map((s) => ({ t: s.t, value: s.vx })),
    [simState.history],
  );
  const vySeries: readonly TimeSeriesPoint[] = useMemo(
    () => simState.history.map((s) => ({ t: s.t, value: s.vy })),
    [simState.history],
  );

  const launchAngleDeg = Math.round(radToDeg(params.launchAngle));
  const timeSpanHint = analytical ? Math.max(1.5, analytical.flightTimeSeconds * 1.05) : 3;

  return (
    <div className="workspace">
      {leftOpen && (
        <aside className="sidebar sidebar--left" aria-label="Projectile launch parameters">
          <section className="sidebar-block">
            <h2 className="sidebar-block__title">Initial Conditions</h2>
            <CompactSlider
              label="Speed v₀"
              valueText={formatSIValue(params.initialSpeed, 'm/s')}
              min={0}
              max={MAX_INITIAL_SPEED_M_S}
              step={0.5}
              value={params.initialSpeed}
              onChange={(initialSpeed) => updateLaunchParams({ initialSpeed })}
            />
            <CompactSlider
              label="Angle θ₀"
              valueText={`${launchAngleDeg} °`}
              min={-90}
              max={90}
              step={1}
              value={launchAngleDeg}
              onChange={(deg) => updateLaunchParams({ launchAngle: degToRad(deg) })}
            />
            <CompactSlider
              label="Start x₀"
              valueText={formatSIValue(params.initialX, 'm')}
              min={SLIDER_MIN_X_METERS}
              max={SLIDER_MAX_X_METERS}
              step={0.5}
              value={Math.max(SLIDER_MIN_X_METERS, Math.min(SLIDER_MAX_X_METERS, params.initialX))}
              onChange={(initialX) => updateLaunchParams({ initialX })}
            />
            <CompactSlider
              label="Height y₀"
              valueText={formatSIValue(params.initialHeight, 'm')}
              min={0}
              max={SLIDER_MAX_HEIGHT_METERS}
              step={0.5}
              value={Math.min(SLIDER_MAX_HEIGHT_METERS, params.initialHeight)}
              onChange={(initialHeight) => updateLaunchParams({ initialHeight })}
            />
          </section>

          <section className="sidebar-block">
            <h2 className="sidebar-block__title">Gravity</h2>
            <CompactSlider
              label="Gravity g"
              valueText={formatSIValue(params.gravity, 'm/s2')}
              min={0}
              max={MAX_GRAVITY_M_S2}
              step={0.1}
              value={params.gravity}
              onChange={(gravity) => updateLaunchParams({ gravity })}
            />
            <div className="preset-row">
              {GRAVITY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={
                    Math.abs(params.gravity - preset.g) < 0.05
                      ? 'mini-btn mini-btn--active'
                      : 'mini-btn'
                  }
                  onClick={() => updateLaunchParams({ gravity: preset.g })}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          <section className="sidebar-block">
            <h2 className="sidebar-block__title">Display</h2>
            <label className="check-row">
              <input
                type="checkbox"
                checked={showComponents}
                onChange={(event) => setShowComponents(event.target.checked)}
              />
              <span>Velocity projections (vₓ, vᵧ)</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={showGravity}
                onChange={(event) => setShowGravity(event.target.checked)}
              />
              <span>Gravity vector (g)</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={showGrid}
                onChange={(event) => setShowGrid(event.target.checked)}
              />
              <span>Coordinate grid</span>
            </label>
          </section>

          <section className="sidebar-block sidebar-block--grow">
            <h2 className="sidebar-block__title">Live State</h2>
            <dl className="readout-list">
              <div className="readout-line">
                <dt>Position (x, y)</dt>
                <dd>
                  ({formatNumber(observables.position.x, 2)}, {formatNumber(observables.position.y, 2)}) m
                </dd>
              </div>
              <div className="readout-line">
                <dt style={{ color: ROLE_COLORS.velocity }}>Speed |v|</dt>
                <dd>{formatSIValue(observables.speed, 'm/s')}</dd>
              </div>
              <div className="readout-line">
                <dt>Angle θ</dt>
                <dd>{formatSIValue(observables.velocityAngle, 'rad')}</dd>
              </div>
              <div className="readout-line">
                <dt>Energy e = ½v²+gy</dt>
                <dd>{formatSIValue(observables.specificTotalEnergy, 'J/kg')}</dd>
              </div>
              {analytical && (
                <>
                  <div className="readout-line">
                    <dt>Max height H</dt>
                    <dd>{formatSIValue(analytical.maxHeightMeters, 'm')}</dd>
                  </div>
                  <div className="readout-line">
                    <dt>Range R</dt>
                    <dd>{formatSIValue(analytical.rangeMeters, 'm')}</dd>
                  </div>
                  <div className="readout-line">
                    <dt>Flight time T</dt>
                    <dd>{formatNumber(analytical.flightTimeSeconds, 2)} s</dd>
                  </div>
                </>
              )}
            </dl>
          </section>
        </aside>
      )}

      <main className="stage-column">
        <div ref={containerRef} className="canvas-stage">
          <canvas
            ref={canvasRef}
            className={
              isDragging
                ? 'canvas-el canvas-el--dragging'
                : hoverTarget !== 'none'
                  ? 'canvas-el canvas-el--grabbable'
                  : 'canvas-el'
            }
            style={{ width: `${viewport.widthPx}px`, height: `${viewport.heightPx}px` }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              if (!lastPointerRef.current) {
                setPointerWorld(null);
                setHoverTarget('none');
              }
            }}
            onWheel={handleWheel}
            onDoubleClick={handleCenterView}
          />

          <div className="canvas-hud" aria-live="off">
            <span>SCALE: {Math.round(viewport.pixelsPerMeter)} px/m</span>
            {pointerWorld ? (
              <span>
                CURSOR: ({formatNumber(pointerWorld.x, 2)}, {formatNumber(pointerWorld.y, 2)}) m
              </span>
            ) : !isRunning ? (
              <span>DRAG BALL TO MOVE · DRAG ARROW TIP TO AIM · SPACE: PLAY</span>
            ) : (
              <span>SCROLL: ZOOM · DBL-CLICK: CENTER</span>
            )}
          </div>
        </div>

        <PlaybackBar
          isRunning={isRunning}
          timeSeconds={simState.timeSeconds}
          playLabel={simState.landed ? 'Launch' : 'Play'}
          canStep={!simState.landed}
          onTogglePlay={handleTogglePlay}
          onStepOnce={handleStepOnce}
          onReset={handleReset}
          onCenterView={handleCenterView}
        />
      </main>

      {rightOpen && (
        <aside className="sidebar sidebar--plots" aria-label="Velocity time-series plots">
          <div className="plots-stack">
            <TimeSeriesPlot
              symbol="v(t)"
              equation="√(vₓ² + vᵧ²)"
              unit="m/s"
              color={ROLE_COLORS.velocity}
              currentValue={observables.speed}
              samples={speedSeries}
              minTimeSpan={timeSpanHint}
              yMinFloor={0}
            />
            <TimeSeriesPlot
              symbol="vₓ(t)"
              equation="v₀ cos θ₀"
              unit="m/s"
              color={ROLE_COLORS.default}
              currentValue={observables.velocity.x}
              samples={vxSeries}
              minTimeSpan={timeSpanHint}
              yMinFloor={0}
            />
            <TimeSeriesPlot
              symbol="vᵧ(t)"
              equation="v₀ sin θ₀ − g·t"
              unit="m/s"
              color={ROLE_COLORS.accent}
              currentValue={observables.velocity.y}
              samples={vySeries}
              minTimeSpan={timeSpanHint}
            />
          </div>
        </aside>
      )}
    </div>
  );
}
