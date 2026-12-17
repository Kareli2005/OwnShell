import { Head, router } from '@inertiajs/react';
import { LoaderCircle, PanelLeft, SquarePen } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Composer from '@/components/agent/composer';
import Markdown from '@/components/agent/markdown';
import PermissionCard from '@/components/agent/permission-card';
import ToolCard from '@/components/agent/tool-card';
import type { Session } from '@/components/agent/types';
import { useAgent } from '@/components/agent/use-agent';
import AppLogo from '@/components/app-logo';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { sessions as sessionsRoute } from '@/routes/agent';
import { show } from '@/routes/projects';

type Props = {
    projectName: string;
    environment: { id: number; name: string };
    path: string;
};

const chatInUrl = () =>
    new URLSearchParams(window.location.search).get('chat') ??
    crypto.randomUUID();

export default function Agent({ projectName: name, environment, path }: Props) {
    const project: [number, string] = [environment.id, name];
    const [chatId, setChatId] = useState(chatInUrl);
    const [history, setHistory] = useState<Session[]>([]);
    const [sidebar, setSidebar] = useState(() => window.innerWidth >= 768);
    const chat = useAgent(project, chatId);
    const scroller = useRef<HTMLDivElement>(null);
    const follow = useRef(true);
    const empty = chat.items.length === 0;

    const refresh = useCallback(
        () =>
            api<Session[]>(sessionsRoute([environment.id, name]))
                .then(setHistory)
                .catch(() => {}),
        [environment.id, name],
    );

    useEffect(() => {
        if (!chat.running) {
            void refresh();
        }
    }, [chat.running, chatId, refresh]);

    useEffect(() => {
        const url = new URL(window.location.href);
        url.searchParams.set('chat', chatId);
        router.replace({
            url: url.pathname + url.search,
            preserveState: true,
            preserveScroll: true,
        });
        follow.current = true;
    }, [chatId]);

    useEffect(() => {
        if (follow.current && scroller.current) {
            scroller.current.scrollTop = scroller.current.scrollHeight;
        }
    }, [chat.items]);

    const composer = (
        <Composer
            ready={chat.ready}
            running={chat.running}
            mode={chat.mode}
            model={chat.model}
            onSubmit={(text) => {
                follow.current = true;
                chat.submit(text);
            }}
            onStop={chat.stop}
            onMode={chat.setMode}
            onModel={chat.setModel}
        />
    );
    const problem = chat.error && (
        <p className="text-center text-sm text-destructive">{chat.error}</p>
    );

    return (
        <div className="flex h-dvh overflow-hidden">
            <Head title={`${name} - Agent`} />

            {sidebar && (
                <aside className="flex w-64 shrink-0 flex-col border-r bg-muted/40">
                    <a
                        href={dashboard().url}
                        target="_blank"
                        rel="noopener"
                        aria-label="Dashboard"
                        className="flex items-center gap-1 px-3 py-3"
                    >
                        <AppLogo />
                    </a>
                    <div className="px-2">
                        <Button
                            variant="outline"
                            className="w-full justify-start"
                            onClick={() => setChatId(crypto.randomUUID())}
                        >
                            <SquarePen />
                            New chat
                        </Button>
                    </div>
                    <p className="px-3 pt-4 pb-1 text-xs text-muted-foreground">
                        Chats
                    </p>
                    <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
                        {history.map(({ id, title }) => (
                            <button
                                key={id}
                                type="button"
                                title={title}
                                onClick={() => setChatId(id)}
                                className={cn(
                                    'block w-full truncate rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted',
                                    id === chatId && 'bg-muted font-medium',
                                )}
                            >
                                {title}
                            </button>
                        ))}
                        {history.length === 0 && (
                            <p className="px-2 text-sm text-muted-foreground">
                                No chats yet.
                            </p>
                        )}
                    </nav>
                </aside>
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex items-center gap-2 px-3 py-2 text-sm">
                    <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label="Toggle the chat list"
                        onClick={() => setSidebar(!sidebar)}
                    >
                        <PanelLeft />
                    </Button>
                    <a
                        href={show(project).url}
                        target="_blank"
                        rel="noopener"
                        className="truncate font-medium hover:underline"
                    >
                        {name}
                    </a>
                    <span
                        className="truncate text-muted-foreground"
                        title={path}
                    >
                        {environment.name}
                    </span>
                    {!chat.ready && (
                        <LoaderCircle className="ml-auto size-4 animate-spin text-muted-foreground" />
                    )}
                </header>

                {empty ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-24">
                        <h1 className="text-center text-2xl font-medium">
                            What should we work on in {name}?
                        </h1>
                        <div className="w-full max-w-3xl space-y-2">
                            {composer}
                            {problem}
                        </div>
                    </div>
                ) : (
                    <>
                        <div
                            ref={scroller}
                            className="min-h-0 flex-1 overflow-y-auto px-4"
                            onScroll={({ currentTarget: box }) =>
                                (follow.current =
                                    box.scrollHeight -
                                        box.scrollTop -
                                        box.clientHeight <
                                    80)
                            }
                        >
                            <div className="mx-auto max-w-3xl space-y-4 py-4">
                                {chat.items.map((item) =>
                                    item.kind === 'user' ? (
                                        <div
                                            key={item.id}
                                            className="flex justify-end"
                                        >
                                            <p className="max-w-[85%] rounded-2xl bg-muted px-4 py-2 break-words whitespace-pre-wrap">
                                                {item.text}
                                            </p>
                                        </div>
                                    ) : item.kind === 'text' ? (
                                        <Markdown
                                            key={item.id}
                                            text={item.text ?? ''}
                                        />
                                    ) : item.kind === 'tool' ? (
                                        <ToolCard
                                            key={item.id}
                                            item={item}
                                            running={chat.running}
                                        />
                                    ) : item.kind === 'permission' ? (
                                        item.status === 'pending' && (
                                            <PermissionCard
                                                key={item.id}
                                                item={item}
                                                onAnswer={(answer) =>
                                                    chat.answer(item.id, answer)
                                                }
                                            />
                                        )
                                    ) : (
                                        <p
                                            key={item.id}
                                            className={cn(
                                                'text-sm',
                                                item.error
                                                    ? 'text-destructive'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {item.text}
                                        </p>
                                    ),
                                )}
                                {chat.running && (
                                    <LoaderCircle
                                        className="size-4 animate-spin text-muted-foreground"
                                        aria-label="Working"
                                    />
                                )}
                            </div>
                        </div>
                        <div className="px-4 pb-4">
                            <div className="mx-auto max-w-3xl space-y-2">
                                {problem}
                                {composer}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
