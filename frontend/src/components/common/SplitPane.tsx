import React, { useCallback, useRef } from 'react';
import { useUiStore } from '../../stores/useUiStore';

/**
 * Pointer-drag hook for single-edge resizing (sidebar width, window columns).
 * Calls `onMove` with the pointer position while dragging and `onEnd` once on
 * release. Returns the props to spread onto the handle element.
 */
export function useDragResize(
  onMove: (clientX: number, clientY: number) => void,
  onEnd?: () => void
) {
  const dragging = useRef(false);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    dragging.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // A cancelled/synthetic pointer can't be captured; dragging still works
      // for as long as the pointer stays over the handle.
    }
    e.preventDefault();
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return;
      onMove(e.clientX, e.clientY);
    },
    [onMove]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging.current) return;
      dragging.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* capture may never have been taken */
      }
      onEnd?.();
    },
    [onEnd]
  );

  return { onPointerDown, onPointerMove, onPointerUp };
}

interface SplitPaneProps {
  direction: 'horizontal' | 'vertical';
  /** Persist the fraction under this key in useUiStore.splitSizes. */
  storageKey?: string;
  defaultFraction?: number;
  minFraction?: number;
  maxFraction?: number;
  className?: string;
  children: [React.ReactNode, React.ReactNode];
}

/**
 * Two resizable panes separated by a drag divider. The first pane gets
 * `fraction` of the container; both panes clip their own overflow.
 */
export const SplitPane: React.FC<SplitPaneProps> = ({
  direction,
  storageKey,
  defaultFraction = 0.5,
  minFraction = 0.15,
  maxFraction = 0.85,
  className = '',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stored = useUiStore((s) => (storageKey ? s.splitSizes[storageKey] : undefined));
  const setSplitSize = useUiStore((s) => s.setSplitSize);
  const [localFraction, setLocalFraction] = React.useState(defaultFraction);

  const fraction = Math.min(maxFraction, Math.max(minFraction, stored ?? localFraction));
  const isHorizontal = direction === 'horizontal';

  const applyPointer = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const raw = isHorizontal
        ? (clientX - rect.left) / rect.width
        : (clientY - rect.top) / rect.height;
      const next = Math.min(maxFraction, Math.max(minFraction, raw));
      if (storageKey) setSplitSize(storageKey, next);
      else setLocalFraction(next);
    },
    [isHorizontal, minFraction, maxFraction, storageKey, setSplitSize]
  );

  const handleProps = useDragResize(applyPointer);

  return (
    <div
      ref={containerRef}
      className={`flex min-w-0 min-h-0 ${isHorizontal ? 'flex-row' : 'flex-col'} ${className}`}
    >
      <div
        className="min-w-0 min-h-0 overflow-hidden flex flex-col"
        style={{ flexBasis: `${fraction * 100}%`, flexGrow: 0, flexShrink: 0 }}
      >
        {children[0]}
      </div>

      <div
        role="separator"
        aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
        {...handleProps}
        className={`shrink-0 bg-outline-variant/60 hover:bg-primary active:bg-primary transition-colors ${
          isHorizontal ? 'w-[5px] cursor-col-resize' : 'h-[5px] cursor-row-resize'
        }`}
        style={{ touchAction: 'none' }}
      />

      <div className="flex-1 min-w-0 min-h-0 overflow-hidden flex flex-col">{children[1]}</div>
    </div>
  );
};
