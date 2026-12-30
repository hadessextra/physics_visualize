import { describe, expect, it } from 'vitest';
import {
  advanceFixedTimestep,
  DEFAULT_FIXED_DT_SECONDS,
  MAX_SUBSTEPS_PER_FRAME,
} from '../src/physics/core/engine';
import {
  addSandboxObject,
  clearSandboxObjects,
  createInitialSandboxState,
  getVectorGeometry,
  moveSandboxObject,
  removeSandboxObject,
  resetSandboxClock,
  stepSandboxState,
  updateSandboxObject,
  type VectorObject,
} from '../src/physics/core/sandboxScene';
import { hitTestObject } from '../src/scene/sandboxRenderer';
import {
  chooseGridStepMeters,
  createDefaultViewport,
  MAX_PIXELS_PER_METER,
  MIN_PIXELS_PER_METER,
  panViewportByScreenDelta,
  screenToWorld,
  worldToScreen,
  zoomViewportAtScreenPoint,
  type AxisConfig,
} from '../src/scene/viewport';
import {
  addVec2,
  angleOfVec2,
  clamp,
  degToRad,
  dotVec2,
  formatNumber,
  formatSignedNumber,
  fromPolar,
  lengthVec2,
  lerp,
  normalizeVec2,
  radToDeg,
  scaleVec2,
  subVec2,
  vec2,
  wrapAngleRadians,
  ZERO_VEC2,
} from '../src/shared/math';

