import { useState } from 'react';
import type { PointerEvent } from 'react';

/** A panel size that is changed by dragging its edge and remembered in this browser. */
export function useResize(
    key: string,
    initial: number,
    [min, max]: [number, number],
    size: (event: globalThis.PointerEvent) => number,
) {
    const [value, setValue] = useState(
        () => Number(localStorage.getItem(key)) || initial,
    );

    const onPointerDown = (down: PointerEvent) => {
        down.preventDefault();

        const move = (event: globalThis.PointerEvent) => {
            const next = Math.min(max, Math.max(min, size(event)));
            setValue(next);
            localStorage.setItem(key, String(next));
        };
        const stop = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', stop);
        };

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', stop);
    };

    return { value, onPointerDown };
}
