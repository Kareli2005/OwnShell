import { Head, router } from '@inertiajs/react';
import {
    ArrowDown,
    Code,
    Gauge,
    PanelLeftClose,
    PanelLeftOpen,
    Plus,
    RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SentFiles } from '@/components/agent/attachments';
import ChatList from '@/components/agent/chat-list';
import Composer from '@/components/agent/composer';
import CopyButton from '@/components/agent/copy-button';
import Markdown from '@/components/agent/markdown';
import { modelName } from '@/components/agent/model-menu';
import PermissionCard from '@/components/agent/permission-card';
import Steps from '@/components/agent/steps';
import type { Item, Session } from '@/components/agent/types';
import UsagePanel from '@/components/agent/usage-panel';
import { useAgent } from '@/components/agent/use-agent';
import { useAttachments } from '@/components/agent/use-attachments';
import SideRail from '@/components/side-rail';
import SlidePanel from '@/components/slide-panel';
import AppLogo from '@/components/app-logo';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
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
    const [details, setDetails] = useState(() => window.innerWidth >= 1280);
    const [away, setAway] = useState(false);
    const chat = useAgent(project, chatId);
    const files = useAttachments(project, chatId);
    const [dropping, setDropping] = useState(false);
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
                attachments={files.attachments}
                onAttach={files.add}
                onDetach={files.remove}
                ready={chat.ready}
                running={chat.running}
                mode={chat.mode}
                models={chat.models}
                model={chat.model}
                effort={chat.effort}
                onSubmit={(message, names) => {
                    follow.current = true;
                    chat.submit(message, names);
                    files.clear();
                }}
                onStop={chat.stop}
                onMode={chat.setMode}
                onModel={chat.setModel}
                onEffort={chat.setEffort}
            />
        </div>
    );

    const row = ([item, ...rest]: Item[], last: boolean) => {
        switch (item.kind) {
            case 'user':
                return (
                    <div className="flex flex-col items-end gap-2 pt-4">
                        {item.files && (
                            <SentFiles
                                project={project}
                                chat={chatId}
                                files={item.files}
                            />
                        )}
                        {item.text?.trim() && (
                            <p className="max-w-[85%] rounded-xl bg-muted px-4 py-2.5 break-words whitespace-pre-wrap">
                                {item.text}
                            </p>
                        )}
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
            case 'model':
                return (
                    <p className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                        <span className="flex items-center gap-1.5">
                            <RefreshCw className="size-3" />
                            Model changed to{' '}
                            {modelName(chat.models, item.text ?? '')}
                        </span>
                    </p>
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

    const context = chat.usage?.context;
    const chosen = chat.models.find(({ value }) => value === chat.model);
    const model = chosen
        ? modelName(chat.models, chosen.resolved)
        : chat.answering
          ? modelName(chat.models, chat.answering)
          : '';
    const tightest = Math.max(
        0,
        ...(chat.usage?.limits ?? []).map(({ percent }) => percent),
    );

    return (
        <div className="flex h-dvh flex-col overflow-hidden">
            <Head title={`${title ?? name} - Agent`} />

            <header className="flex items-center gap-3 border-b px-3 py-2 text-sm">
                <a
                    href={dashboard().url}
                    target="_blank"
                    rel="noopener"
                    aria-label="Dashboard"
                    className="flex shrink-0 items-center gap-1"
                >
                    <AppLogo />
                </a>
                <span className="text-muted-foreground">/</span>
                <a
                    href={show(project).url}
                    target="_blank"
                    rel="noopener"
                    className="truncate font-medium hover:underline"
                >
                    {name}
                </a>
                <span className="hidden truncate text-muted-foreground sm:inline">
                    {environment.name}
                </span>
                <span className="ml-auto" />
                {!chat.ready && (
                    <Spinner
                        className="text-muted-foreground"
                        aria-label="Connecting"
                    />
                )}
                <Button
                    size="sm"
                    variant={details ? 'secondary' : 'outline'}
                    aria-pressed={details}
                    aria-label="Usage"
                    onClick={() => setDetails(!details)}
                >
                    <Gauge />
                    <span className="hidden tabular-nums sm:inline">
                        {model && `${model} · `}
                        {context
                            ? `Context ${Math.round(context.percent)}%`
                            : 'Usage'}
                        {tightest > 0 && ` · Plan ${Math.round(tightest)}%`}
                    </span>
                </Button>
                <Button size="sm" variant="outline" asChild>
                    <a href={ide(project).url} target="_blank" rel="noopener">
                        <Code />
                        <span className="hidden sm:inline">IDE mode</span>
                    </a>
                </Button>
            </header>

            <div className="relative flex min-h-0 flex-1">
                <SlidePanel
                    open={sidebar}
                    side="left"
                    size="16rem"
                    keep
                    className="max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-20"
                >
                    <aside className="flex h-full flex-col border-r bg-sidebar">
                        <div className="flex items-center gap-1 border-b py-1 pr-2 pl-3 text-sm">
                            <span className="flex-1 font-medium">Chats</span>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
                                aria-label="Hide the chats"
                                title="Hide the chats"
                                onClick={() => setSidebar(false)}
                            >
                                <PanelLeftClose />
                            </Button>
                        </div>
                        <div className="px-3 pt-3">
                            <Button
                                size="sm"
                                className="w-full"
                                onClick={() => open(crypto.randomUUID())}
                            >
                                <Plus />
                                New chat
                            </Button>
                        </div>
                        <ChatList
                            sessions={history}
                            active={chatId}
                            onOpen={open}
                        />
                    </aside>
                </SlidePanel>
                <SideRail
                    open={!sidebar}
                    actions={[
                        {
                            icon: PanelLeftOpen,
                            label: 'Show the chats',
                            onClick: () => setSidebar(true),
                        },
                        {
                            icon: Plus,
                            label: 'New chat',
                            onClick: () => open(crypto.randomUUID()),
                        },
                    ]}
                />

                <main
                    className="relative flex min-w-0 flex-1 flex-col"
                    onDragOver={(event) => {
                        if (event.dataTransfer.types.includes('Files')) {
                            event.preventDefault();
                            setDropping(true);
                        }
                    }}
                    onDragLeave={({ currentTarget, relatedTarget }) => {
                        if (!currentTarget.contains(relatedTarget as Node)) {
                            setDropping(false);
                        }
                    }}
                    onDrop={(event) => {
                        if (event.dataTransfer.types.includes('Files')) {
                            event.preventDefault();
                            setDropping(false);
                            files.add([...event.dataTransfer.files]);
                        }
                    }}
                >
                    {dropping && (
                        <div className="pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-ring bg-background/80 font-medium">
                            Drop files to attach them
                        </div>
                    )}
                    {rows.length === 0 ? (
                        <div className="flex flex-1 animate-in flex-col items-center justify-center gap-6 overflow-y-auto px-4 pb-28 fade-in-0">
                            <div className="flex flex-col items-center gap-4 text-center">
                                <AppLogoIcon className="size-10" />
                                <h1 className="text-xl font-semibold tracking-tight">
                                    What should we work on in {name}?
                                </h1>
                            </div>
                            {composer}
                            <div className="flex max-w-3xl flex-wrap justify-center gap-2">
                                {suggestions.map(([label, prompt]) => (
                                    <Button
                                        key={label}
                                        size="sm"
                                        variant="outline"
                                        className="font-normal"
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
                                        <div
                                            key={items[0].id}
                                            className="animate-in fade-in-0 slide-in-from-bottom-2"
                                        >
                                            {row(items, index === lastRow)}
                                        </div>
                                    ))}
                                    {chat.running && !waiting && (
                                        <p
                                            role="status"
                                            className="flex animate-pulse items-center gap-2 text-sm text-muted-foreground"
                                        >
                                            <AppLogoIcon className="size-4" />
                                            Working
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="relative px-4 pb-4">
                                <Button
                                    size="icon"
                                    variant="outline"
                                    inert={!away}
                                    className={cn(
                                        'absolute -top-12 left-1/2 size-8 -translate-x-1/2 transition-[opacity,translate]',
                                        !away && 'translate-y-2 opacity-0',
                                    )}
                                    aria-label="Go to the latest message"
                                    onClick={toBottom}
                                >
                                    <ArrowDown />
                                </Button>
                                {composer}
                            </div>
                        </>
                    )}
                </main>

                <SlidePanel
                    open={details}
                    side="right"
                    size="18rem"
                    className="max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-10"
                >
                    <aside className="h-full overflow-y-auto border-l bg-background p-3">
                        <UsagePanel
                            usage={chat.usage}
                            ready={chat.ready}
                            model={model}
                        />
                    </aside>
                </SlidePanel>
            </div>
        </div>
    );
}
