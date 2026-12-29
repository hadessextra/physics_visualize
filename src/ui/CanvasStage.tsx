import { useEffect, useRef, useState } from 'react';
import type { SceneObject } from '../physics/sandboxScene';
import {
  createDefaultViewport,
  hitTestObject,
  panViewportByScreenDelta,
  renderSandboxCanvas,
  screenToWorld,
  zoomViewportAtScreenPoint,
  type AxisConfig,
  type CanvasMode,
  type ViewportState,
} from '../scene/canvas2d';
import { formatNumber, vec2, type Vec2 } from '../shared/math';

/** Multiplicative zoom step per standard mouse wheel notch. */
const WHEEL_ZOOM_STEP = 1.12;

interface CanvasStageProps {
  readonly mode: CanvasMode;
  readonly axis: AxisConfig;
  readonly objects: readonly SceneObject[];
  readonly selectedId: string | null;
  readonly resetViewSignal: number;
  readonly onSelectObject: (id: string | null) => void;
  readonly onMoveObject: (id: string, worldPos: Vec2) => void;
}

export function CanvasStage({
  mode,
  axis,
  objects,
  selectedId,
  resetViewSignal,
  onSelectObject,
  onMoveObject,
}: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPointerRef = useRef<Vec2 | null>(null);
  const draggedObjectIdRef = useRef<string | null>(null);

  const [viewport, setViewport] = useState<ViewportState>(() =>
    createDefaultViewport(800, 600, axis),
  );
  const [pointerWorld, setPointerWorld] = useState<Vec2 | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);

  // Keep viewport axis config in sync with sidebar settings
  useEffect(() => {
    setViewport((prev) => ({ ...prev, axis }));
  }, [axis]);

  // Keep canvas size synced with container
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const widthPx = Math.max(1, Math.floor(rect.width));
      const heightPx = Math.max(1, Math.floor(rect.height));
      setViewport((prev) =>
        prev.widthPx === widthPx && prev.heightPx === heightPx
          ? prev
          : { ...prev, widthPx, heightPx },
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Recenter camera on request
  useEffect(() => {
    if (resetViewSignal === 0) {
      return;
    }
    setViewport((prev) => createDefaultViewport(prev.widthPx, prev.heightPx, prev.axis));
  }, [resetViewSignal]);

  // Render Canvas 2D frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const backingW = Math.max(1, Math.round(viewport.widthPx * dpr));
    const backingH = Math.max(1, Math.round(viewport.heightPx * dpr));

    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderSandboxCanvas(ctx, viewport, mode, objects, selectedId);
  }, [viewport, mode, objects, selectedId]);

  const getLocalPoint = (clientX: number, clientY: number): Vec2 | null => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return null;
    }
    const rect = canvas.getBoundingClientRect();
    return vec2(clientX - rect.left, clientY - rect.top);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    lastPointerRef.current = point;
    setIsInteracting(true);

    const hitId = hitTestObject(viewport, objects, point);
    if (hitId) {
      draggedObjectIdRef.current = hitId;
      onSelectObject(hitId);
    } else {
      draggedObjectIdRef.current = null;
      onSelectObject(null);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }

    if (draggedObjectIdRef.current) {
      const worldPos = screenToWorld(viewport, point);
      setPointerWorld(worldPos);
      onMoveObject(draggedObjectIdRef.current, worldPos);
      lastPointerRef.current = point;
      return;
    }

    if (lastPointerRef.current) {
      const prevPoint = lastPointerRef.current;
      lastPointerRef.current = point;
      setViewport((prev) => {
        const next = panViewportByScreenDelta(prev, prevPoint, point);
        setPointerWorld(screenToWorld(next, point));
        return next;
      });
      return;
    }

    setPointerWorld(screenToWorld(viewport, point));
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    lastPointerRef.current = null;
    draggedObjectIdRef.current = null;
    setIsInteracting(false);
  };

  const handlePointerLeave = () => {
    if (!lastPointerRef.current) {
      setPointerWorld(null);
    }
  };

  const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }
    const factor = event.deltaY < 0 ? WHEEL_ZOOM_STEP : 1 / WHEEL_ZOOM_STEP;
    setViewport((prev) => zoomViewportAtScreenPoint(prev, point, factor));
  };

  const handleDoubleClick = () => {
    setViewport((prev) => createDefaultViewport(prev.widthPx, prev.heightPx, prev.axis));
  };

  return (
    <div ref={containerRef} className="canvas-stage">
      <canvas
        ref={canvasRef}
        className={isInteracting ? 'canvas-el canvas-el--dragging' : 'canvas-el'}
        style={{ width: `${viewport.widthPx}px`, height: `${viewport.heightPx}px` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />

      <div className="canvas-hud" aria-live="off">
        <span>SCALE: {Math.round(viewport.pixelsPerMeter)} px/m</span>
        {mode !== 'blank' && pointerWorld ? (
          <span>
            CURSOR: ({formatNumber(pointerWorld.x, 2)}, {formatNumber(pointerWorld.y, 2)}) m
          </span>
        ) : (
          <span>SCROLL: ZOOM · DBL-CLICK: CENTER</span>
        )}
      </div>
    </div>
  );
}
