import { useEffect, useRef, useState } from 'react';
import type { SandboxVectorObservables } from '../physics/scenes/sandboxVector';
import { renderSandboxVectorScene } from '../scene/renderSandboxVector';
import {
  createDefaultViewport,
  panViewportByScreenDelta,
  screenToWorld,
  zoomViewportAtScreenPoint,
  type ViewportState,
} from '../scene/viewport';
import { formatNumber } from '../shared/format';
import { vec2, type Vec2 } from '../shared/vec2';

/** Multiplicative zoom factor applied per standard mouse-wheel notch. */
const WHEEL_ZOOM_STEP = 1.12;

interface ViewportCanvasProps {
  readonly observables: SandboxVectorObservables;
  readonly resetViewSignal: number;
}

export function ViewportCanvas({ observables, resetViewSignal }: ViewportCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragOriginRef = useRef<Vec2 | null>(null);

  const [viewport, setViewport] = useState<ViewportState>(() => createDefaultViewport(800, 600));
  const [pointerWorld, setPointerWorld] = useState<Vec2 | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Sync viewport dimensions with container via ResizeObserver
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

  // Re-center camera when requested by toolbar
  useEffect(() => {
    if (resetViewSignal === 0) {
      return;
    }
    setViewport((prev) => createDefaultViewport(prev.widthPx, prev.heightPx));
  }, [resetViewSignal]);

  // Draw scene on HiDPI canvas whenever viewport or simulation observables change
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
    const backingWidth = Math.max(1, Math.round(viewport.widthPx * dpr));
    const backingHeight = Math.max(1, Math.round(viewport.heightPx * dpr));

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
    }

    // Reset transform every frame so DPR scaling never compounds
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderSandboxVectorScene(ctx, viewport, observables);
  }, [viewport, observables]);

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
    dragOriginRef.current = point;
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = getLocalPoint(event.clientX, event.clientY);
    if (!point) {
      return;
    }

    if (dragOriginRef.current) {
      const delta = vec2(point.x - dragOriginRef.current.x, point.y - dragOriginRef.current.y);
      dragOriginRef.current = point;
      setViewport((prev) => {
        const next = panViewportByScreenDelta(prev, delta);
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
    dragOriginRef.current = null;
    setIsDragging(false);
  };

  const handlePointerLeave = () => {
    if (!dragOriginRef.current) {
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
    setViewport((prev) => createDefaultViewport(prev.widthPx, prev.heightPx));
  };

  return (
    <div ref={containerRef} className="viewport-stage">
      <canvas
        ref={canvasRef}
        className={isDragging ? 'viewport-canvas viewport-canvas--dragging' : 'viewport-canvas'}
        style={{ width: `${viewport.widthPx}px`, height: `${viewport.heightPx}px` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />

      <div className="viewport-hud" aria-live="off">
        <span>Масштаб: {Math.round(viewport.pixelsPerMeter)} px/m</span>
        {pointerWorld ? (
          <span>
            Курсор: ({formatNumber(pointerWorld.x, 2)}, {formatNumber(pointerWorld.y, 2)}) m
          </span>
        ) : (
          <span>Перетаскивание: панорама · Колесо: зум · Двойной клик: центр</span>
        )}
      </div>
    </div>
  );
}
