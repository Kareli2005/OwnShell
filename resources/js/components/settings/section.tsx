import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';

type Props = PropsWithChildren<{
    id: string;
    title: string;
    description: string;
}>;

export default function Section({ id, title, description, children }: Props) {
    return (
        <section
            id={id}
            className="scroll-mt-4 space-y-4 rounded-xl border border-sidebar-border/70 p-6 dark:border-sidebar-border"
        >
            <Heading variant="small" title={title} description={description} />
            {children}
        </section>
    );
}
