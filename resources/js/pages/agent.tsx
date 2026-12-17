import { Head, router } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowLeft,
    Code,
    LoaderCircle,
    PanelLeft,
    Plus,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ChatList from '@/components/agent/chat-list';
import Composer from '@/components/agent/composer';
import CopyButton from '@/components/agent/copy-button';
import Markdown from '@/components/agent/markdown';
import PermissionCard from '@/components/agent/permission-card';
import Steps from '@/components/agent/steps';
import type { Item, Session } from '@/components/agent/types';
import { useAgent } from '@/components/agent/use-agent';
import AppLogo from '@/components/app-logo';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { dashboard, ide } from '@/routes';
import { sessions as sessionsRoute } from '@/routes/agent';
import { show } from '@/routes/projects';

type Props = {
    projectName: string;
    environment: { id: number; name: string };
    path: string;
};

const suggestions: [string, string][] = [
    [
        'Explain this project',
        'Explain what this project does and how it is organised.',
    ],
    [
        'Find a bug',
        'Look for a likely bug in this project and explain it before changing anything.',
    ],
    [
        'Write tests',
        'Find important code here without tests and write tests for it.',
    ],
    ['Review my changes', 'Review the uncommitted changes in this project.'],
];

const chatInUrl = () =>
    new URLSearchParams(window.location.search).get('chat') ??
    crypto.randomUUID();

const isWide = () => window.innerWidth >= 768;

/** Put tool calls that follow each other together, leaving out answered requests. */
function toRows(items: Item[]): Item[][] {
    const rows: Item[][] = [];

    items
        .filter(
            ({ kind, status }) => kind !== 'permission' || status === 'pending',
        )
        .forEach((item) => {
            const last = rows.at(-1);

            if (item.kind === 'tool' && last?.[0].kind === 'tool') {
                last.push(item);
            } else {
                rows.push([item]);
            }
        });

    return rows;
}

