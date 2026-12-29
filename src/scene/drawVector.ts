import { addVec2, lengthVec2, type Vec2 } from '../shared/vec2';
import type { VectorOverlay } from '../physics/types';
import { SCENE_COLORS, VECTOR_KIND_COLORS } from './colors';
import { worldToScreen, type ViewportState } from './viewport';

/** Minimum screen length in CSS pixels below which no arrow shaft is drawn. */
const MIN_DRAWABLE_LENGTH_PX = 1.5;

/** Nominal arrowhead length in CSS pixels. */
const MAX_ARROWHEAD_LENGTH_PX = 14;

/** Arrowhead half-angle in radians (~24 deg). */
const ARROWHEAD_HALF_ANGLE_RAD = 0.42;

/** Perpendicular offset in CSS pixels for the vector label relative to the shaft midpoint. */
const LABEL_OFFSET_PX = 16;

export interface DrawVectorOptions {
  readonly color?: string;
  readonly lineWidthPx?: number;
  readonly showLabel?: boolean;
}

export function drawVector(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  vector: VectorOverlay,
  options: DrawVectorOptions = {},
): void {
  const tailScreen = worldToScreen(viewport, vector.origin);
  const tipWorld: Vec2 = addVec2(vector.origin, vector.components);
  const tipScreen = worldToScreen(viewport, tipWorld);

  const dx = tipScreen.x - tailScreen.x;
  const dy = tipScreen.y - tailScreen.y;
  const screenLength = lengthVec2({ x: dx, y: dy });

  if (!Number.isFinite(screenLength) || screenLength < MIN_DRAWABLE_LENGTH_PX) {
    return;
  }

  const color = options.color ?? VECTOR_KIND_COLORS[vector.kind];
  const lineWidthPx = options.lineWidthPx ?? 2.75;
  const angle = Math.atan2(dy, dx);
  const headLength = Math.min(MAX_ARROWHEAD_LENGTH_PX, screenLength * 0.45);
  const shaftEndX = tipScreen.x - Math.cos(angle) * (headLength * 0.8);
  const shaftEndY = tipScreen.y - Math.sin(angle) * (headLength * 0.8);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidthPx;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Shaft
  ctx.beginPath();
  ctx.moveTo(tailScreen.x, tailScreen.y);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Arrowhead
  const leftAngle = angle + Math.PI - ARROWHEAD_HALF_ANGLE_RAD;
  const rightAngle = angle + Math.PI + ARROWHEAD_HALF_ANGLE_RAD;
  ctx.beginPath();
  ctx.moveTo(tipScreen.x, tipScreen.y);
  ctx.lineTo(
    tipScreen.x + Math.cos(leftAngle) * headLength,
    tipScreen.y + Math.sin(leftAngle) * headLength,
  );
  ctx.lineTo(
    tipScreen.x + Math.cos(rightAngle) * headLength,
    tipScreen.y + Math.sin(rightAngle) * headLength,
  );
  ctx.closePath();
  ctx.fill();

  // Vector label placed perpendicular to shaft midpoint so it avoids overlapping the shaft
  if (options.showLabel !== false && vector.label.length > 0 && screenLength >= 24) {
    const midX = (tailScreen.x + tipScreen.x) * 0.5;
    const midY = (tailScreen.y + tipScreen.y) * 0.5;
    const nx = -dy / screenLength;
    const ny = dx / screenLength;
    // Prefer placing the label slightly upward on screen (negative y in canvas coordinates)
    const sign = ny <= 0 ? 1 : -1;
    const labelX = midX + nx * LABEL_OFFSET_PX * sign;
    const labelY = midY + ny * LABEL_OFFSET_PX * sign;

    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    const textMetrics = ctx.measureText(vector.label);
    const padX = 5;
    const boxW = textMetrics.width + padX * 2;
    const boxH = 20;

    ctx.fillStyle = SCENE_COLORS.labelBackdrop;
    ctx.beginPath();
    ctx.roundRect(labelX - boxW * 0.5, labelY - boxH * 0.5, boxW, boxH, 5);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(vector.label, labelX, labelY);
  }

  ctx.restore();
}
