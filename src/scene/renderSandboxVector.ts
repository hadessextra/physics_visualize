import type { SandboxVectorObservables } from '../physics/scenes/sandboxVector';
import { formatNumber } from '../shared/format';
import { vec2 } from '../shared/vec2';
import { SCENE_COLORS } from './colors';
import { drawGrid } from './drawGrid';
import { drawVector } from './drawVector';
import { worldToScreen, type ViewportState } from './viewport';

/** Radius of the origin marker in CSS pixels. */
const ORIGIN_MARKER_RADIUS_PX = 4.5;

/** Minimum projection length in CSS pixels to draw a dashed component guide. */
const MIN_PROJECTION_PX = 8;

export function renderSandboxVectorScene(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  observables: SandboxVectorObservables,
): void {
  drawGrid(ctx, viewport);

  const originScreen = worldToScreen(viewport, observables.origin);
  const cornerWorld = vec2(observables.tip.x, observables.origin.y);
  const cornerScreen = worldToScreen(viewport, cornerWorld);
  const tipScreen = worldToScreen(viewport, observables.tip);

  // Component projections (v_x horizontal, v_y vertical)
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.5;

  if (Math.abs(cornerScreen.x - originScreen.x) >= MIN_PROJECTION_PX) {
    ctx.strokeStyle = SCENE_COLORS.projectionX;
    ctx.beginPath();
    ctx.moveTo(originScreen.x, originScreen.y);
    ctx.lineTo(cornerScreen.x, cornerScreen.y);
    ctx.stroke();
  }

  if (Math.abs(tipScreen.y - cornerScreen.y) >= MIN_PROJECTION_PX) {
    ctx.strokeStyle = SCENE_COLORS.projectionY;
    ctx.beginPath();
    ctx.moveTo(cornerScreen.x, cornerScreen.y);
    ctx.lineTo(tipScreen.x, tipScreen.y);
    ctx.stroke();
  }
  ctx.restore();

  // Vectors from physics observables
  for (const overlay of observables.vectors) {
    drawVector(ctx, viewport, overlay, {
      showLabel: true,
    });
  }

  // Vector tail marker
  ctx.save();
  ctx.fillStyle = SCENE_COLORS.originDot;
  ctx.beginPath();
  ctx.arc(originScreen.x, originScreen.y, ORIGIN_MARKER_RADIUS_PX, 0, Math.PI * 2);
  ctx.fill();

  // Tip coordinate badge when vector has non-zero length
  if (observables.magnitudeMeters > 1e-6) {
    const badge = `(${formatNumber(observables.tip.x, 2)}, ${formatNumber(observables.tip.y, 2)}) m`;
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = ctx.measureText(badge).width;
    const padX = 6;
    const boxW = textW + padX * 2;
    const boxH = 20;

    // Offset badge away from vector direction so it does not cover the arrowhead
    const offsetX = observables.vector.x >= 0 ? 12 : -(boxW + 12);
    const offsetY = observables.vector.y >= 0 ? -boxH - 8 : 8;
    const bx = Math.min(Math.max(8, tipScreen.x + offsetX), viewport.widthPx - boxW - 8);
    const by = Math.min(Math.max(8, tipScreen.y + offsetY), viewport.heightPx - boxH - 8);

    ctx.fillStyle = SCENE_COLORS.labelBackdrop;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 5);
    ctx.fill();

    ctx.fillStyle = SCENE_COLORS.labelText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, bx + padX, by + boxH * 0.5);
  }
  ctx.restore();
}