export default function Agent({ projectName: name, environment, path }: Props) {
    const project: [number, string] = [environment.id, name];
    const [chatId, setChatId] = useState(chatInUrl);
    const [text, setText] = useState('');
    const [history, setHistory] = useState<Session[]>([]);
    const [sidebar, setSidebar] = useState(isWide);
    const [away, setAway] = useState(false);
    const chat = useAgent(project, chatId);
    const scroller = useRef<HTMLDivElement>(null);
    const follow = useRef(true);
    const rows = toRows(chat.items);
    const waiting = chat.items.some(({ status }) => status === 'pending');
    const title = history.find(({ id }) => id === chatId)?.title;

    const refresh = useCallback(
        () =>
            api<Session[]>(sessionsRoute([environment.id, name]))
                .then(setHistory)
                .catch(() => {}),
        [environment.id, name],
    );

    const open = (id: string) => {
        setChatId(id);
        setSidebar((shown) => shown && isWide());
    };

    const toBottom = () => {
        follow.current = true;
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
    };

    useEffect(() => {
        document.documentElement.classList.add('agent-theme');

        return () => document.documentElement.classList.remove('agent-theme');
    }, []);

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
        <div className="mx-auto w-full max-w-3xl space-y-2">
            {chat.error && (
                <p className="text-center text-sm text-destructive-foreground">
                    {chat.error}
                </p>
            )}
            <Composer
                text={text}
                onText={setText}
                ready={chat.ready}
                running={chat.running}
                mode={chat.mode}
                model={chat.model}
                onSubmit={(message) => {
                    follow.current = true;
                    chat.submit(message);
                }}
                onStop={chat.stop}
                onMode={chat.setMode}
                onModel={chat.setModel}
            />
        </div>
    );

    const row = ([item, ...rest]: Item[], last: boolean) => {
        switch (item.kind) {
            case 'user':
                return (
                    <div className="flex justify-end pt-4">
                        <p className="max-w-[85%] rounded-2xl bg-muted px-4 py-2.5 break-words whitespace-pre-wrap">
                            {item.text}
                        </p>
                    </div>
                );
            case 'text':
                return (
                    <div className="group/reply">
                        <Markdown text={item.text ?? ''} />
                        <CopyButton
                            text={() => item.text ?? ''}
                            className="mt-1 -ml-1.5 opacity-0 group-hover/reply:opacity-100 focus-visible:opacity-100"
                        />
                    </div>
                );
            case 'tool':
                return (
                    <Steps
                        items={[item, ...rest]}
                        root={path}
                        running={chat.running && last}
                    />
                );
            case 'permission':
                return (
                    <PermissionCard
                        item={item}
                        root={path}
                        onAnswer={(answer) => chat.answer(item.id, answer)}
                    />
                );
            default:
                return (
                    <p
                        className={cn(
                            'text-sm',
                            item.error
                                ? 'text-destructive-foreground'
                                : 'text-muted-foreground',
                        )}
                    >
                        {item.text}
                    </p>
                );
        }
    };

    const lastRow = rows.findLastIndex(([{ kind }]) => kind !== 'permission');

    return (
        <div className="flex h-dvh overflow-hidden">
            <Head title={`${title ?? name} - Agent`} />

            {sidebar && (
                <>
                    <button
                        type="button"
                        aria-label="Close the chat list"
                        className="fixed inset-0 z-20 bg-black/40 md:hidden"
                        onClick={() => setSidebar(false)}
                    />
                    <aside className="fixed inset-y-0 left-0 z-30 flex w-72 shrink-0 flex-col border-r bg-sidebar md:static">
                        <div className="flex items-center justify-between px-3 py-3">
                            <a
                                href={dashboard().url}
                                target="_blank"
                                rel="noopener"
                                aria-label="Dashboard"
                                className="flex items-center gap-1"
                            >
                                <AppLogo />
                            </a>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
                                aria-label="Hide the chat list"
                                onClick={() => setSidebar(false)}
                            >
                                <PanelLeft />
                            </Button>
                        </div>
                        <button
                            type="button"
                            className="mx-3 flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-sm font-medium transition-colors hover:bg-sidebar-accent"
                            onClick={() => open(crypto.randomUUID())}
                        >
                            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                <Plus className="size-4" />
                            </span>
                            New chat
                        </button>
                        <ChatList
                            sessions={history}
                            active={chatId}
                            onOpen={open}
                        />
                        <a
                            href={show(project).url}
                            className="flex items-center gap-2 border-t px-4 py-3 text-sm hover:bg-sidebar-accent"
                        >
                            <ArrowLeft className="size-4 shrink-0 text-muted-foreground" />
                            <span className="min-w-0">
                                <span className="block truncate font-medium">
                                    {name}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {environment.name}
                                </span>
                            </span>
                        </a>
                    </aside>
                </>
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-14 shrink-0 items-center gap-2 px-3 text-sm">
                    {!sidebar && (
                        <>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
                                aria-label="Show the chat list"
                                onClick={() => setSidebar(true)}
                            >
                                <PanelLeft />
                            </Button>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
                                aria-label="New chat"
                                onClick={() => open(crypto.randomUUID())}
                            >
                                <Plus />
                            </Button>
                        </>
                    )}
                    <p className="min-w-0 flex-1 truncate px-1 font-medium">
                        {rows.length > 0 && (title ?? 'New chat')}
                    </p>
                    {!chat.ready && (
                        <span className="flex items-center gap-2 text-muted-foreground">
                            <LoaderCircle className="size-4 animate-spin" />
                            Connecting
                        </span>
                    )}
                    <Button variant="ghost" size="sm" asChild>
                        <a
                            href={ide(project).url}
                            target="_blank"
                            rel="noopener"
                        >
                            <Code />
                            IDE
                        </a>
                    </Button>
                </header>

                {rows.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-8 overflow-y-auto px-4 pb-28">
                        <h1 className="text-center font-serif text-3xl text-balance sm:text-4xl">
                            What should we build in {name}?
                        </h1>
                        {composer}
                        <div className="flex max-w-3xl flex-wrap justify-center gap-2">
                            {suggestions.map(([label, prompt]) => (
                                <Button
                                    key={label}
                                    size="sm"
                                    variant="outline"
                                    className="rounded-full bg-transparent font-normal shadow-none"
                                    onClick={() => setText(prompt)}
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <>
                        <div
                            ref={scroller}
                            className="min-h-0 flex-1 overflow-y-auto px-4"
                            onScroll={({ currentTarget: box }) => {
                                follow.current =
                                    box.scrollHeight -
                                        box.scrollTop -
                                        box.clientHeight <
                                    80;
                                setAway(!follow.current);
                            }}
                        >
                            <div className="mx-auto max-w-3xl space-y-4 pb-10">
                                {rows.map((items, index) => (
                                    <div key={items[0].id}>
                                        {row(items, index === lastRow)}
                                    </div>
                                ))}
                                {chat.running && !waiting && (
                                    <p
                                        role="status"
                                        className="flex animate-pulse items-center gap-2 text-sm text-muted-foreground"
                                    >
                                        <span className="size-2 rounded-full bg-primary" />
                                        Working
                                    </p>
                                )}
                            </div>
                        </div>
                        <div className="relative px-4 pb-4">
                            {away && (
                                <Button
                                    size="icon"
                                    variant="outline"
                                    className="absolute -top-12 left-1/2 size-9 -translate-x-1/2 rounded-full bg-card"
                                    aria-label="Go to the latest message"
                                    onClick={toBottom}
                                >
                                    <ArrowDown />
                                </Button>
                            )}
                            {composer}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
