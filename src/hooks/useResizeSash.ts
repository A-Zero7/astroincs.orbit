import { useCallback, useRef } from 'react';

/**
 * Hook for a draggable resize sash.
 * direction: "horizontal" (height) or "vertical" (width).
 * clamp: [min, max] in pixels.
 * onResize: callback receiving new size.
 */
export function useResizeSash(
  direction: 'horizontal' | 'vertical',
  initialSize: number,
  clamp: [number, number],
  onResize: (size: number) => void,
) {
  const sizeRef = useRef(initialSize);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startPos = direction === 'vertical' ? e.clientX : e.clientY;
    const startSize = sizeRef.current;

    const onMouseMove = (ev: MouseEvent) => {
      const delta = (direction === 'vertical' ? ev.clientX : ev.clientY) - startPos;
      let newSize = startSize + delta;
      const [min, max] = clamp;
      if (newSize < min) newSize = min;
      if (newSize > max) newSize = max;
      sizeRef.current = newSize;
      onResize(newSize);
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, [direction, clamp, onResize]);

  return { onMouseDown };
}
