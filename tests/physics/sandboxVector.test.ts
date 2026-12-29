import { describe, expect, it } from 'vitest';
import { SANDBOX_VECTOR_SCENE } from '../../src/physics/scenes/sandboxVector';
import { DEFAULT_FIXED_DT_SECONDS } from '../../src/physics/stepper';
import { lengthVec2 } from '../../src/shared/vec2';

describe('SANDBOX_VECTOR_SCENE invariants', () => {
  it('starts cleanly at t = 0 with consistent polar-to-Cartesian components', () => {
    const params = SANDBOX_VECTOR_SCENE.createDefaultParams();
    const state = SANDBOX_VECTOR_SCENE.createInitialState(params);
    const obs = SANDBOX_VECTOR_SCENE.observe(state, params);

    expect(obs.timeSeconds).toBe(0);
    expect(lengthVec2(obs.vector)).toBeCloseTo(params.magnitude, 12);
    expect(obs.tip.x).toBeCloseTo(params.originX + obs.vector.x, 12);
    expect(obs.tip.y).toBeCloseTo(params.originY + obs.vector.y, 12);
  });

  it('keeps vector angle static when angularRate = 0 (limiting case)', () => {
    const params = { ...SANDBOX_VECTOR_SCENE.createDefaultParams(), angularRate: 0 };
    let state = SANDBOX_VECTOR_SCENE.createInitialState(params);
    const initialObs = SANDBOX_VECTOR_SCENE.observe(state, params);

    for (let i = 0; i < 120; i += 1) {
      state = SANDBOX_VECTOR_SCENE.step(state, params, DEFAULT_FIXED_DT_SECONDS);
    }

    const laterObs = SANDBOX_VECTOR_SCENE.observe(state, params);
    expect(laterObs.timeSeconds).toBeCloseTo(1, 10);
    expect(laterObs.effectiveAngleRadians).toBeCloseTo(initialObs.effectiveAngleRadians, 12);
    expect(laterObs.vector.x).toBeCloseTo(initialObs.vector.x, 12);
    expect(laterObs.vector.y).toBeCloseTo(initialObs.vector.y, 12);
  });

  it('handles zero magnitude safely without NaN or Infinity', () => {
    const params = { ...SANDBOX_VECTOR_SCENE.createDefaultParams(), magnitude: 0 };
    const state = SANDBOX_VECTOR_SCENE.createInitialState(params);
    const obs = SANDBOX_VECTOR_SCENE.observe(state, params);

    expect(obs.magnitudeMeters).toBe(0);
    expect(obs.vector).toEqual({ x: 0, y: 0 });
    expect(obs.readouts.every((r) => Number.isFinite(r.value))).toBe(true);
  });

  it('remains deterministic and finite over 1000 steps', () => {
    const params = { ...SANDBOX_VECTOR_SCENE.createDefaultParams(), angularRate: 1.75 };
    let stateA = SANDBOX_VECTOR_SCENE.createInitialState(params);
    let stateB = SANDBOX_VECTOR_SCENE.createInitialState(params);

    for (let i = 0; i < 1000; i += 1) {
      stateA = SANDBOX_VECTOR_SCENE.step(stateA, params, DEFAULT_FIXED_DT_SECONDS);
      stateB = SANDBOX_VECTOR_SCENE.step(stateB, params, DEFAULT_FIXED_DT_SECONDS);
    }

    expect(stateA).toEqual(stateB);
    const obs = SANDBOX_VECTOR_SCENE.observe(stateA, params);
    expect(Number.isFinite(obs.timeSeconds)).toBe(true);
    expect(Number.isFinite(obs.vector.x)).toBe(true);
    expect(Number.isFinite(obs.vector.y)).toBe(true);
    expect(lengthVec2(obs.vector)).toBeCloseTo(params.magnitude, 10);
  });
});
