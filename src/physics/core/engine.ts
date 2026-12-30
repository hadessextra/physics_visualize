import { isFiniteNumber } from '../../shared/math';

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
export type SIUnit = 'm' | 's' | 'rad' | 'rad/s' | 'm/s' | 'm/s2' | 'kg' | 'N' | 'J' | 'J/kg' | '1';

/** Fixed simulation timestep in seconds (120 Hz). */
export const DEFAULT_FIXED_DT_SECONDS: Seconds = 1 / 120;

/** Upper bound on raw animation-frame delta in seconds to guard against inactive tab spikes. */
export const MAX_FRAME_DT_SECONDS: Seconds = 0.05;

/** Maximum number of fixed simulation substeps executed in a single display frame. */
export const MAX_SUBSTEPS_PER_FRAME = 10;

/** Relative floating-point tolerance when comparing accumulator against fixedDt. */
const ACCUMULATOR_REL_EPSILON = 1e-9;

export interface FixedTimestepInput<TState> {
  readonly state: TState;
  readonly accumulatorSeconds: Seconds;
  readonly rawFrameDtSeconds: Seconds;
  readonly fixedDtSeconds?: Seconds;
  readonly timeScale?: number;
  readonly maxFrameDtSeconds?: Seconds;
  readonly maxSubsteps?: number;
  readonly stepFn: (state: TState, dtSeconds: Seconds) => TState;
}

export interface FixedTimestepResult<TState> {
  readonly state: TState;
  readonly accumulatorSeconds: Seconds;
  readonly stepsExecuted: number;
}

/**
 * Advances simulation state with a fixed timestep decoupled from display FPS.
 * Guards against negative/non-finite deltas and large frame spikes.
 */
export function advanceFixedTimestep<TState>(
  input: FixedTimestepInput<TState>,
): FixedTimestepResult<TState> {
  const fixedDt = input.fixedDtSeconds ?? DEFAULT_FIXED_DT_SECONDS;
  const timeScale = input.timeScale ?? 1;
  const maxFrameDt = input.maxFrameDtSeconds ?? MAX_FRAME_DT_SECONDS;
  const maxSubsteps = input.maxSubsteps ?? MAX_SUBSTEPS_PER_FRAME;
  const safeAccumulator =
    isFiniteNumber(input.accumulatorSeconds) && input.accumulatorSeconds >= 0
      ? input.accumulatorSeconds
      : 0;

  if (
    !isFiniteNumber(input.rawFrameDtSeconds) ||
    input.rawFrameDtSeconds <= 0 ||
    !isFiniteNumber(fixedDt) ||
    fixedDt <= 0 ||
    !isFiniteNumber(timeScale) ||
    timeScale <= 0 ||
    !isFiniteNumber(maxFrameDt) ||
    maxFrameDt <= 0 ||
    maxSubsteps <= 0
  ) {
    return {
      state: input.state,
      accumulatorSeconds: safeAccumulator,
      stepsExecuted: 0,
    };
  }

  const clampedFrameDt = Math.min(input.rawFrameDtSeconds, maxFrameDt);
  let accumulator = safeAccumulator + clampedFrameDt * timeScale;
  let state = input.state;
  let stepsExecuted = 0;

  const stepTolerance = fixedDt * ACCUMULATOR_REL_EPSILON;
  while (accumulator + stepTolerance >= fixedDt && stepsExecuted < maxSubsteps) {
    state = input.stepFn(state, fixedDt);
    accumulator = Math.max(0, accumulator - fixedDt);
    stepsExecuted += 1;
  }

  // Drop excess remainder if we hit the substep cap so the simulation never spirals.
  if (stepsExecuted >= maxSubsteps && accumulator >= fixedDt) {
    accumulator = accumulator % fixedDt;
  }

  return {
    state,
    accumulatorSeconds: accumulator,
    stepsExecuted,
  };
}