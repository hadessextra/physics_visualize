import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSceneById, SCENE_REGISTRY, type RegisteredSceneId } from '../physics/registry';
import type { SandboxVectorParams, SandboxVectorState } from '../physics/scenes/sandboxVector';
import { advanceFixedTimestep, DEFAULT_FIXED_DT_SECONDS } from '../physics/stepper';
import { ParameterControls } from './ParameterControls';
import { PlaybackBar } from './PlaybackBar';
import { formatSIValue } from './units';
import { ViewportCanvas } from './ViewportCanvas';

/** Number of milliseconds in one second (ms / s). */
const MILLISECONDS_PER_SECOND = 1000;

export function App() {
  const [sceneId, setSceneId] = useState<RegisteredSceneId>(SCENE_REGISTRY[0].id);
  const scene = useMemo(() => getSceneById(sceneId), [sceneId]);

  const [params, setParams] = useState<SandboxVectorParams>(() => scene.createDefaultParams());
  const [simState, setSimState] = useState<SandboxVectorState>(() =>
    scene.createInitialState(scene.createDefaultParams()),
  );
  const [isRunning, setIsRunning] = useState(false);
  const [resetViewSignal, setResetViewSignal] = useState(0);

  const paramsRef = useRef(params);
  paramsRef.current = params;

  const accumulatorRef = useRef(0);
  const lastFrameMsRef = useRef<number | null>(null);

  // Fixed-timestep simulation loop decoupled from display FPS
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
          stepFn: (s, dt) => scene.step(s, paramsRef.current, dt),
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
  }, [isRunning, scene]);

  const observables = useMemo(() => scene.observe(simState, params), [scene, simState, params]);

  const handleParamChange = useCallback(
    <TKey extends Extract<keyof SandboxVectorParams, string>>(key: TKey, siValue: number) => {
      setParams((prev) => ({ ...prev, [key]: siValue }));
    },
    [],
  );

  const handleResetParams = useCallback(() => {
    setParams(scene.createDefaultParams());
  }, [scene]);

  const handleResetSimulation = useCallback(() => {
    setIsRunning(false);
    accumulatorRef.current = 0;
    setSimState(scene.createInitialState(paramsRef.current));
  }, [scene]);

  const handleStepOnce = useCallback(() => {
    setSimState((prev) => scene.step(prev, paramsRef.current, DEFAULT_FIXED_DT_SECONDS));
  }, [scene]);

  const handleResetView = useCallback(() => {
    setResetViewSignal((count) => count + 1);
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <h1 className="app-header__title">Physics Visualize</h1>
          <span className="app-header__badge">Демо-режим (без физ. модели)</span>
        </div>

        <label className="scene-picker">
          <span className="scene-picker__label">Сцена</span>
          <select
            className="scene-picker__select"
            value={sceneId}
            onChange={(event) => setSceneId(event.target.value as RegisteredSceneId)}
          >
            {SCENE_REGISTRY.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.title}
              </option>
            ))}
          </select>
        </label>
      </header>

      <main className="app-main">
        <section className="stage-column">
          <ViewportCanvas observables={observables} resetViewSignal={resetViewSignal} />
          <PlaybackBar
            isRunning={isRunning}
            timeSeconds={observables.timeSeconds}
            onTogglePlay={() => setIsRunning((running) => !running)}
            onStepOnce={handleStepOnce}
            onResetSimulation={handleResetSimulation}
            onResetView={handleResetView}
          />
        </section>

        <aside className="controls-column" aria-label="Панель параметров и показаний">
          <section className="panel-section panel-section--intro">
            <h2 className="panel-section__title">{scene.title}</h2>
            <p className="panel-section__subtitle">{scene.subtitle}</p>
          </section>

          <ParameterControls
            parameters={scene.parameters}
            values={params}
            onChange={handleParamChange}
            onResetParams={handleResetParams}
          />

          <section className="panel-section">
            <div className="panel-section__header">
              <h2 className="panel-section__title">Наблюдаемые величины</h2>
            </div>
            <dl className="readout-grid">
              {observables.readouts.map((item) => (
                <div key={item.id} className="readout-card">
                  <dt className="readout-card__label">{item.label}</dt>
                  <dd className="readout-card__value">{formatSIValue(item.value, item.unit)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </main>
    </div>
  );
}
