import { Head } from '@inertiajs/react';
import type { PropsWithChildren, ReactNode } from 'react';
import Heading from '@/components/heading';

export type BasePageProps = PropsWithChildren<{
    title: string;
    description?: string;
    actions?: ReactNode;
}>;

export default function BasePage({
    title,
    description,
    actions,
    children,
}: BasePageProps) {
    return (
        <>
            <Head title={title} />
            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col p-4 md:p-6">
                <div className="mb-6 flex flex-wrap items-start justify-between gap-4 md:mb-8">
                    <Heading title={title} description={description} />
                    {actions}
                </div>
                {children}
            </div>
        </>
    );
}
