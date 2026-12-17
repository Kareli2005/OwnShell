import { useEffect, useRef } from 'react';

/** Handles the IDE shortcuts before the editor sees them. Keys are matched by position, so any keyboard layout works. */
export function useShortcuts(shortcuts: Record<string, () => void>) {
    const latest = useRef(shortcuts);

    useEffect(() => {
        latest.current = shortcuts;
    });

    useEffect(() => {
        const handle = (event: KeyboardEvent) => {
            const modifier =
                event.ctrlKey || event.metaKey
                    ? 'mod+'
                    : event.altKey
                      ? 'alt+'
                      : '';

            if (!modifier || (event.ctrlKey && event.altKey)) {
                return;
            }

            const name = modifier + event.code;
            const target = event.target as HTMLElement;
            const inTerminal = target.closest('.xterm') !== null;

            if (
                !latest.current[name] ||
                target.closest('[role="dialog"]') ||
                (inTerminal && name !== 'mod+Backquote')
            ) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            latest.current[name]();
        };

        window.addEventListener('keydown', handle, true);

        return () => window.removeEventListener('keydown', handle, true);
    }, []);
}
