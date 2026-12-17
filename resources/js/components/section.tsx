import type { PropsWithChildren, ReactNode } from 'react';

type Props = PropsWithChildren<{
    title: string;
    description?: string;
    action?: ReactNode;
    footer?: ReactNode;
}>;

/** A card with a title, an optional control beside it and a footer for buttons. */
export default function Section({
    title,
    description,
    action,
    footer,
    children,
}: Props) {
    return (
        <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
            <header className="flex flex-wrap items-center justify-between gap-4 p-6">
                <div className="space-y-1">
                    <h3 className="leading-none font-semibold">{title}</h3>
                    {description && (
                        <p className="text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {action}
            </header>
            {children && <div className="space-y-4 px-6 pb-6">{children}</div>}
            {footer && (
                <footer className="flex flex-wrap justify-end gap-2 border-t bg-muted/40 px-6 py-3">
                    {footer}
                </footer>
            )}
        </section>
    );
}
