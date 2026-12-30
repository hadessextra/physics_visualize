import { describe, expect, it } from 'vitest';
import { DEFAULT_FIXED_DT_SECONDS } from '../src/physics/core/engine';
import {
  computeAnalyticalMetrics,
  createDefaultProjectileParams,
  createInitialProjectileState,
  observeProjectile,
  STANDARD_GRAVITY_M_S2,
  stepProjectileState,
  type ProjectileParams,
} from '../src/physics/kinematics/projectile';
import {
  ballPositionFromScreen,
  createProjectileViewport,
  isOverProjectileBall,
} from '../src/scene/projectileRenderer';
import { worldToScreen } from '../src/scene/viewport';
import { degToRad, vec2 } from '../src/shared/math';

function simulateUntilLanded(params: ProjectileParams, maxSteps = 5000) {
  let state = createInitialProjectileState(params);
  let maxObservedY = state.position.y;
  const initialObs = observeProjectile(state, params);
  let maxEnergyDrift = 0;
  let maxVxDrift = 0;

  for (let i = 0; i < maxSteps && !state.landed; i += 1) {
    state = stepProjectileState(state, params, DEFAULT_FIXED_DT_SECONDS);
    const obs = observeProjectile(state, params);
    if (obs.position.y > maxObservedY) maxObservedY = obs.position.y;
    const energyDrift = Math.abs(obs.specificTotalEnergy - initialObs.specificTotalEnergy);
    const vxDrift = Math.abs(obs.velocity.x - initialObs.velocity.x);
    if (energyDrift > maxEnergyDrift) maxEnergyDrift = energyDrift;
    if (vxDrift > maxVxDrift) maxVxDrift = vxDrift;
  }

  return { state, maxObservedY, maxEnergyDrift, maxVxDrift };
}

