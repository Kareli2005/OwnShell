import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import Section from '@/components/section';
import BasePage from '@/layouts/page/base-page';
import type { BasePageProps } from '@/layouts/page/base-page';
import { cn } from '@/lib/utils';

export type Tab = {
    id: string;
    title: string;
    description: string;
    icon: LucideIcon;
    content: ReactNode;
};

type Props = Omit<BasePageProps, 'children'> & { tabs: Tab[] };

const hash = () => window.location.hash.slice(1);

/** A page that shows one tab at a time, chosen by the address hash. */
export default function TabbedPage({ tabs, ...page }: Props) {
    const [selected, setSelected] = useState(hash);
    const active = tabs.find((tab) => tab.id === selected) ?? tabs[0];

    useEffect(() => {
        const onHashChange = () => setSelected(hash());

        window.addEventListener('hashchange', onHashChange);

        return () => window.removeEventListener('hashchange', onHashChange);
    }, []);

    return (
        <BasePage {...page}>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                <nav
                    aria-label={page.title}
                    className="flex shrink-0 flex-wrap gap-1 lg:sticky lg:top-4 lg:w-48 lg:flex-col"
                >
                    {tabs.map(({ id, title, icon: Icon }) => (
                        <a
                            key={id}
                            href={`#${id}`}
                            aria-current={active.id === id ? 'page' : undefined}
                            className={cn(
                                'flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted hover:text-foreground',
                                active.id === id
                                    ? 'bg-muted font-medium text-foreground'
                                    : 'text-muted-foreground',
                            )}
                        >
                            <Icon className="size-4" />
                            {title}
                        </a>
                    ))}
                </nav>

                <div className="min-w-0 flex-1">
                    <Section key={active.id} {...active}>
                        {active.content}
                    </Section>
                </div>
            </div>
        </BasePage>
    );
}
