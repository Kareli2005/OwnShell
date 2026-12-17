import { Search } from 'lucide-react';
import { useState } from 'react';
import type { Session } from '@/components/agent/types';
import { cn } from '@/lib/utils';

type Props = {
    sessions: Session[];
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

export default function ChatList({ sessions, active, onOpen }: Props) {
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
            <label className="mx-3 mt-1 flex items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground focus-within:bg-sidebar-accent">
                <Search className="size-4 shrink-0" />
                <input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder="Search chats"
                    aria-label="Search chats"
                    className="h-9 w-full min-w-0 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
                />
            </label>
            <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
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
                                    'block w-full truncate rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-sidebar-accent',
                                    id === active &&
                                        'bg-sidebar-accent font-medium',
                                )}
                            >
                                {title}
                            </button>
                        ))}
                    </section>
                ))}
                {groups.size === 0 && (
                    <p className="px-2 pt-4 text-sm text-muted-foreground">
                        {filter ? 'No chat matches.' : 'No chats yet.'}
                    </p>
                )}
            </nav>
        </>
    );
}
