import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/utils';

/** Animates the height of its content when it opens and closes. */
export default function Collapse({
    open,
    children,
}: PropsWithChildren<{ open: boolean }>) {
    return (
        <div
            inert={!open}
            className={cn(
                'grid transition-[grid-template-rows,opacity] ease-out',
                open
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0',
            )}
        >
            <div className="min-h-0 min-w-0 overflow-hidden">{children}</div>
        </div>
    );
}
