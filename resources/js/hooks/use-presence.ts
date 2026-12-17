import { useEffect, useState } from 'react';

const DURATION = 300;

/** Keeps something on the page until its closing animation has played. */
export function usePresence(open: boolean) {
    const [settled, setSettled] = useState(open);

    useEffect(() => {
        const timer = window.setTimeout(() => setSettled(open), DURATION);

        return () => window.clearTimeout(timer);
    }, [open]);

    return { present: open || settled, moving: open !== settled };
}
