import {
  getVectorGeometry,
  type BodyObject,
  type SceneObject,
  type SurfaceObject,
  type VectorObject,
} from '../physics/core/sandboxScene';
import {
  addVec2,
  distanceVec2,
  formatNumber,
  fromPolar,
  subVec2,
  vec2,
  type Vec2,
} from '../shared/math';
import {
  distancePointToSegment,
  drawCanvasBackdrop,
  drawLabBadge,
  drawScreenVectorArrow,
  LAB_COLORS,
  LAB_MONO_FONT,
  ROLE_COLORS,
  worldToScreen,
  type CanvasMode,
  type ViewportState,
} from './viewport';

/** Pointer hit-test tolerance in CSS pixels. */
const HIT_RADIUS_PX = 16;

/** Surface underside hatch spacing and length in CSS pixels. */
const SURFACE_HATCH_SPACING_PX = 12;
const SURFACE_HATCH_LEN_PX = 7;

/** Returns the topmost sandbox object ID under `screenPoint`, or `null`. */
export function hitTestObject(
  viewport: ViewportState,
  objects: readonly SceneObject[],
  screenPoint: Vec2,
): string | null {
  for (let i = objects.length - 1; i >= 0; i -= 1) {
    const obj = objects[i];
    if (!obj) continue;

    if (obj.kind === 'vector') {
      const geom = getVectorGeometry(obj);
      const tail = worldToScreen(viewport, geom.origin);
      const tip = worldToScreen(viewport, geom.tip);
      if (
        distanceVec2(screenPoint, tail) <= HIT_RADIUS_PX ||
        distancePointToSegment(screenPoint, tail, tip) <= HIT_RADIUS_PX * 0.75
      ) {
        return obj.id;
      }
    } else if (obj.kind === 'body') {
      const center = worldToScreen(viewport, obj.position);
      const radiusPx = obj.radius * viewport.pixelsPerMeter;
      if (distanceVec2(screenPoint, center) <= Math.max(radiusPx + 6, HIT_RADIUS_PX)) {
        return obj.id;
      }
    } else {
      const half = fromPolar(obj.length * 0.5, obj.angle);
      const a = worldToScreen(viewport, subVec2(obj.center, half));
      const b = worldToScreen(viewport, addVec2(obj.center, half));
      if (distancePointToSegment(screenPoint, a, b) <= HIT_RADIUS_PX) {
        return obj.id;
      }
    }
  }
  return null;
}

function drawSurfaceObject(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  surface: SurfaceObject,
  isSelected: boolean,
): void {
  const half = fromPolar(surface.length * 0.5, surface.angle);
  const a = worldToScreen(viewport, subVec2(surface.center, half));
  const b = worldToScreen(viewport, addVec2(surface.center, half));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenPx = Math.hypot(dx, dy);
  if (lenPx < 4) return;

  const ux = dx / lenPx;
  const uy = dy / lenPx;
  let nx = -uy;
  let ny = ux;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }

  ctx.save();
  if (isSelected) {
    ctx.strokeStyle = LAB_COLORS.selectionHalo;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  ctx.strokeStyle = LAB_COLORS.surfaceHatch;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = 6; d <= lenPx - 6; d += SURFACE_HATCH_SPACING_PX) {
    const px = a.x + ux * d;
    const py = a.y + uy * d;
    ctx.moveTo(px, py);
    ctx.lineTo(
      px + (nx - ux * 0.5) * SURFACE_HATCH_LEN_PX,
      py + (ny - uy * 0.5) * SURFACE_HATCH_LEN_PX,
    );
  }
  ctx.stroke();

  ctx.strokeStyle = LAB_COLORS.surfaceStroke;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  if (surface.label.trim().length > 0) {
    ctx.font = `10.5px ${LAB_MONO_FONT}`;
    ctx.fillStyle = LAB_COLORS.axisText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(surface.label, (a.x + b.x) * 0.5 + nx * 16, (a.y + b.y) * 0.5 + ny * 16);
  }
  ctx.restore();
}

