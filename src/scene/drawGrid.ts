import { clamp } from '../shared/math';
import { vec2 } from '../shared/vec2';
import { SCENE_COLORS } from './colors';
import {
  chooseGridStepMeters,
  screenToWorld,
  worldToScreen,
  type ViewportState,
} from './viewport';

/** Number of minor subdivisions inside each major grid interval. */
const MINOR_SUBDIVISIONS = 5;

/** Minimum pixel distance from the origin axes before drawing numeric tick labels. */
const ORIGIN_LABEL_CLEARANCE_PX = 20;

/** Padding in CSS pixels to keep axis labels inside the visible canvas edges. */
const EDGE_LABEL_PADDING_PX = 14;

/** Axis arrowhead length in CSS pixels. */
const AXIS_ARROW_LENGTH_PX = 9;

/** Axis arrowhead half-width in CSS pixels. */
const AXIS_ARROW_HALF_WIDTH_PX = 4;

function formatTickLabel(valueMeters: number, stepMeters: number): string {
  const decimals = stepMeters < 1 ? Math.min(3, Math.ceil(-Math.log10(stepMeters))) : 0;
  const rounded = Math.abs(valueMeters) < 1e-9 ? 0 : valueMeters;
  return rounded.toFixed(decimals);
}

export function drawGrid(ctx: CanvasRenderingContext2D, viewport: ViewportState): void {
  const { widthPx, heightPx, pixelsPerMeter } = viewport;

  // Clear background
  ctx.fillStyle = SCENE_COLORS.background;
  ctx.fillRect(0, 0, widthPx, heightPx);

  const topLeftWorld = screenToWorld(viewport, vec2(0, 0));
  const bottomRightWorld = screenToWorld(viewport, vec2(widthPx, heightPx));
  const minX = topLeftWorld.x;
  const maxX = bottomRightWorld.x;
  const minY = bottomRightWorld.y;
  const maxY = topLeftWorld.y;

  const majorStep = chooseGridStepMeters(pixelsPerMeter);
  const minorStep = majorStep / MINOR_SUBDIVISIONS;

  // Minor grid lines
  ctx.save();
  ctx.strokeStyle = SCENE_COLORS.minorGrid;
  ctx.lineWidth = 1;
  ctx.beginPath();

  const firstMinorX = Math.floor(minX / minorStep) * minorStep;
  for (let x = firstMinorX; x <= maxX + minorStep * 0.5; x += minorStep) {
    const sx = Math.round(worldToScreen(viewport, vec2(x, 0)).x) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, heightPx);
  }

  const firstMinorY = Math.floor(minY / minorStep) * minorStep;
  for (let y = firstMinorY; y <= maxY + minorStep * 0.5; y += minorStep) {
    const sy = Math.round(worldToScreen(viewport, vec2(0, y)).y) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(widthPx, sy);
  }
  ctx.stroke();

  // Major grid lines
  ctx.strokeStyle = SCENE_COLORS.majorGrid;
  ctx.lineWidth = 1;
  ctx.beginPath();

  const firstMajorX = Math.floor(minX / majorStep) * majorStep;
  for (let x = firstMajorX; x <= maxX + majorStep * 0.5; x += majorStep) {
    const sx = Math.round(worldToScreen(viewport, vec2(x, 0)).x) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, heightPx);
  }

  const firstMajorY = Math.floor(minY / majorStep) * majorStep;
  for (let y = firstMajorY; y <= maxY + majorStep * 0.5; y += majorStep) {
    const sy = Math.round(worldToScreen(viewport, vec2(0, y)).y) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(widthPx, sy);
  }
  ctx.stroke();

  // Coordinate axes
  const originScreen = worldToScreen(viewport, vec2(0, 0));
  ctx.strokeStyle = SCENE_COLORS.axis;
  ctx.fillStyle = SCENE_COLORS.axis;
  ctx.lineWidth = 1.5;

  const xAxisVisible = originScreen.y >= 0 && originScreen.y <= heightPx;
  const yAxisVisible = originScreen.x >= 0 && originScreen.x <= widthPx;

  if (xAxisVisible) {
    const ay = Math.round(originScreen.y) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, ay);
    ctx.lineTo(widthPx - 2, ay);
    ctx.stroke();

    // +x arrowhead
    ctx.beginPath();
    ctx.moveTo(widthPx - 2, ay);
    ctx.lineTo(widthPx - 2 - AXIS_ARROW_LENGTH_PX, ay - AXIS_ARROW_HALF_WIDTH_PX);
    ctx.lineTo(widthPx - 2 - AXIS_ARROW_LENGTH_PX, ay + AXIS_ARROW_HALF_WIDTH_PX);
    ctx.closePath();
    ctx.fill();
  }

  if (yAxisVisible) {
    const ax = Math.round(originScreen.x) + 0.5;
    ctx.beginPath();
    ctx.moveTo(ax, heightPx);
    ctx.lineTo(ax, 2);
    ctx.stroke();

    // +y arrowhead
    ctx.beginPath();
    ctx.moveTo(ax, 2);
    ctx.lineTo(ax - AXIS_ARROW_HALF_WIDTH_PX, 2 + AXIS_ARROW_LENGTH_PX);
    ctx.lineTo(ax + AXIS_ARROW_HALF_WIDTH_PX, 2 + AXIS_ARROW_LENGTH_PX);
    ctx.closePath();
    ctx.fill();
  }

  // Axis tick labels (in meters)
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = SCENE_COLORS.axisLabel;

  const xLabelY = clamp(
    originScreen.y + 14,
    EDGE_LABEL_PADDING_PX + 4,
    heightPx - EDGE_LABEL_PADDING_PX,
  );
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let x = firstMajorX; x <= maxX + majorStep * 0.5; x += majorStep) {
    if (Math.abs(x) < majorStep * 0.25) {
      continue;
    }
    const sx = worldToScreen(viewport, vec2(x, 0)).x;
    if (sx < 24 || sx > widthPx - 28) {
      continue;
    }
    if (yAxisVisible && Math.abs(sx - originScreen.x) < ORIGIN_LABEL_CLEARANCE_PX) {
      continue;
    }
    ctx.fillText(formatTickLabel(x, majorStep), sx, xLabelY);
  }

  const yLabelX = clamp(
    originScreen.x - 10,
    EDGE_LABEL_PADDING_PX + 14,
    widthPx - EDGE_LABEL_PADDING_PX,
  );
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let y = firstMajorY; y <= maxY + majorStep * 0.5; y += majorStep) {
    if (Math.abs(y) < majorStep * 0.25) {
      continue;
    }
    const sy = worldToScreen(viewport, vec2(0, y)).y;
    if (sy < 22 || sy > heightPx - 20) {
      continue;
    }
    if (xAxisVisible && Math.abs(sy - originScreen.y) < ORIGIN_LABEL_CLEARANCE_PX) {
      continue;
    }
    ctx.fillText(formatTickLabel(y, majorStep), yLabelX, sy);
  }

  // Axis name badges
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = SCENE_COLORS.axis;
  if (xAxisVisible) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('x (m)', widthPx - 12, Math.max(18, originScreen.y - 8));
  }
  if (yAxisVisible) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('y (m)', Math.min(widthPx - 44, originScreen.x + 10), 10);
  }

  ctx.restore();
}
