import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type Props = { phone: boolean; children: ReactNode };

/** Placeholder messages shown while a chat is being opened. */
export default function ChatSkeleton({ phone, children }: Props) {
    return (
        <>
            <div
                role="status"
                aria-label="Loading the chat"
                className={cn(
                    'min-h-0 flex-1 animate-in overflow-hidden px-4 fade-in-0',
                    phone && 'px-3',
                )}
            >
                <div className="mx-auto max-w-3xl space-y-6 pt-6">
                    <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-11/12" />
                        <Skeleton className="h-4 w-4/5" />
                        <Skeleton className="h-4 w-3/5" />
                    </div>
                    <Skeleton className="ml-auto h-10 w-1/3 rounded-2xl" />
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-10/12" />
                        <Skeleton className="h-4 w-9/12" />
                    </div>
                </div>
            </div>
            <div className={cn('px-4 pb-4', phone && 'px-2 pb-2')}>
                {children}
            </div>
        </>
    );
}
