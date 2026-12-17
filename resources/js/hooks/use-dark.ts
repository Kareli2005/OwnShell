import { useSyncExternalStore } from 'react';

const subscribe = (changed: () => void) => {
    const observer = new MutationObserver(changed);

    observer.observe(document.documentElement, { attributeFilter: ['class'] });

    return () => observer.disconnect();
};

const isDark = () => document.documentElement.classList.contains('dark');

/** Whether the app is showing its dark theme right now. */
export function useDark(): boolean {
    return useSyncExternalStore(subscribe, isDark, () => false);
}
