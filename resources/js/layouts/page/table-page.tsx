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
                    <table className="w-full text-sm max-md:block">
                        <thead className="bg-muted/40 text-left text-muted-foreground max-md:hidden">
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
                        <tbody className="max-md:block">
                            {items.map((item) => (
                                <tr
                                    key={itemKey(item)}
                                    className="border-t transition-colors hover:bg-muted/40 max-md:block max-md:py-2 max-md:first:border-t-0"
                                >
                                    {columns.map(
                                        ({ key, header, cell, className }) => (
                                            <td
                                                key={key}
                                                className={cn(
                                                    'px-4 py-3 align-middle',
                                                    className,
                                                    'max-md:flex max-md:w-auto max-md:items-center max-md:justify-between max-md:gap-4 max-md:py-1.5 max-md:empty:hidden',
                                                )}
                                            >
                                                {typeof header === 'string' &&
                                                    key !== 'name' && (
                                                        <span className="shrink-0 text-muted-foreground md:hidden">
                                                            {header}
                                                        </span>
                                                    )}
                                                <div
                                                    className={cn(
                                                        'min-w-0 md:contents',
                                                        key !== 'name' &&
                                                            key !== 'select' &&
                                                            'max-md:ml-auto max-md:text-right',
                                                    )}
                                                >
                                                    {cell(item)}
                                                </div>
                                            </td>
                                        ),
                                    )}
                                </tr>
                            ))}
                            {items.length === 0 && (
                                <tr className="border-t max-md:block max-md:border-t-0">
                                    <td
                                        colSpan={columns.length}
                                        className="px-4 py-8 text-center text-muted-foreground max-md:block"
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
