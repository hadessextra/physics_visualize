import { describe, expect, it } from 'vitest';
import {
  chooseGridStepMeters,
  createDefaultViewport,
  MAX_PIXELS_PER_METER,
  MIN_PIXELS_PER_METER,
  screenToWorld,
  worldToScreen,
  zoomViewportAtScreenPoint,
} from '../../src/scene/viewport';
import { vec2 } from '../../src/shared/vec2';

describe('viewport coordinate transforms', () => {
  it('round-trips worldToScreen and screenToWorld with +y upward', () => {
    const viewport = createDefaultViewport(800, 600);
    const worldPoint = vec2(2.5, -1.75);
    const screenPoint = worldToScreen(viewport, worldPoint);
    const roundTrip = screenToWorld(viewport, screenPoint);

    expect(roundTrip.x).toBeCloseTo(worldPoint.x, 12);
    expect(roundTrip.y).toBeCloseTo(worldPoint.y, 12);

    // Higher world Y must map to smaller screen Y (canvas +y is downward)
    const higher = worldToScreen(viewport, vec2(0, 1));
    const lower = worldToScreen(viewport, vec2(0, -1));
    expect(higher.y).toBeLessThan(lower.y);
  });

  it('keeps the world point under the cursor stationary when zooming', () => {
    const viewport = createDefaultViewport(800, 600);
    const cursorScreen = vec2(620, 180);
    const worldBefore = screenToWorld(viewport, cursorScreen);

    const zoomed = zoomViewportAtScreenPoint(viewport, cursorScreen, 1.5);
    const worldAfter = screenToWorld(zoomed, cursorScreen);

    expect(worldAfter.x).toBeCloseTo(worldBefore.x, 12);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y, 12);
  });

  it('chooses positive finite nice grid steps across extreme zoom levels', () => {
    for (const ppm of [MIN_PIXELS_PER_METER, 64, 150, MAX_PIXELS_PER_METER]) {
      const step = chooseGridStepMeters(ppm);
      expect(Number.isFinite(step)).toBe(true);
      expect(step).toBeGreaterThan(0);
      expect(step * ppm).toBeGreaterThanOrEqual(64 - 1e-9);
    }
  });
});
