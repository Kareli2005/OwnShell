import { Search } from 'lucide-react';
import { useState } from 'react';
import type { Session } from '@/components/agent/types';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type Props = {
    sessions: Session[];
    loading?: boolean;
    active: string;
    onOpen: (id: string) => void;
};

/** Name the period a chat was last used in. */
function period(modified: number): string {
    const midnight = new Date().setHours(0, 0, 0, 0) / 1000;
    const day = 86400;

    return modified >= midnight
        ? 'Today'
        : modified >= midnight - day
          ? 'Yesterday'
          : modified >= midnight - 7 * day
            ? 'Last 7 days'
            : 'Older';
}

export default function ChatList({ sessions, loading, active, onOpen }: Props) {
    const [filter, setFilter] = useState('');
    const groups = new Map<string, Session[]>();

    sessions
        .filter(({ title }) =>
            title.toLowerCase().includes(filter.trim().toLowerCase()),
        )
        .forEach((session) => {
            const name = period(session.modified);
            groups.set(name, [...(groups.get(name) ?? []), session]);
        });

    return (
        <>
            <div className="relative px-3 pt-2 pb-1">
                <Search className="pointer-events-none absolute top-4 left-5.5 size-4 text-muted-foreground pointer-coarse:top-5.5" />
                <Input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder="Search chats"
                    aria-label="Search chats"
                    className="h-8 bg-background pl-8 pointer-coarse:h-11"
                />
            </div>
            <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
                {loading && (
                    <div className="space-y-2 px-2 pt-4" role="status">
                        {[70, 90, 55, 80, 65].map((width) => (
                            <Skeleton
                                key={width}
                                className="h-6"
                                style={{ width: `${width}%` }}
                            />
                        ))}
                    </div>
                )}
                {[...groups].map(([name, list]) => (
                    <section key={name}>
                        <h2 className="px-2 pt-4 pb-1 text-xs text-muted-foreground">
                            {name}
                        </h2>
                        {list.map(({ id, title }) => (
                            <button
                                key={id}
                                type="button"
                                title={title}
                                aria-current={id === active || undefined}
                                onClick={() => onOpen(id)}
                                className={cn(
                                    'block w-full truncate rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-sidebar-accent pointer-coarse:py-3',
                                    id === active &&
                                        'bg-sidebar-accent font-medium',
                                )}
                            >
                                {title}
                            </button>
                        ))}
                    </section>
                ))}
                {!loading && groups.size === 0 && (
                    <p className="px-2 pt-4 text-sm text-muted-foreground">
                        {filter ? 'No chat matches.' : 'No chats yet.'}
                    </p>
                )}
            </nav>
        </>
    );
}
