import type { ReactNode } from 'react';
import { usePresence } from '@/hooks/use-presence';
import { cn } from '@/lib/utils';

type Props = {
    open: boolean;
    side: 'left' | 'right' | 'bottom';
    /** The width, or the height of a bottom panel, as a CSS length. */
    size: string;
    /** Keep the content while closed, so it does not lose its state. */
    keep?: boolean;
    className?: string;
    children: ReactNode;
};

/** A panel at an edge that slides open and closed; resizing it stays instant. */
export default function SlidePanel({
    open,
    side,
    size,
    keep = false,
    className,
    children,
}: Props) {
    const { present, moving } = usePresence(open);
    const dimension = side === 'bottom' ? 'height' : 'width';

    return (
        <div
            inert={!open}
            className={cn(
                'relative flex shrink-0',
                side === 'left' && 'justify-end',
                moving && 'transition-[width,height] ease-out',
                (moving || !open) && 'overflow-clip',
                className,
            )}
            style={{ [dimension]: open ? size : '0px' }}
        >
            {(present || keep) && (
                <div
                    className={cn(
                        'relative shrink-0',
                        side === 'bottom' ? 'w-full' : 'h-full',
                    )}
                    style={{ [dimension]: size }}
                >
                    {children}
                </div>
            )}
        </div>
    );
}
