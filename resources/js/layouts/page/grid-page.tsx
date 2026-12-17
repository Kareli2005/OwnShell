import type { ReactNode } from 'react';
import BasePage from '@/layouts/page/base-page';
import type { BasePageProps } from '@/layouts/page/base-page';

type Props<T> = Omit<BasePageProps, 'children'> & {
    items: T[];
    itemKey: (item: T) => string | number;
    renderItem: (item: T) => ReactNode;
    empty: string;
    toolbar?: ReactNode;
};

/** A page that shows its items as a grid of cards. */
export default function GridPage<T>({
    items,
    itemKey,
    renderItem,
    empty,
    toolbar,
    ...page
}: Props<T>) {
    return (
        <BasePage {...page}>
            <div className="flex flex-col gap-6">
                {toolbar}

                {items.length === 0 && (
                    <p className="text-sm text-muted-foreground">{empty}</p>
                )}

                <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {items.map((item) => (
                        <li key={itemKey(item)} className="min-w-0">
                            {renderItem(item)}
                        </li>
                    ))}
                </ul>
            </div>
        </BasePage>
    );
}
