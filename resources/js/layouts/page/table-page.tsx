import type { ReactNode } from 'react';
import BasePage from '@/layouts/page/base-page';
import type { BasePageProps } from '@/layouts/page/base-page';
import { cn } from '@/lib/utils';

export type Column<T> = {
    key: string;
    header: ReactNode;
    cell: (item: T) => ReactNode;
    className?: string;
};

type Props<T> = Omit<BasePageProps, 'children'> & {
    columns: Column<T>[];
    items: T[];
    itemKey: (item: T) => string | number;
    empty: string;
    toolbar?: ReactNode;
};

/** A page that shows its items as rows of a table. */
export default function TablePage<T>({
    columns,
    items,
    itemKey,
    empty,
    toolbar,
    ...page
}: Props<T>) {
    return (
        <BasePage {...page}>
            <div className="flex flex-col gap-4">
                {toolbar}

                <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/40 text-left text-muted-foreground">
                            <tr>
                                {columns.map(({ key, header, className }) => (
                                    <th
                                        key={key}
                                        className={cn(
                                            'px-4 py-3 font-medium whitespace-nowrap',
                                            className,
                                        )}
                                    >
                                        {header}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item) => (
                                <tr
                                    key={itemKey(item)}
                                    className="border-t transition-colors hover:bg-muted/40"
                                >
                                    {columns.map(({ key, cell, className }) => (
                                        <td
                                            key={key}
                                            className={cn(
                                                'px-4 py-3 align-middle',
                                                className,
                                            )}
                                        >
                                            {cell(item)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                            {items.length === 0 && (
                                <tr className="border-t">
                                    <td
                                        colSpan={columns.length}
                                        className="px-4 py-8 text-center text-muted-foreground"
                                    >
                                        {empty}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </BasePage>
    );
}
