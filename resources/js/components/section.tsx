import type { LucideIcon } from 'lucide-react';
import type { PropsWithChildren } from 'react';

type Props = PropsWithChildren<{
    id: string;
    icon: LucideIcon;
    title: string;
    description: string;
}>;

export default function Section({
    id,
    icon: Icon,
    title,
    description,
    children,
}: Props) {
    return (
        <section
            id={id}
            className="animate-in scroll-mt-4 overflow-hidden rounded-xl border bg-card shadow-xs fade-in slide-in-from-bottom-2"
        >
            <header className="flex items-center gap-3 border-b px-6 py-4">
                <span className="rounded-lg bg-muted p-2">
                    <Icon className="size-4" />
                </span>
                <div>
                    <h2 className="font-medium">{title}</h2>
                    <p className="text-sm text-muted-foreground">
                        {description}
                    </p>
                </div>
            </header>
            <div className="p-6">{children}</div>
        </section>
    );
}
