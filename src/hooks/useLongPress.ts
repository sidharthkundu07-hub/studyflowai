import { useRef, useCallback } from "react";

export function useLongPress(callback: () => void, ms = 500) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  const startPos = useRef<{ x: number; y: number } | null>(null);

  const start = useCallback((e: React.PointerEvent) => {
    fired.current = false;
    startPos.current = { x: e.clientX, y: e.clientY };
    timer.current = window.setTimeout(() => {
      fired.current = true;
      callback();
    }, ms);
  }, [callback, ms]);

  const cancel = useCallback(() => {
    if (timer.current != null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    startPos.current = null;
  }, []);

  const move = useCallback((e: React.PointerEvent) => {
    if (!startPos.current || timer.current == null) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;
    // Cancel long-press as soon as the user starts scrolling/swiping
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  return {
    onPointerDown: start,
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onPointerMove: move,
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); callback(); },
  };
}
