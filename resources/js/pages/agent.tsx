import { Head } from '@inertiajs/react';
import {
    ArrowDown,
    Code,
    Files,
    Gauge,
    Globe,
    Menu,
    Pencil,
    PanelLeftClose,
    PanelLeftOpen,
    Plus,
    RefreshCw,
    Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SentFiles } from '@/components/agent/attachments';
import type { Changed } from '@/components/agent/changed-files';
import BranchMenu from '@/components/agent/branch-menu';
import ProjectFiles from '@/components/agent/project-files';
import ChatSkeleton from '@/components/agent/chat-skeleton';
import ChatList from '@/components/agent/chat-list';
import Composer from '@/components/agent/composer';
import CopyButton from '@/components/agent/copy-button';
import DomainPanel from '@/components/agent/domain-panel';
import FilesPanel from '@/components/agent/files-panel';
import Markdown from '@/components/agent/markdown';
import { modelName } from '@/components/agent/model-menu';
import MessageQueue from '@/components/agent/message-queue';
import type { Queued } from '@/components/agent/message-queue';
import PermissionCard from '@/components/agent/permission-card';
import Steps from '@/components/agent/steps';
import type { Item, Session } from '@/components/agent/types';
import UsagePanel from '@/components/agent/usage-panel';
import { useAgent } from '@/components/agent/use-agent';
import { useAttachments } from '@/components/agent/use-attachments';
import { useGit } from '@/components/ide/use-git';
import { useLayout } from '@/hooks/use-layout';
import ProjectSwitcher from '@/components/project-switcher';
import type { ProjectGroup } from '@/components/project-switcher';
import SideRail from '@/components/side-rail';
import { useResize } from '@/components/ide/use-resize';
import SlidePanel from '@/components/slide-panel';
import AppLogo from '@/components/app-logo';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { uuid } from '@/lib/browser';
import { cn } from '@/lib/utils';
import { dashboard, ide } from '@/routes';
import { sessions as sessionsRoute } from '@/routes/agent';

type Panel = 'usage' | 'files' | 'changes' | 'domain';

