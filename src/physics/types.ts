import type { Vec2 } from '../shared/vec2';

/** Distance or position in meters (m). */
export type Meters = number;

/** Time interval or timestamp in seconds (s). */
export type Seconds = number;

/** Angle in radians (rad). */
export type Radians = number;

/** Angular rate in radians per second (rad/s). */
export type RadiansPerSecond = number;

/** Mass in kilograms (kg). */
export type Kilograms = number;

/** Force in newtons (N). */
export type Newtons = number;

/** Energy in joules (J). */
export type Joules = number;

/** Supported SI unit tags inside the pure physics layer. */
export type SIUnit = 'm' | 's' | 'rad' | 'rad/s' | 'kg' | 'N' | 'J' | '1';

export interface ParameterSpec<TKey extends string> {
  readonly key: TKey;
  readonly label: string;
  readonly unit: SIUnit;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultValue: number;
}

export type VectorKind = 'position' | 'velocity' | 'force' | 'generic';

export interface VectorOverlay {
  readonly id: string;
  readonly label: string;
  readonly origin: Vec2;
  readonly components: Vec2;
  readonly kind: VectorKind;
}

export interface ObservableReadout {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly unit: SIUnit;
}

export interface SimulationScene<
  TState,
  TParams extends Record<string, number>,
  TObservables,
> {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly parameters: readonly ParameterSpec<Extract<keyof TParams, string>>[];
  createDefaultParams(): TParams;
  createInitialState(params: TParams): TState;
  step(state: TState, params: TParams, dtSeconds: Seconds): TState;
  observe(state: TState, params: TParams): TObservables;
}
