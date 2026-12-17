import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';

type Props = PropsWithChildren<{
    title: string;
    description?: string;
}>;

/** One titled part of a settings tab. */
export default function Group({ title, description, children }: Props) {
    return (
        <div className="space-y-4">
            <Heading variant="small" title={title} description={description} />
            {children}
        </div>
    );
}