type Props = {
    projectName: string;
    environment: { id: number; name: string };
    path: string;
    groups?: ProjectGroup[];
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
    new URLSearchParams(window.location.search).get('chat') ?? uuid();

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

export default function Agent({
    projectName: name,
    environment,
    path,
    groups,
}: Props) {
    const project: [number, string] = [environment.id, name];
    const [chatId, setChatId] = useState(chatInUrl);
    const [text, setText] = useState('');
    const [queue, setQueue] = useState<Queued[]>([]);
    const dispatched = useRef(false);
    const [history, setHistory] = useState<Session[]>([]);
    const [loaded, setLoaded] = useState(false);
    const { layout, docked } = useLayout();
    const phone = layout === 'phone';
    const desktop = layout === 'desktop';
    const wide = () => desktop && window.innerWidth >= 1280;
    const [sidebar, setSidebar] = useState(docked);
    const [details, setDetails] = useState(wide);
    const side = useResize(
        'agent.panel',
        480,
        [288, 800],
        (event) => window.innerWidth - event.clientX,
    );
    const [shape, setShape] = useState({ layout, docked });
    const [panel, setPanel] = useState<Panel>('usage');
    const [away, setAway] = useState(false);
    const [branchError, setBranchError] = useState('');
    const chat = useAgent(project, chatId);
    const git = useGit(project);
    const [revision, setRevision] = useState(0);
    const gitRefresh = git.refresh;
    const files = useAttachments(project, chatId);
    const addFiles = files.add;
    const [dropping, setDropping] = useState(false);
    const scroller = useRef<HTMLDivElement>(null);
    const follow = useRef(true);
    const rows = toRows(chat.items);
    const changed: Changed[] = [
        ...(git.state?.staged ?? []).filter(
            ({ path: file }) =>
                !git.state?.changes.some((other) => other.path === file),
        ),
        ...(git.state?.changes ?? []),
    ].map(({ path: file, status, additions, deletions }) => ({
        path: file,
        action:
            status === 'D'
                ? 'deleted'
                : status === 'A' || status === '?'
                  ? 'added'
                  : 'edited',
        version: `${status}:${additions}:${deletions}`,
    }));
    const layoutKey = git.state
        ? [git.state.branch, ...changed.map(({ path: file }) => file)].join(
              '\n',
          )
        : null;
    const seen = useRef<string | null>(null);
    const waiting = chat.items.some(({ status }) => status === 'pending');
    const loading =
        !chat.ready &&
        rows.length === 0 &&
        (!loaded || history.some(({ id }) => id === chatId));
    const title = history.find(({ id }) => id === chatId)?.title;

    if (shape.layout !== layout || shape.docked !== docked) {
        setShape({ layout, docked });
        setSidebar(docked);
        setDetails(wide());
    }

    const refresh = useCallback(
        () =>
            api<Session[]>(sessionsRoute([environment.id, name]))
                .then(setHistory)
                .catch(() => {})
                .finally(() => setLoaded(true)),
        [environment.id, name],
    );

    const open = (id: string) => {
        setChatId(id);
        setSidebar((shown) => shown && docked);
    };

    const toBottom = () => {
        follow.current = true;
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
    };

    useEffect(() => {
        const paste = (event: ClipboardEvent) => {
            const target = event.target as HTMLElement | null;
            const { files } = event.clipboardData ?? {};

            if (
                files?.length &&
                !event.defaultPrevented &&
                !target?.closest('input, textarea, [contenteditable]') &&
                !event.clipboardData?.getData('text/plain')
            ) {
                event.preventDefault();
                addFiles([...files]);
            }
        };

        document.addEventListener('paste', paste);

        return () => document.removeEventListener('paste', paste);
    }, [addFiles]);

    useEffect(() => {
        if (!chat.running) {
            void refresh();
            setRevision((value) => value + 1);
            void gitRefresh();
        }
    }, [chat.running, chatId, refresh, gitRefresh]);

    useEffect(() => {
        if (
            layoutKey !== null &&
            seen.current !== null &&
            seen.current !== layoutKey
        ) {
            setRevision((value) => value + 1);
        }

        seen.current = layoutKey;
    }, [layoutKey]);

    useEffect(() => {
        const url = new URL(window.location.href);
        url.searchParams.set('chat', chatId);
        window.history.replaceState(
            window.history.state,
            '',
            url.pathname + url.search,
        );
        follow.current = true;
    }, [chatId]);

    useEffect(() => {
        if (follow.current && scroller.current) {
            scroller.current.scrollTop = scroller.current.scrollHeight;
        }
    }, [chat.items]);

    useEffect(() => {
        setQueue([]);
    }, [chatId]);

    useEffect(() => {
        if (chat.running || chat.error) {
            dispatched.current = false;
        }
    }, [chat.running, chat.error]);

    const submit = chat.submit;

    useEffect(() => {
        if (
            chat.ready &&
            !chat.running &&
            queue.length > 0 &&
            !dispatched.current
        ) {
            const [next, ...rest] = queue;

            dispatched.current = true;
            follow.current = true;
            setQueue(rest);
            submit(next.text, next.files);
        }
    }, [chat.ready, chat.running, queue, submit]);

    const edit = (message: string) =>
        setText((current) => (current ? `${current}\n${message}` : message));

    const composer = (
        <div className="mx-auto w-full max-w-3xl space-y-2">
            {(chat.error || branchError) && (
                <p className="text-center text-sm text-destructive-foreground">
                    {chat.error || branchError}
                </p>
            )}
            <MessageQueue
                items={queue}
                onRemove={(item) =>
                    setQueue((list) => list.filter(({ id }) => id !== item.id))
                }
                onEdit={(item) => {
                    setQueue((list) => list.filter(({ id }) => id !== item.id));
                    edit(item.text);
                }}
            />
            <Composer
                compact={phone}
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

                    if (chat.running || queue.length > 0) {
                        setQueue((list) => [
                            ...list,
                            { id: uuid(), text: message, files: names },
                        ]);
                    } else {
                        dispatched.current = true;
                        chat.submit(message, names);
                    }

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
                            <div className="group/sent flex max-w-[85%] flex-col items-end gap-1">
                                <p className="rounded-xl bg-muted px-4 py-2.5 break-words whitespace-pre-wrap">
                                    {item.text}
                                </p>
                                {!item.files && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="-mr-1.5 size-7 text-muted-foreground opacity-0 transition-[color,box-shadow,opacity] group-hover/sent:opacity-100 focus-visible:opacity-100 pointer-coarse:size-10 pointer-coarse:opacity-100"
                                        aria-label="Edit and send again"
                                        title="Edit and send again"
                                        onClick={() => edit(item.text ?? '')}
                                    >
                                        <Pencil />
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                );
            case 'text':
                return (
                    <div className="group/reply">
                        <Markdown text={item.text ?? ''} />
                        <CopyButton
                            text={() => item.text ?? ''}
                            className="mt-1 -ml-1.5 opacity-0 transition-[color,box-shadow,opacity] group-hover/reply:opacity-100 focus-visible:opacity-100 pointer-coarse:size-10 pointer-coarse:opacity-100"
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

    const usageSummary = [
        model,
        context ? `Context ${Math.round(context.percent)}%` : 'Usage',
        tightest > 0 && `Plan ${Math.round(tightest)}%`,
    ]
        .filter(Boolean)
        .join(' · ');

    const chats = (
        <aside className="flex h-full min-h-0 flex-col border-r bg-sidebar">
            <div className="flex items-center gap-2 border-b py-1 pr-2 pl-3 text-sm">
                {docked ? (
                    <>
                        <span className="flex-1 font-medium">Chats</span>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 pointer-coarse:size-11"
                            aria-label="Hide the chats"
                            title="Hide the chats"
                            onClick={() => setSidebar(false)}
                        >
                            <PanelLeftClose />
                        </Button>
                    </>
                ) : (
                    <>
                        <a
                            href={dashboard().url}
                            aria-label="Dashboard"
                            className="flex shrink-0 items-center"
                        >
                            <AppLogoIcon className="size-6" />
                        </a>
                        <SheetTitle className="flex h-11 items-center text-sm font-medium">
                            Chats
                        </SheetTitle>
                    </>
                )}
            </div>
            <div className="px-3 pt-3">
                <Button
                    size="sm"
                    className="w-full pointer-coarse:h-11"
                    onClick={() => open(uuid())}
                >
                    <Plus />
                    New chat
                </Button>
            </div>
            {phone && (
                <div className="flex flex-col gap-2 border-b px-3 py-3">
                    <BranchMenu
                        project={project}
                        state={git.state}
                        error={git.error}
                        onRefresh={git.refresh}
                        disabled={chat.running}
                        onError={setBranchError}
                    />
                    <div className="grid grid-cols-2 gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-11 justify-start"
                            onClick={() => {
                                setSidebar(false);
                                toggle('files');
                            }}
                        >
                            <Files />
                            Files
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-11 justify-start"
                            onClick={() => {
                                setSidebar(false);
                                toggle('usage');
                            }}
                        >
                            <Gauge />
                            {context
                                ? `${Math.round(context.percent)}%`
                                : 'Usage'}
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-11 justify-start"
                            onClick={() => {
                                setSidebar(false);
                                toggle('domain');
                            }}
                        >
                            <Globe />
                            Domain
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-11 justify-start"
                            asChild
                        >
                            <a href={ide(project).url}>
                                <Code />
                                IDE mode
                            </a>
                        </Button>
                    </div>
                </div>
            )}
            <ChatList
                sessions={history}
                loading={!loaded}
                active={chatId}
                onOpen={open}
            />
        </aside>
    );

    const toggle = (next: Panel) => {
        if (details && panel === next) {
            setDetails(false);
        } else {
            setPanel(next);
            setDetails(true);
        }
    };

    const names: Panel[] = ['usage', 'files', 'changes', 'domain'];
    const tabs = (
        <div
            className="relative mb-3 flex gap-1 rounded-lg bg-muted p-1 text-sm"
            role="tablist"
        >
            <span
                aria-hidden
                className="absolute inset-y-1 left-1 rounded-md bg-background shadow-sm transition-transform"
                style={{
                    width: `calc((100% - ${0.5 + (names.length - 1) * 0.25}rem) / ${names.length})`,
                    transform: `translateX(calc(${names.indexOf(panel)} * (100% + 0.25rem)))`,
                }}
            />
            {names.map((tab) => (
                <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={panel === tab}
                    onClick={() => setPanel(tab)}
                    className={cn(
                        'relative flex-1 rounded-md px-2 py-1 capitalize transition-colors pointer-coarse:py-2',
                        panel !== tab && 'text-muted-foreground',
                    )}
                >
                    {tab}
                    {tab === 'changes' && changed.length > 0 && (
                        <span className="ml-1 text-xs text-muted-foreground">
                            {changed.length}
                        </span>
                    )}
                </button>
            ))}
        </div>
    );

    const usage =
        panel === 'files' ? (
            <ProjectFiles
                project={project}
                revision={revision}
                marks={git.marks}
                onRefresh={() => setRevision((value) => value + 1)}
            />
        ) : panel === 'domain' ? (
            <DomainPanel project={project} />
        ) : panel === 'changes' ? (
            <FilesPanel
                project={project}
                files={changed}
                empty="Files changed, added or removed on this branch appear here."
            />
        ) : (
            <UsagePanel usage={chat.usage} ready={chat.ready} model={model} />
        );

    return (
        <div
            className="flex h-dvh flex-col overflow-hidden"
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
            <Head title={`${title ?? name} - Agent`} />

            <header
                className={cn(
                    'flex items-center gap-3 border-b px-3 py-2 text-sm',
                    phone && 'gap-0 px-1.5 py-1',
                )}
            >
                <div
                    className={cn(
                        'flex min-w-0 items-center gap-3',
                        phone ? 'w-full gap-1' : 'contents',
                    )}
                >
                    {phone && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-11"
                            aria-label="Show the chats"
                            onClick={() => setSidebar(true)}
                        >
                            <Menu />
                        </Button>
                    )}
                    {!phone && (
                        <>
                            <a
                                href={dashboard().url}
                                aria-label="Dashboard"
                                className="flex shrink-0 items-center gap-1"
                            >
                                <AppLogo />
                            </a>
                            <span className="text-muted-foreground">/</span>
                        </>
                    )}
                    <ProjectSwitcher
                        project={project}
                        groups={groups}
                        mode="agent"
                    />
                    {!phone && (
                        <span className="truncate text-muted-foreground">
                            {environment.name}
                        </span>
                    )}
                    <span className="ml-auto" />
                    {phone && (
                        <>
                            {!chat.ready && (
                                <Spinner
                                    className="shrink-0 text-muted-foreground"
                                    aria-label="Connecting"
                                />
                            )}
                            <Button
                                size="sm"
                                variant="outline"
                                className="shrink-0"
                                onClick={() => open(uuid())}
                            >
                                <Plus />
                                New chat
                            </Button>
                        </>
                    )}
                </div>
                {!phone && (
                    <div className="contents">
                        <BranchMenu
                            project={project}
                            state={git.state}
                            error={git.error}
                            onRefresh={git.refresh}
                            disabled={chat.running}
                            onError={setBranchError}
                        />
                        {!chat.ready && (
                            <Spinner
                                className="shrink-0 text-muted-foreground"
                                aria-label="Connecting"
                            />
                        )}
                        <Button
                            size="sm"
                            variant={
                                details && panel === 'files'
                                    ? 'secondary'
                                    : 'outline'
                            }
                            className="pointer-coarse:h-10"
                            aria-pressed={details && panel === 'files'}
                            aria-label="Files"
                            onClick={() => toggle('files')}
                        >
                            <Files />
                        </Button>
                        <Button
                            size="sm"
                            variant={
                                details && panel === 'domain'
                                    ? 'secondary'
                                    : 'outline'
                            }
                            className="pointer-coarse:h-10"
                            aria-pressed={details && panel === 'domain'}
                            aria-label="Domain"
                            onClick={() => toggle('domain')}
                        >
                            <Globe />
                        </Button>
                        <Button
                            size="sm"
                            variant={
                                details && panel === 'usage'
                                    ? 'secondary'
                                    : 'outline'
                            }
                            className="pointer-coarse:h-10"
                            aria-pressed={details && panel === 'usage'}
                            aria-label="Usage"
                            onClick={() => toggle('usage')}
                        >
                            <Gauge />
                            <span className="tabular-nums">{usageSummary}</span>
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="pointer-coarse:h-10"
                            asChild
                        >
                            <a href={ide(project).url} aria-label="IDE mode">
                                <Code />
                                <span>IDE mode</span>
                            </a>
                        </Button>
                    </div>
                )}
            </header>

            <div className="relative flex min-h-0 flex-1">
                {docked ? (
                    <SlidePanel
                        open={sidebar}
                        side="left"
                        size={desktop ? '16rem' : '18rem'}
                        keep
                    >
                        {chats}
                    </SlidePanel>
                ) : (
                    <Sheet open={sidebar} onOpenChange={setSidebar}>
                        <SheetContent
                            side="left"
                            className="w-[85%] max-w-xs gap-0"
                            aria-describedby={undefined}
                        >
                            {chats}
                        </SheetContent>
                    </Sheet>
                )}
                {!phone && (
                    <SideRail
                        open={!sidebar || !docked}
                        actions={[
                            {
                                icon: PanelLeftOpen,
                                label: 'Show the chats',
                                onClick: () => setSidebar(true),
                            },
                            {
                                icon: Plus,
                                label: 'New chat',
                                onClick: () => open(uuid()),
                            },
                        ]}
                    />
                )}

                <main className="relative flex min-w-0 flex-1 flex-col">
                    {dropping && (
                        <div className="pointer-events-none fixed inset-3 z-50 flex animate-in items-center justify-center rounded-2xl border-2 border-dashed border-primary/60 bg-background/80 backdrop-blur-sm duration-(--duration-ui) fade-in-0 zoom-in-98">
                            <div className="flex flex-col items-center gap-3 text-center">
                                <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                                    <Upload className="size-6" />
                                </span>
                                <p className="text-lg font-semibold">
                                    Drop to attach
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Images, documents and other files
                                </p>
                            </div>
                        </div>
                    )}
                    {loading ? (
                        <ChatSkeleton phone={phone}>{composer}</ChatSkeleton>
                    ) : rows.length === 0 ? (
                        <div
                            className={cn(
                                'flex min-h-0 flex-1 animate-in flex-col items-center gap-6 overflow-y-auto overscroll-none px-4 fade-in-0',
                                phone ? 'gap-2 px-2 pb-2' : 'pb-28',
                            )}
                        >
                            <div className="mt-auto flex flex-col items-center gap-4 text-center">
                                <AppLogoIcon
                                    className={cn('size-10', phone && 'hidden')}
                                />
                                <h1 className="text-xl font-semibold tracking-tight">
                                    What should we work on in {name}?
                                </h1>
                            </div>
                            {!phone && composer}
                            <div
                                className={cn(
                                    'flex max-w-3xl flex-wrap justify-center gap-2',
                                    phone
                                        ? 'mt-auto grid w-full grid-cols-2'
                                        : 'mb-auto',
                                )}
                            >
                                {suggestions.map(([label, prompt]) => (
                                    <Button
                                        key={label}
                                        size="sm"
                                        variant="outline"
                                        className="font-normal pointer-coarse:h-10"
                                        onClick={() => setText(prompt)}
                                    >
                                        {label}
                                    </Button>
                                ))}
                            </div>
                            {phone && composer}
                        </div>
                    ) : (
                        <>
                            <div
                                ref={scroller}
                                className={cn(
                                    'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4',
                                    phone && 'px-3',
                                )}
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
                            <div
                                className={cn(
                                    'relative px-4 pb-4',
                                    phone && 'px-2 pb-2',
                                )}
                            >
                                <Button
                                    size="icon"
                                    variant="outline"
                                    inert={!away}
                                    className={cn(
                                        'absolute -top-12 left-1/2 size-8 -translate-x-1/2 transition-[opacity,translate] pointer-coarse:size-10',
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

                {desktop && (
                    <SlidePanel
                        open={details}
                        side="right"
                        size={`min(${side.value}px, 60vw)`}
                        className="max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-10"
                    >
                        <aside className="relative flex h-full flex-col border-l bg-background p-3">
                            <div
                                role="separator"
                                aria-orientation="vertical"
                                className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize hover:bg-primary/20"
                                onPointerDown={side.onPointerDown}
                            />
                            {tabs}
                            <div className="-mx-1 -mt-1 min-h-0 flex-1 overflow-y-auto px-1 pt-1">
                                {usage}
                            </div>
                        </aside>
                    </SlidePanel>
                )}
            </div>

            {!desktop && (
                <Sheet open={details} onOpenChange={setDetails}>
                    <SheetContent
                        side={phone ? 'bottom' : 'right'}
                        className={cn(
                            'gap-0',
                            phone
                                ? cn(
                                      'rounded-t-2xl',
                                      panel !== 'usage'
                                          ? 'h-[88dvh]'
                                          : 'max-h-[80dvh]',
                                  )
                                : panel !== 'usage'
                                  ? 'w-[28rem] max-w-full'
                                  : 'w-80',
                        )}
                        aria-describedby={undefined}
                    >
                        <SheetTitle className="p-4 pb-1">
                            {
                                {
                                    usage: 'Usage',
                                    files: 'Files',
                                    changes: 'Changes',
                                    domain: 'Domain',
                                }[panel]
                            }
                        </SheetTitle>
                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-3">
                            {tabs}
                            <div
                                className={cn(
                                    'min-h-0 flex-1 overscroll-contain',
                                    panel === 'usage' && 'overflow-y-auto',
                                )}
                            >
                                {usage}
                            </div>
                        </div>
                    </SheetContent>
                </Sheet>
            )}
        </div>
    );
}
