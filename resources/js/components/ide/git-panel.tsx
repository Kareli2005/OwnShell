import {
    ArrowDown,
    ArrowUp,
    GitBranch,
    GitCommitHorizontal,
    Minus,
    Plus,
    RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import NameDialog from '@/components/ide/name-dialog';
import type { Change, GitStatus } from '@/components/ide/use-git';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
    branches as branchesRoute,
    checkout,
    commit,
    init,
    log as logRoute,
    stage,
    sync,
    unstage,
} from '@/routes/ide/git';

type Branches = { current: string | null; local: string[]; remote: string[] };
type Commit = {
    hash: string;
    short: string;
    author: string;
    date: number;
    subject: string;
};

type Props = {
    project: [number, string];
    state?: GitStatus;
    stamp: number;
    active?: string;
    onRefresh: () => Promise<void>;
    onOpen: (path: string) => void;
    /** Called after the files on disk may have changed. */
    onDiskChange: () => void;
};

export const STATUS_STYLE: Record<string, string> = {
    M: 'text-amber-600 dark:text-amber-400',
    A: 'text-green-600 dark:text-green-400',
    '?': 'text-green-600 dark:text-green-400',
    D: 'text-red-600 dark:text-red-400',
    R: 'text-blue-600 dark:text-blue-400',
    U: 'text-red-600 dark:text-red-400',
};

export const STATUS_LABEL: Record<string, string> = {
    M: 'Modified',
    A: 'Added',
    '?': 'New, not tracked yet',
    D: 'Deleted',
    R: 'Renamed',
    U: 'Conflict',
};

/** The added and removed line counts of one file. */
export function Counts({
    additions,
    deletions,
    className,
}: {
    additions: number;
    deletions: number;
    className?: string;
}) {
    if (!additions && !deletions) {
        return null;
    }

    return (
        <span className={cn('flex gap-1.5 font-mono text-xs', className)}>
            {additions > 0 && (
                <span className="text-green-600 dark:text-green-400">
                    +{additions}
                </span>
            )}
            {deletions > 0 && (
                <span className="text-red-600 dark:text-red-400">
                    −{deletions}
                </span>
            )}
        </span>
    );
}

function ChangeRow({
    change,
    staged,
    onOpen,
    onToggle,
    active,
}: {
    change: Change;
    staged: boolean;
    active: boolean;
    onOpen: () => void;
    onToggle: () => void;
}) {
    const name = change.path.split('/').at(-1)!;
    const folder = change.path.split('/').slice(0, -1).join('/');

    return (
        <li
            className={cn(
                'group flex items-center gap-1 pr-1 pl-3 hover:bg-muted',
                active && 'bg-muted',
            )}
        >
            <button
                type="button"
                className="flex min-w-0 flex-1 items-baseline gap-1.5 py-1 text-left"
                title={change.path}
                onClick={onOpen}
            >
                <span
                    className={cn(
                        'truncate',
                        change.status === 'D' && 'line-through',
                    )}
                >
                    {name}
                </span>
                {folder && (
                    <span className="truncate text-xs text-muted-foreground">
                        {folder}
                    </span>
                )}
            </button>
            <Counts
                additions={change.additions}
                deletions={change.deletions}
                className="shrink-0"
            />
            <Button
                variant="ghost"
                size="icon"
                className="size-6 shrink-0"
                aria-label={`${staged ? 'Unstage' : 'Stage'} ${change.path}`}
                title={staged ? 'Unstage' : 'Stage'}
                onClick={onToggle}
            >
                {staged ? <Minus /> : <Plus />}
            </Button>
            <span
                className={cn(
                    'w-4 shrink-0 text-center text-xs font-semibold',
                    STATUS_STYLE[change.status],
                )}
                title={STATUS_LABEL[change.status]}
            >
                {change.status === '?' ? 'U' : change.status}
            </span>
        </li>
    );
}

function Section({
    title,
    list,
    staged,
    active,
    onOpen,
    onToggle,
    onAll,
}: {
    title: string;
    list: Change[];
    staged: boolean;
    active?: string;
    onOpen: (path: string) => void;
    onToggle: (paths: string[]) => void;
    onAll: () => void;
}) {
    if (list.length === 0) {
        return null;
    }

    const additions = list.reduce((sum, change) => sum + change.additions, 0);
    const deletions = list.reduce((sum, change) => sum + change.deletions, 0);

    return (
        <section>
            <div className="flex items-center gap-2 py-1 pr-1 pl-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <span>{title}</span>
                <span className="rounded-full bg-muted px-1.5 text-foreground">
                    {list.length}
                </span>
                <Counts
                    additions={additions}
                    deletions={deletions}
                    className="normal-case"
                />
                <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto size-6"
                    aria-label={staged ? 'Unstage all' : 'Stage all'}
                    title={staged ? 'Unstage all' : 'Stage all'}
                    onClick={onAll}
                >
                    {staged ? <Minus /> : <Plus />}
                </Button>
            </div>
            <ul>
                {list.map((change) => (
                    <ChangeRow
                        key={change.path}
                        change={change}
                        staged={staged}
                        active={active === change.path}
                        onOpen={() => onOpen(change.path)}
                        onToggle={() => onToggle([change.path])}
                    />
                ))}
            </ul>
        </section>
    );
}