describe('projectile kinematics invariants (specs/projectile.md)', () => {
  it('sets exact t = 0 initial conditions and observables', () => {
    const params: ProjectileParams = {
      initialSpeed: 10,
      launchAngle: degToRad(30),
      initialX: -3,
      initialHeight: 2.5,
      gravity: STANDARD_GRAVITY_M_S2,
    };
    const state = createInitialProjectileState(params);
    const obs = observeProjectile(state, params);

    expect(obs.timeSeconds).toBe(0);
    expect(obs.position).toEqual({ x: -3, y: 2.5 });
    expect(obs.velocity.x).toBeCloseTo(10 * Math.cos(Math.PI / 6), 12);
    expect(obs.velocity.y).toBeCloseTo(5, 12);
    expect(obs.speed).toBeCloseTo(10, 12);
    expect(obs.landed).toBe(false);
  });

  it('conserves horizontal velocity and specific mechanical energy across full flight (Velocity Verlet)', () => {
    const params = createDefaultProjectileParams();
    const { state, maxObservedY, maxEnergyDrift, maxVxDrift } = simulateUntilLanded(params);
    const analytical = computeAnalyticalMetrics(params);

    expect(state.landed).toBe(true);
    expect(state.position.y).toBe(0);
    expect(maxVxDrift).toBeLessThan(1e-12);
    expect(maxEnergyDrift).toBeLessThan(1e-9);

    expect(analytical).not.toBeNull();
    if (analytical) {
      expect(state.timeSeconds).toBeCloseTo(analytical.flightTimeSeconds, 9);
      expect(state.position.x).toBeCloseTo(params.initialX + analytical.rangeMeters, 9);
      expect(maxObservedY).toBeCloseTo(analytical.maxHeightMeters, 3);
    }

    const afterLanding = stepProjectileState(state, params, DEFAULT_FIXED_DT_SECONDS);
    expect(afterLanding).toEqual(state);
  });

  it('matches analytical flight time and range for arbitrary initialX and elevated launch (y0 > 0)', () => {
    const params: ProjectileParams = {
      initialSpeed: 15,
      launchAngle: degToRad(60),
      initialX: -4.5,
      initialHeight: 8,
      gravity: STANDARD_GRAVITY_M_S2,
    };
    const { state, maxEnergyDrift } = simulateUntilLanded(params);
    const analytical = computeAnalyticalMetrics(params);

    expect(state.landed).toBe(true);
    expect(maxEnergyDrift).toBeLessThan(1e-9);
    expect(analytical).not.toBeNull();
    if (analytical) {
      expect(state.timeSeconds).toBeCloseTo(analytical.flightTimeSeconds, 9);
      expect(state.position.x).toBeCloseTo(params.initialX + analytical.rangeMeters, 9);
    }
  });

  it('handles limiting cases cleanly: v0 = 0 free fall, v0 = 0 at ground, vertical throw, g = 0', () => {
    const dropParams: ProjectileParams = {
      initialSpeed: 0,
      launchAngle: 0,
      initialX: 2,
      initialHeight: 10,
      gravity: STANDARD_GRAVITY_M_S2,
    };
    const drop = simulateUntilLanded(dropParams);
    expect(drop.state.landed).toBe(true);
    expect(drop.state.position.x).toBe(2);
    expect(drop.state.timeSeconds).toBeCloseTo(Math.sqrt((2 * 10) / STANDARD_GRAVITY_M_S2), 9);

    const restParams: ProjectileParams = {
      initialSpeed: 0,
      launchAngle: 0,
      initialX: 0,
      initialHeight: 0,
      gravity: STANDARD_GRAVITY_M_S2,
    };
    const restState = createInitialProjectileState(restParams);
    expect(restState.landed).toBe(true);
    expect(stepProjectileState(restState, restParams, DEFAULT_FIXED_DT_SECONDS)).toEqual(restState);

    const verticalParams: ProjectileParams = {
      initialSpeed: 10,
      launchAngle: Math.PI / 2,
      initialX: 0,
      initialHeight: 0,
      gravity: STANDARD_GRAVITY_M_S2,
    };
    const vertical = simulateUntilLanded(verticalParams);
    expect(vertical.state.landed).toBe(true);
    expect(Math.abs(vertical.state.position.x)).toBeLessThan(1e-12);

    const zeroGParams: ProjectileParams = {
      initialSpeed: 10,
      launchAngle: degToRad(30),
      initialX: 1,
      initialHeight: 2,
      gravity: 0,
    };
    expect(computeAnalyticalMetrics(zeroGParams)).toBeNull();
    let zeroGState = createInitialProjectileState(zeroGParams);
    for (let i = 0; i < 120; i += 1) {
      zeroGState = stepProjectileState(zeroGState, zeroGParams, DEFAULT_FIXED_DT_SECONDS);
    }
    expect(zeroGState.landed).toBe(false);
    expect(zeroGState.position.x).toBeCloseTo(1 + 10 * Math.cos(Math.PI / 6), 9);
    expect(zeroGState.position.y).toBeCloseTo(2 + 5, 9);
  });

  it('supports hit-testing the ball and clamping dragged positions to y >= 0', () => {
    const vp = createProjectileViewport(800, 600);
    const state = createInitialProjectileState(createDefaultProjectileParams());
    const ballScreen = worldToScreen(vp, state.position);
    expect(isOverProjectileBall(vp, state, ballScreen)).toBe(true);
    expect(isOverProjectileBall(vp, state, vec2(10, 10))).toBe(false);

    const aboveGround = ballPositionFromScreen(vp, worldToScreen(vp, vec2(-3.5, 4.25)));
    expect(aboveGround.initialX).toBeCloseTo(-3.5, 2);
    expect(aboveGround.initialHeight).toBeCloseTo(4.25, 2);

    const belowGround = ballPositionFromScreen(vp, worldToScreen(vp, vec2(5, -4)));
    expect(belowGround.initialX).toBeCloseTo(5, 2);
    expect(belowGround.initialHeight).toBe(0);
  });

  it('guards against non-positive or non-finite dt without producing NaN or Infinity', () => {
    const params = createDefaultProjectileParams();
    const initial = createInitialProjectileState(params);
    for (const badDt of [0, -0.01, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(stepProjectileState(initial, params, badDt)).toEqual(initial);
    }
  });
});