describe('shared math and vec2 utilities', () => {
  it('performs vector arithmetic and guards zero-length normalization', () => {
    const a = vec2(3, 4);
    const b = vec2(-1, 2);

    expect(addVec2(a, b)).toEqual({ x: 2, y: 6 });
    expect(subVec2(a, b)).toEqual({ x: 4, y: 2 });
    expect(scaleVec2(a, 2)).toEqual({ x: 6, y: 8 });
    expect(dotVec2(a, b)).toBe(5);
    expect(lengthVec2(a)).toBe(5);
    expect(normalizeVec2(ZERO_VEC2)).toEqual(ZERO_VEC2);

    const polar = fromPolar(4, Math.PI / 3);
    expect(lengthVec2(polar)).toBeCloseTo(4, 12);
    expect(angleOfVec2(polar)).toBeCloseTo(Math.PI / 3, 12);
  });

  it('handles clamp, lerp, angle wrapping, deg/rad, and number formatting', () => {
    expect(clamp(-3, 0, 5)).toBe(0);
    expect(clamp(Number.NaN, 1, 5)).toBe(1);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(wrapAngleRadians(3 * Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngleRadians(-3 * Math.PI / 2)).toBeCloseTo(Math.PI / 2, 12);
    expect(degToRad(180)).toBeCloseTo(Math.PI, 12);
    expect(radToDeg(Math.PI / 2)).toBeCloseTo(90, 12);
    expect(formatNumber(-0, 2)).toBe('0.00');
    expect(formatNumber(Number.NaN, 2)).toBe('—');
    expect(formatSignedNumber(1.25, 2)).toBe('+1.25');
  });
});

describe('fixed-timestep engine', () => {
  it('advances deterministically and clamps tab-switch frame spikes', () => {
    const stepFn = (count: number) => count + 1;

    const normal = advanceFixedTimestep({
      state: 0,
      accumulatorSeconds: 0,
      rawFrameDtSeconds: 1 / 60,
      fixedDtSeconds: DEFAULT_FIXED_DT_SECONDS,
      stepFn,
    });
    expect(normal.stepsExecuted).toBe(2);

    const spike = advanceFixedTimestep({
      state: 0,
      accumulatorSeconds: 0,
      rawFrameDtSeconds: 10,
      fixedDtSeconds: 0.01,
      maxFrameDtSeconds: 0.05,
      maxSubsteps: MAX_SUBSTEPS_PER_FRAME,
      stepFn,
    });
    expect(spike.stepsExecuted).toBe(5);

    const bad = advanceFixedTimestep({
      state: 7,
      accumulatorSeconds: 0,
      rawFrameDtSeconds: Number.NaN,
      stepFn,
    });
    expect(bad.state).toBe(7);
    expect(bad.stepsExecuted).toBe(0);
  });
});

describe('sandboxScene object state and invariants', () => {
  it('supports adding, updating, moving, removing, and clearing objects', () => {
    let state = createInitialSandboxState();
    expect(state.timeSeconds).toBe(0);
    expect(state.objects).toHaveLength(1);

    const addedBody = addSandboxObject(state, 'body');
    state = addedBody.state;
    const addedSurface = addSandboxObject(state, 'surface');
    state = addedSurface.state;
    expect(state.objects).toHaveLength(3);

    state = moveSandboxObject(state, addedBody.createdId, vec2(2.5, -1.5));
    const body = state.objects.find((o) => o.id === addedBody.createdId);
    expect(body?.kind === 'body' && body.position).toEqual({ x: 2.5, y: -1.5 });

    state = removeSandboxObject(state, addedSurface.createdId);
    expect(state.objects).toHaveLength(2);

    state = clearSandboxObjects(state);
    expect(state.objects).toHaveLength(0);
  });

  it('preserves limiting cases (angularRate = 0, magnitude = 0) and stays finite over 1000 steps', () => {
    let state = createInitialSandboxState();
    const first = state.objects[0] as VectorObject;

    // Zero magnitude limiting case
    const zeroMagState = updateSandboxObject(state, first.id, (obj) =>
      obj.kind === 'vector' ? { ...obj, magnitude: 0 } : obj,
    );
    const zeroGeom = getVectorGeometry(zeroMagState.objects[0] as VectorObject);
    expect(zeroGeom.vector).toEqual({ x: 0, y: 0 });
    expect(Number.isFinite(zeroGeom.tip.x)).toBe(true);

    // Deterministic stepping with non-zero angular rate + clock reset preserving objects
    state = updateSandboxObject(state, first.id, (obj) =>
      obj.kind === 'vector' ? { ...obj, angularRate: 1.5 } : obj,
    );
    for (let i = 0; i < 1000; i += 1) {
      state = stepSandboxState(state, DEFAULT_FIXED_DT_SECONDS);
    }
    const afterGeom = getVectorGeometry(state.objects[0] as VectorObject);
    expect(Number.isFinite(afterGeom.tip.x)).toBe(true);
    expect(lengthVec2(afterGeom.vector)).toBeCloseTo(first.magnitude, 10);

    const reset = resetSandboxClock(state);
    expect(reset.timeSeconds).toBe(0);
    expect(reset.objects).toHaveLength(1);
    expect((reset.objects[0] as VectorObject).phaseRadians).toBe(0);
  });
});

describe('canvas2d viewport, axis orientations, and hit-testing', () => {
  const axisConfigs: readonly AxisConfig[] = [
    { xDirection: 1, yDirection: 1, rotationRadians: 0, showTicks: true },
    { xDirection: -1, yDirection: 1, rotationRadians: 0, showTicks: true },
    { xDirection: 1, yDirection: -1, rotationRadians: 0, showTicks: true },
    { xDirection: 1, yDirection: 1, rotationRadians: degToRad(30), showTicks: true },
    { xDirection: -1, yDirection: -1, rotationRadians: degToRad(-45), showTicks: false },
  ];

  it('round-trips worldToScreen/screenToWorld and preserves cursor anchor on zoom for all axis orientations', () => {
    for (const axis of axisConfigs) {
      const vp = createDefaultViewport(800, 600, axis);
      const worldPt = vec2(2.25, -1.5);
      const screenPt = worldToScreen(vp, worldPt);
      const back = screenToWorld(vp, screenPt);

      expect(back.x).toBeCloseTo(worldPt.x, 11);
      expect(back.y).toBeCloseTo(worldPt.y, 11);

      const cursor = vec2(610, 190);
      const beforeZoom = screenToWorld(vp, cursor);
      const zoomed = zoomViewportAtScreenPoint(vp, cursor, 1.4);
      const afterZoom = screenToWorld(zoomed, cursor);

      expect(afterZoom.x).toBeCloseTo(beforeZoom.x, 11);
      expect(afterZoom.y).toBeCloseTo(beforeZoom.y, 11);

      const panned = panViewportByScreenDelta(vp, vec2(400, 300), vec2(464, 236));
      const worldAtNewCursor = screenToWorld(panned, vec2(464, 236));
      expect(worldAtNewCursor.x).toBeCloseTo(0, 11);
      expect(worldAtNewCursor.y).toBeCloseTo(0, 11);
    }
  });

  it('chooses finite nice grid steps and hit-tests objects accurately', () => {
    for (const ppm of [MIN_PIXELS_PER_METER, 64, MAX_PIXELS_PER_METER]) {
      const step = chooseGridStepMeters(ppm);
      expect(Number.isFinite(step) && step > 0).toBe(true);
    }

    const vp = createDefaultViewport(800, 600);
    const state = createInitialSandboxState();
    const originScreen = worldToScreen(vp, vec2(0, 0));
    expect(hitTestObject(vp, state.objects, originScreen)).toBe('obj-1');
    expect(hitTestObject(vp, state.objects, vec2(20, 20))).toBeNull();
  });
});
