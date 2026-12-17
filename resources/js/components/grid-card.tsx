import { Link } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import type { PropsWithChildren, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = PropsWithChildren<{
    icon: LucideIcon;
    title: string;
    href?: InertiaLinkProps['href'];
    badge?: ReactNode;
    select?: ReactNode;
    actions?: ReactNode;
}>;

export default function GridCard({
    icon: Icon,
    title,
    href,
    badge,
    select,
    actions,
    children,
}: Props) {
    return (
        <article
            className={cn(
                'relative flex h-full flex-col rounded-xl border bg-card shadow-xs',
                href && 'transition-colors hover:bg-muted/50',
            )}
        >
            <div className="flex items-center justify-between gap-3 p-4 pb-3">
                <span className="rounded-lg bg-muted p-2">
                    <Icon className="size-5" />
                </span>
                {badge}
            </div>

            <div className="min-w-0 flex-1 space-y-1 px-4 pb-4">
                <h3 className="truncate font-semibold">
                    {href ? (
                        <Link
                            href={href}
                            className="after:absolute after:inset-0"
                        >
                            {title}
                        </Link>
                    ) : (
                        title
                    )}
                </h3>
                {children}
            </div>

            {(select || actions) && (
                <div className="flex min-h-12 items-center justify-between gap-2 border-t px-4 py-1.5">
                    <div className="flex items-center gap-2">{select}</div>
                    <div className="relative flex">{actions}</div>
                </div>
            )}
        </article>
    );
}
