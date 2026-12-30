import { clamp, isFiniteNumber, vec2, wrapAngleRadians, type Vec2 } from '../../shared/math';
import type { Meters, Radians, Seconds } from '../core/engine';

/** Speed or velocity component in meters per second (m/s). */
export type MetersPerSecond = number;

/** Acceleration in meters per second squared (m/s^2). */
export type MetersPerSecondSquared = number;

/** Specific energy in joules per kilogram (J/kg). */
export type JoulesPerKilogram = number;

/** Standard Earth gravitational acceleration in m/s^2. */
export const STANDARD_GRAVITY_M_S2: MetersPerSecondSquared = 9.81;

/** Parameter bounds in SI units. */
export const MAX_INITIAL_SPEED_M_S: MetersPerSecond = 30;
export const MIN_INITIAL_X_METERS: Meters = -1000;
export const MAX_INITIAL_X_METERS: Meters = 1000;
export const MAX_INITIAL_HEIGHT_METERS: Meters = 1000;
export const MAX_GRAVITY_M_S2: MetersPerSecondSquared = 25;

/** Maximum stored samples for v(t), vx(t), vy(t) plots to bound memory. */
const MAX_HISTORY_SAMPLES = 2400;

/** Minimum time interval between stored plot samples in seconds (~60 Hz). */
const SAMPLE_INTERVAL_SECONDS: Seconds = 1 / 60;

/** Threshold below which gravity is treated as zero in impact-time root solving. */
const ZERO_GRAVITY_EPSILON = 1e-12;

export interface ProjectileParams {
  readonly initialSpeed: MetersPerSecond;
  readonly launchAngle: Radians;
  readonly initialX: Meters;
  readonly initialHeight: Meters;
  readonly gravity: MetersPerSecondSquared;
}

export interface ProjectileSample {
  readonly t: Seconds;
  readonly x: Meters;
  readonly y: Meters;
  readonly vx: MetersPerSecond;
  readonly vy: MetersPerSecond;
  readonly speed: MetersPerSecond;
}

export interface ProjectileState {
  readonly timeSeconds: Seconds;
  readonly position: Vec2;
  readonly velocity: Vec2;
  readonly landed: boolean;
  readonly lastSampleTime: Seconds;
  readonly history: readonly ProjectileSample[];
}

export interface ProjectileObservables {
  readonly timeSeconds: Seconds;
  readonly position: Vec2;
  readonly velocity: Vec2;
  readonly speed: MetersPerSecond;
  readonly velocityAngle: Radians;
  readonly specificKineticEnergy: JoulesPerKilogram;
  readonly specificPotentialEnergy: JoulesPerKilogram;
  readonly specificTotalEnergy: JoulesPerKilogram;
  readonly landed: boolean;
}

export interface ProjectileAnalyticalMetrics {
  readonly flightTimeSeconds: Seconds;
  readonly maxHeightMeters: Meters;
  readonly rangeMeters: Meters;
}

function sanitizeParams(params: ProjectileParams): ProjectileParams {
  return {
    initialSpeed: clamp(params.initialSpeed, 0, MAX_INITIAL_SPEED_M_S),
    launchAngle: clamp(params.launchAngle, -Math.PI / 2, Math.PI / 2),
    initialX: isFiniteNumber(params.initialX)
      ? clamp(params.initialX, MIN_INITIAL_X_METERS, MAX_INITIAL_X_METERS)
      : 0,
    initialHeight: clamp(params.initialHeight, 0, MAX_INITIAL_HEIGHT_METERS),
    gravity: clamp(params.gravity, 0, MAX_GRAVITY_M_S2),
  };
}

export function createDefaultProjectileParams(): ProjectileParams {
  return {
    initialSpeed: 12,
    launchAngle: Math.PI / 4,
    initialX: 0,
    initialHeight: 0,
    gravity: STANDARD_GRAVITY_M_S2,
  };
}

export function createInitialProjectileState(params: ProjectileParams): ProjectileState {
  const safe = sanitizeParams(params);
  const vx = safe.initialSpeed * Math.cos(safe.launchAngle);
  const vy = safe.initialSpeed * Math.sin(safe.launchAngle);
  const position = vec2(safe.initialX, safe.initialHeight);
  const velocity = vec2(vx, vy);
  const initialSample: ProjectileSample = {
    t: 0,
    x: position.x,
    y: position.y,
    vx,
    vy,
    speed: safe.initialSpeed,
  };

  return {
    timeSeconds: 0,
    position,
    velocity,
    landed: safe.initialHeight <= 0 && vy <= 0 && safe.initialSpeed === 0,
    lastSampleTime: 0,
    history: [initialSample],
  };
}

/**
 * Solves y + vy * t - 0.5 * g * t^2 = 0 for the smallest positive root t in [0, dt].
 */
