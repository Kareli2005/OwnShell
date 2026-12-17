import type { ReactNode } from 'react';
import { usePresence } from '@/hooks/use-presence';
import { cn } from '@/lib/utils';

/** Unfolds its content to its own height and folds it away again. */
export default function Reveal({
    open,
    children,
}: {
    open: boolean;
    children: ReactNode;
}) {
    const { present } = usePresence(open);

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
            <div className="min-h-0 overflow-hidden">{present && children}</div>
        </div>
    );
}