const ago = (seconds: number) => {
    const diff = Math.max(0, Date.now() / 1000 - seconds);
    const units: [number, string][] = [
        [31536000, 'y'],
        [2592000, 'mo'],
        [86400, 'd'],
        [3600, 'h'],
        [60, 'm'],
    ];
    const [size, unit] = units.find(([size]) => diff >= size) ?? [1, 's'];

    return `${Math.floor(diff / size)}${unit} ago`;
};

/** Branches, changes, commits and history of the project's repository. */
export default function GitPanel({
    project,
    state,
    stamp,
    active,
    onRefresh,
    onOpen,
    onDiskChange,
}: Props) {
    const [branches, setBranches] = useState<Branches>();
    const [history, setHistory] = useState<Commit[]>([]);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState<string>();

    const repository = state?.repository ?? false;
    const head = `${state?.branch}:${state?.ahead}:${state?.behind}:${state?.staged.length}:${state?.changes.length}`;

    const load = useCallback(async () => {
        try {
            const [found, commits] = await Promise.all([
                api<Branches>(branchesRoute(project)),
                api<Commit[]>(logRoute(project)),
            ]);

            setBranches(found);
            setHistory(commits);
        } catch {
            // The next refresh tries again.
        }
    }, [project]);

    useEffect(() => {
        if (repository) {
            void load();
        }
    }, [repository, load, stamp, head]);

    const act = async (
        name: string,
        route: { url: string; method: string },
        body?: object,
        disk = false,
    ) => {
        setBusy(name);

        try {
            const result = await api<string | null>(route, body);

            await Promise.all([onRefresh(), load()]);

            if (disk) {
                onDiskChange();
            }

            return result ?? true;
        } catch (error) {
            toast.error((error as Error).message);

            return false;
        } finally {
            setBusy(undefined);
        }
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();

        if (await act('commit', commit(project), { message })) {
            setMessage('');
            toast.success('Committed.');
        }
    };

    if (!state) {
        return (
            <div className="flex justify-center p-6">
                <Spinner />
            </div>
        );
    }

    if (!repository) {
        return (
            <div className="space-y-3 p-4 text-sm">
                <p className="text-muted-foreground">
                    This project is not a git repository yet.
                </p>
                <Button
                    size="sm"
                    disabled={busy !== undefined}
                    onClick={() => void act('init', init(project))}
                >
                    <GitBranch /> Start a repository
                </Button>
            </div>
        );
    }

    const total = state.staged.length + state.changes.length;

    return (
        <div className="flex h-full flex-col text-sm">
            <div className="flex items-center gap-1 border-b py-1 pr-2 pl-3">
                <GitBranch className="size-4 shrink-0 text-muted-foreground" />
                <Select
                    value={branches?.current ?? state.branch ?? ''}
                    onValueChange={(branch) =>
                        void act(
                            'checkout',
                            checkout(project),
                            { branch, create: false },
                            true,
                        )
                    }
                >
                    <SelectTrigger
                        size="sm"
                        aria-label="Branch"
                        className="h-7 min-w-0 flex-1 border-0 px-1 shadow-none"
                    >
                        <SelectValue
                            placeholder={state.branch ?? 'No branch'}
                        />
                    </SelectTrigger>
                    <SelectContent>
                        {branches && branches.local.length > 0 && (
                            <SelectGroup>
                                <SelectLabel>Branches</SelectLabel>
                                {branches.local.map((name) => (
                                    <SelectItem key={name} value={name}>
                                        {name}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        )}
                        {branches && branches.remote.length > 0 && (
                            <SelectGroup>
                                <SelectLabel>Remote</SelectLabel>
                                {branches.remote
                                    .filter(
                                        (name) =>
                                            !branches.local.includes(
                                                name
                                                    .split('/')
                                                    .slice(1)
                                                    .join('/'),
                                            ),
                                    )
                                    .map((name) => (
                                        <SelectItem
                                            key={name}
                                            value={name
                                                .split('/')
                                                .slice(1)
                                                .join('/')}
                                        >
                                            {name}
                                        </SelectItem>
                                    ))}
                            </SelectGroup>
                        )}
                    </SelectContent>
                </Select>
                <NameDialog
                    title="New branch"
                    description={`Created from ${state.branch ?? 'the current commit'} and switched to.`}
                    trigger={
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-6"
                            aria-label="New branch"
                            title="New branch"
                        >
                            <Plus />
                        </Button>
                    }
                    onSubmit={async (branch) => {
                        await api(checkout(project), { branch, create: true });
                        await Promise.all([onRefresh(), load()]);
                        onDiskChange();
                    }}
                />
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    aria-label="Pull"
                    title={
                        state.behind
                            ? `Pull ${state.behind} new commit${state.behind > 1 ? 's' : ''}`
                            : 'Pull'
                    }
                    disabled={busy !== undefined || !state.upstream}
                    onClick={async () => {
                        const result = await act(
                            'pull',
                            sync(project),
                            { direction: 'pull' },
                            true,
                        );

                        if (typeof result === 'string' && result) {
                            toast.success(result.split('\n').at(-1));
                        }
                    }}
                >
                    {busy === 'pull' ? <Spinner /> : <ArrowDown />}
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    aria-label="Push"
                    title={
                        state.ahead
                            ? `Push ${state.ahead} commit${state.ahead > 1 ? 's' : ''}`
                            : 'Push'
                    }
                    disabled={busy !== undefined || history.length === 0}
                    onClick={async () => {
                        if (
                            await act('push', sync(project), {
                                direction: 'push',
                            })
                        ) {
                            toast.success('Pushed.');
                        }
                    }}
                >
                    {busy === 'push' ? <Spinner /> : <ArrowUp />}
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    aria-label="Refresh git"
                    title="Refresh"
                    onClick={() => void Promise.all([onRefresh(), load()])}
                >
                    <RefreshCw />
                </Button>
            </div>

            {(state.ahead > 0 || state.behind > 0) && (
                <p className="border-b px-3 py-1 text-xs text-muted-foreground">
                    {state.ahead > 0 && `${state.ahead} to push`}
                    {state.ahead > 0 && state.behind > 0 && ' · '}
                    {state.behind > 0 && `${state.behind} to pull`}
                </p>
            )}

            <form onSubmit={submit} className="space-y-2 border-b p-2">
                <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    onKeyDown={(event) => {
                        if (
                            event.key === 'Enter' &&
                            (event.ctrlKey || event.metaKey)
                        ) {
                            event.currentTarget.form?.requestSubmit();
                        }
                    }}
                    rows={2}
                    placeholder="Message (Ctrl+Enter to commit)"
                    aria-label="Commit message"
                    className="w-full resize-y rounded-md border border-input bg-transparent px-2 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
                <Button
                    size="sm"
                    className="w-full"
                    disabled={
                        busy !== undefined ||
                        state.staged.length === 0 ||
                        !message.trim()
                    }
                >
                    {busy === 'commit' ? <Spinner /> : <GitCommitHorizontal />}
                    Commit{state.staged.length > 0 && ` ${state.staged.length}`}
                </Button>
            </form>

            <div className="min-h-0 flex-1 overflow-auto py-1">
                {total === 0 && (
                    <p className="px-3 py-2 text-muted-foreground">
                        No changes.
                    </p>
                )}
                <Section
                    title="Staged"
                    list={state.staged}
                    staged
                    active={active}
                    onOpen={onOpen}
                    onToggle={(paths) =>
                        void act('unstage', unstage(project), { paths })
                    }
                    onAll={() => void act('unstage', unstage(project), {})}
                />
                <Section
                    title="Changes"
                    list={state.changes}
                    staged={false}
                    active={active}
                    onOpen={onOpen}
                    onToggle={(paths) =>
                        void act('stage', stage(project), { paths })
                    }
                    onAll={() => void act('stage', stage(project), {})}
                />

                {history.length > 0 && (
                    <section className="mt-2 border-t pt-1">
                        <p className="py-1 pl-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            History
                        </p>
                        <ul>
                            {history.map((entry) => (
                                <li
                                    key={entry.hash}
                                    className="px-3 py-1"
                                    title={`${entry.hash}\n${entry.author}`}
                                >
                                    <p className="truncate">{entry.subject}</p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        <span className="font-mono">
                                            {entry.short}
                                        </span>{' '}
                                        · {entry.author} · {ago(entry.date)}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </div>
    );
}