function drawBodyObject(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  body: BodyObject,
  isSelected: boolean,
): void {
  const center = worldToScreen(viewport, body.position);
  const radiusPx = Math.max(8, body.radius * viewport.pixelsPerMeter);
  const accent = ROLE_COLORS[body.role];

  ctx.save();
  if (isSelected) {
    ctx.strokeStyle = LAB_COLORS.selectionHalo;
    ctx.lineWidth = 4;
    if (body.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(center.x, center.y, radiusPx + 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(
        center.x - radiusPx - 4,
        center.y - radiusPx - 4,
        (radiusPx + 4) * 2,
        (radiusPx + 4) * 2,
      );
    }
  }

  ctx.fillStyle = `${accent}26`;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  if (body.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(center.x, center.y, radiusPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect(center.x - radiusPx, center.y - radiusPx, radiusPx * 2, radiusPx * 2);
    ctx.strokeRect(center.x - radiusPx, center.y - radiusPx, radiusPx * 2, radiusPx * 2);
  }

  if (body.label.trim().length > 0) {
    ctx.font = `600 11px ${LAB_MONO_FONT}`;
    ctx.fillStyle = LAB_COLORS.labelText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(body.label, center.x, center.y);
  }
  ctx.restore();
}

function drawVectorObject(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  obj: VectorObject,
  isSelected: boolean,
  showTipBadge: boolean,
): void {
  const geom = getVectorGeometry(obj);
  const tail = worldToScreen(viewport, geom.origin);
  const tip = worldToScreen(viewport, geom.tip);
  const color = ROLE_COLORS[obj.role];

  if (obj.showProjections && geom.magnitudeMeters > 1e-6) {
    const corner = worldToScreen(viewport, vec2(geom.tip.x, geom.origin.y));
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.25;
    if (distanceVec2(tail, corner) >= 8) {
      ctx.strokeStyle = LAB_COLORS.projectionX;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(corner.x, corner.y);
      ctx.stroke();
    }
    if (distanceVec2(corner, tip) >= 8) {
      ctx.strokeStyle = LAB_COLORS.projectionY;
      ctx.beginPath();
      ctx.moveTo(corner.x, corner.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawScreenVectorArrow(ctx, tail, tip, {
    color,
    label: obj.label,
    isSelected,
  });

  ctx.save();
  ctx.fillStyle = isSelected ? color : LAB_COLORS.originDot;
  ctx.beginPath();
  ctx.arc(tail.x, tail.y, isSelected ? 4 : 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (showTipBadge && geom.magnitudeMeters > 1e-6) {
    const dx = tip.x - tail.x;
    const dy = tip.y - tail.y;
    const badge = `(${formatNumber(geom.tip.x, 2)}, ${formatNumber(geom.tip.y, 2)}) m`;
    drawLabBadge(ctx, viewport, badge, tip, dx >= 0 ? 10 : -110, dy <= 0 ? -25 : 6);
  }
}

export function renderSandboxCanvas(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  mode: CanvasMode,
  objects: readonly SceneObject[],
  selectedId: string | null,
): void {
  drawCanvasBackdrop(ctx, viewport, mode);

  for (const obj of objects) {
    if (obj.kind === 'surface') {
      drawSurfaceObject(ctx, viewport, obj, obj.id === selectedId);
    }
  }
  for (const obj of objects) {
    if (obj.kind === 'body') {
      drawBodyObject(ctx, viewport, obj, obj.id === selectedId);
    }
  }
  const showCoords = mode !== 'blank';
  for (const obj of objects) {
    if (obj.kind === 'vector') {
      drawVectorObject(
        ctx,
        viewport,
        obj,
        obj.id === selectedId,
        showCoords && (obj.id === selectedId || objects.length === 1),
      );
    }
  }
}
