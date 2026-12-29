import { describe, expect, it } from 'vitest';
import {
  advanceFixedTimestep,
  DEFAULT_FIXED_DT_SECONDS,
  MAX_SUBSTEPS_PER_FRAME,
} from '../../src/physics/stepper';

describe('advanceFixedTimestep', () => {
  it('advances deterministically in fixed increments', () => {
    const stepFn = (t: number, dt: number) => t + dt;
    const result = advanceFixedTimestep({
      state: 0,
      accumulatorSeconds: 0,
      rawFrameDtSeconds: 1 / 60,
      fixedDtSeconds: DEFAULT_FIXED_DT_SECONDS,
      stepFn,
    });

    expect(result.stepsExecuted).toBe(2);
    expect(result.state).toBeCloseTo(2 * DEFAULT_FIXED_DT_SECONDS, 12);
    expect(result.accumulatorSeconds).toBeCloseTo(0, 12);
  });

  it('clamps huge frame spikes (e.g. returning from an inactive tab)', () => {
    const stepFn = (count: number) => count + 1;
    const result = advanceFixedTimestep({
      state: 0,
      accumulatorSeconds: 0,
      rawFrameDtSeconds: 10,
      fixedDtSeconds: 0.01,
      maxFrameDtSeconds: 0.05,
      maxSubsteps: MAX_SUBSTEPS_PER_FRAME,
      stepFn,
    });

    expect(result.stepsExecuted).toBe(5);
    expect(result.state).toBe(5);
  });

  it('respects maxSubsteps cap and prevents accumulator spiral', () => {
    const stepFn = (count: number) => count + 1;
    const result = advanceFixedTimestep({
      state: 0,
      accumulatorSeconds: 0,
      rawFrameDtSeconds: 0.05,
      fixedDtSeconds: 0.001,
      maxFrameDtSeconds: 0.05,
      maxSubsteps: 4,
      stepFn,
    });

    expect(result.stepsExecuted).toBe(4);
    expect(result.accumulatorSeconds).toBeLessThan(0.001);
  });

  it('ignores non-positive or non-finite dt safely', () => {
    const stepFn = (count: number) => count + 1;
    for (const badDt of [0, -0.016, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = advanceFixedTimestep({
        state: 3,
        accumulatorSeconds: 0.002,
        rawFrameDtSeconds: badDt,
        stepFn,
      });
      expect(result.state).toBe(3);
      expect(result.stepsExecuted).toBe(0);
    }
  });
});