function solveGroundImpactDt(
  y: Meters,
  vy: MetersPerSecond,
  g: MetersPerSecondSquared,
  dt: Seconds,
): Seconds {
  if (y <= 0) {
    return 0;
  }
  if (g <= ZERO_GRAVITY_EPSILON) {
    if (vy >= 0) {
      return dt;
    }
    return clamp(-y / vy, 0, dt);
  }
  const discriminant = Math.max(0, vy * vy + 2 * g * y);
  const tHit = (vy + Math.sqrt(discriminant)) / g;
  return clamp(tHit, 0, dt);
}

function appendSample(
  history: readonly ProjectileSample[],
  sample: ProjectileSample,
): readonly ProjectileSample[] {
  if (history.length < MAX_HISTORY_SAMPLES) {
    return [...history, sample];
  }
  return [...history.slice(1), sample];
}

/**
 * Advances projectile state by `dtSeconds` using Velocity Verlet (exact for constant g).
 */
export function stepProjectileState(
  state: ProjectileState,
  params: ProjectileParams,
  dtSeconds: Seconds,
): ProjectileState {
  if (state.landed || !isFiniteNumber(dtSeconds) || dtSeconds <= 0) {
    return state;
  }

  const safe = sanitizeParams(params);
  const g = safe.gravity;
  const vx = state.velocity.x;
  const vy = state.velocity.y;

  const nextX = state.position.x + vx * dtSeconds;
  const nextY = state.position.y + vy * dtSeconds - 0.5 * g * dtSeconds * dtSeconds;
  const nextVy = vy - g * dtSeconds;

  // Detect landing on ground plane y = 0 while moving downward
  if (nextY <= 0 && (state.position.y > 0 || nextVy <= 0)) {
    const dtHit = solveGroundImpactDt(state.position.y, vy, g, dtSeconds);
    const hitTime = state.timeSeconds + dtHit;
    const hitX = state.position.x + vx * dtHit;
    const hitVy = vy - g * dtHit;
    const hitSpeed = Math.hypot(vx, hitVy);
    const impactSample: ProjectileSample = {
      t: hitTime,
      x: hitX,
      y: 0,
      vx,
      vy: hitVy,
      speed: hitSpeed,
    };

    return {
      timeSeconds: hitTime,
      position: vec2(hitX, 0),
      velocity: vec2(vx, hitVy),
      landed: true,
      lastSampleTime: hitTime,
      history: appendSample(state.history, impactSample),
    };
  }

  const nextTime = state.timeSeconds + dtSeconds;
  const shouldRecord = nextTime - state.lastSampleTime >= SAMPLE_INTERVAL_SECONDS;
  const nextHistory = shouldRecord
    ? appendSample(state.history, {
        t: nextTime,
        x: nextX,
        y: nextY,
        vx,
        vy: nextVy,
        speed: Math.hypot(vx, nextVy),
      })
    : state.history;

  return {
    timeSeconds: nextTime,
    position: vec2(nextX, nextY),
    velocity: vec2(vx, nextVy),
    landed: false,
    lastSampleTime: shouldRecord ? nextTime : state.lastSampleTime,
    history: nextHistory,
  };
}

export function observeProjectile(
  state: ProjectileState,
  params: ProjectileParams,
): ProjectileObservables {
  const safe = sanitizeParams(params);
  const speed = Math.hypot(state.velocity.x, state.velocity.y);
  const velocityAngle = wrapAngleRadians(Math.atan2(state.velocity.y, state.velocity.x));
  const specificKineticEnergy = 0.5 * speed * speed;
  const specificPotentialEnergy = safe.gravity * state.position.y;

  return {
    timeSeconds: state.timeSeconds,
    position: state.position,
    velocity: state.velocity,
    speed,
    velocityAngle,
    specificKineticEnergy,
    specificPotentialEnergy,
    specificTotalEnergy: specificKineticEnergy + specificPotentialEnergy,
    landed: state.landed,
  };
}

/**
 * Computes closed-form flight time, apex height, and horizontal range for g > 0.
 * Returns null when g == 0 (unbounded uniform motion).
 */
export function computeAnalyticalMetrics(
  params: ProjectileParams,
): ProjectileAnalyticalMetrics | null {
  const safe = sanitizeParams(params);
  const g = safe.gravity;
  if (g <= ZERO_GRAVITY_EPSILON) {
    return null;
  }

  const vx = safe.initialSpeed * Math.cos(safe.launchAngle);
  const vy = safe.initialSpeed * Math.sin(safe.launchAngle);
  const y0 = safe.initialHeight;

  if (y0 <= 0 && vy <= 0) {
    return {
      flightTimeSeconds: 0,
      maxHeightMeters: 0,
      rangeMeters: 0,
    };
  }

  const flightTimeSeconds = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * y0))) / g;
  const maxHeightMeters = vy > 0 ? y0 + (vy * vy) / (2 * g) : y0;
  const rangeMeters = vx * flightTimeSeconds;

  return {
    flightTimeSeconds,
    maxHeightMeters,
    rangeMeters,
  };
}
