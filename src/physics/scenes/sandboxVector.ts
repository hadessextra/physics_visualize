import { isFiniteNumber, wrapAngleRadians } from '../../shared/math';
import { addVec2, fromPolar, vec2, type Vec2 } from '../../shared/vec2';
import type {
  Meters,
  ObservableReadout,
  ParameterSpec,
  Radians,
  RadiansPerSecond,
  Seconds,
  SimulationScene,
  VectorOverlay,
} from '../types';

/**
 * Pure geometric demo scene (coordinate grid + configurable 2D vector).
 * Intentionally contains NO physical laws or constants — used to verify the
 * architecture (physics -> scene -> UI) before the first approved physics spec.
 */

export interface SandboxVectorParams extends Record<string, number> {
  readonly originX: Meters;
  readonly originY: Meters;
  readonly magnitude: Meters;
  readonly angle: Radians;
  readonly angularRate: RadiansPerSecond;
}

export interface SandboxVectorState {
  readonly timeSeconds: Seconds;
  readonly phaseRadians: Radians;
}

export interface SandboxVectorObservables {
  readonly timeSeconds: Seconds;
  readonly origin: Vec2;
  readonly vector: Vec2;
  readonly tip: Vec2;
  readonly effectiveAngleRadians: Radians;
  readonly magnitudeMeters: Meters;
  readonly vectors: readonly VectorOverlay[];
  readonly readouts: readonly ObservableReadout[];
}

/** 5-degree step expressed in SI radians (pi / 36 rad). */
const ANGLE_STEP_RADIANS: Radians = Math.PI / 36;

/** Default test vector angle in SI radians (pi / 6 rad = 30 deg). */
const DEFAULT_ANGLE_RADIANS: Radians = Math.PI / 6;

/** Default test vector length in meters. */
const DEFAULT_MAGNITUDE_METERS: Meters = 3;

const SANDBOX_PARAMETERS: readonly ParameterSpec<Extract<keyof SandboxVectorParams, string>>[] = [
  {
    key: 'originX',
    label: 'Начало x₀',
    unit: 'm',
    min: -5,
    max: 5,
    step: 0.1,
    defaultValue: 0,
  },
  {
    key: 'originY',
    label: 'Начало y₀',
    unit: 'm',
    min: -5,
    max: 5,
    step: 0.1,
    defaultValue: 0,
  },
  {
    key: 'magnitude',
    label: 'Длина вектора |v|',
    unit: 'm',
    min: 0,
    max: 6,
    step: 0.1,
    defaultValue: DEFAULT_MAGNITUDE_METERS,
  },
  {
    key: 'angle',
    label: 'Начальный угол θ₀',
    unit: 'rad',
    min: -Math.PI,
    max: Math.PI,
    step: ANGLE_STEP_RADIANS,
    defaultValue: DEFAULT_ANGLE_RADIANS,
  },
  {
    key: 'angularRate',
    label: 'Скорость вращения ω',
    unit: 'rad/s',
    min: -Math.PI,
    max: Math.PI,
    step: ANGLE_STEP_RADIANS,
    defaultValue: 0,
  },
];

export const SANDBOX_VECTOR_SCENE: SimulationScene<
  SandboxVectorState,
  SandboxVectorParams,
  SandboxVectorObservables
> = {
  id: 'sandbox-vector',
  title: 'Координатная сетка и тестовый вектор',
  subtitle: 'Геометрическая демо-сцена для проверки камеры, сетки и интерфейса (без физ. модели)',
  parameters: SANDBOX_PARAMETERS,

  createDefaultParams(): SandboxVectorParams {
    return {
      originX: 0,
      originY: 0,
      magnitude: DEFAULT_MAGNITUDE_METERS,
      angle: DEFAULT_ANGLE_RADIANS,
      angularRate: 0,
    };
  },

  createInitialState(): SandboxVectorState {
    return {
      timeSeconds: 0,
      phaseRadians: 0,
    };
  },

  step(
    state: SandboxVectorState,
    params: SandboxVectorParams,
    dtSeconds: Seconds,
  ): SandboxVectorState {
    if (!isFiniteNumber(dtSeconds) || dtSeconds <= 0) {
      return state;
    }

    const angularRate = isFiniteNumber(params.angularRate) ? params.angularRate : 0;
    return {
      timeSeconds: state.timeSeconds + dtSeconds,
      phaseRadians: wrapAngleRadians(state.phaseRadians + angularRate * dtSeconds),
    };
  },

  observe(
    state: SandboxVectorState,
    params: SandboxVectorParams,
  ): SandboxVectorObservables {
    const originX = isFiniteNumber(params.originX) ? params.originX : 0;
    const originY = isFiniteNumber(params.originY) ? params.originY : 0;
    const magnitudeMeters = isFiniteNumber(params.magnitude) ? Math.max(0, params.magnitude) : 0;
    const baseAngle = isFiniteNumber(params.angle) ? params.angle : 0;
    const effectiveAngleRadians = wrapAngleRadians(baseAngle + state.phaseRadians);

    const origin = vec2(originX, originY);
    const vector = fromPolar(magnitudeMeters, effectiveAngleRadians);
    const tip = addVec2(origin, vector);

    const vectors: readonly VectorOverlay[] = [
      {
        id: 'test-vector',
        label: 'v',
        origin,
        components: vector,
        kind: 'generic',
      },
    ];

    const readouts: readonly ObservableReadout[] = [
      { id: 'vx', label: 'Проекция vₓ', value: vector.x, unit: 'm' },
      { id: 'vy', label: 'Проекция vᵧ', value: vector.y, unit: 'm' },
      { id: 'magnitude', label: 'Модуль |v|', value: magnitudeMeters, unit: 'm' },
      { id: 'angle', label: 'Угол θ', value: effectiveAngleRadians, unit: 'rad' },
      { id: 'tipX', label: 'Конец x', value: tip.x, unit: 'm' },
      { id: 'tipY', label: 'Конец y', value: tip.y, unit: 'm' },
    ];

    return {
      timeSeconds: state.timeSeconds,
      origin,
      vector,
      tip,
      effectiveAngleRadians,
      magnitudeMeters,
      vectors,
      readouts,
    };
  },
};
