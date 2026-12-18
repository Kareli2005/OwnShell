import { usePage } from '@inertiajs/react';
import {
    ChevronRight,
    File,
    FilePlus,
    Folder,
    FolderOpen,
    FolderPlus,
    PanelLeftClose,
    Pencil,
    RefreshCw,
    Search,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ComponentProps, DragEvent, KeyboardEvent } from 'react';
import { toast } from 'sonner';
import ConfirmDelete from '@/components/confirm-delete';
import NameDialog from '@/components/ide/name-dialog';
import { STATUS_STYLE } from '@/components/ide/git-panel';
import { uploadDrop } from '@/components/ide/upload';
import Reveal from '@/components/reveal';
import { Button } from '@/components/ui/button';
import { usePresence } from '@/hooks/use-presence';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { destroy, index, rename, store } from '@/routes/ide/files';

type Entry = { name: string; directory: boolean };

type Props = {
    project: [number, string];
    active?: string;
    revision: number;
    /** The git status letter of each changed file. */
    marks: Map<string, string>;
    onOpen: (path: string) => void;
    /** Called before a file or folder is renamed or moved; false stops it. */
    canRename: (path: string) => boolean;
    onGone: (path: string) => void;
    onChange: () => void;
    /** Only browse: no new, rename, delete, move or upload. */
    readOnly?: boolean;
};

type Tree = Props & {
    expanded: Set<string>;
    expand: (path: string, open: boolean) => void;
    /** The folder a drag is over; an empty string is the project itself. */
    over?: string;
    dragOver: (event: DragEvent, folder: string) => void;
    drop: (event: DragEvent, folder: string) => void;
};

const DRAGGED = 'application/x-ownshell-path';

const join = (parent: string, name: string) =>
    parent ? `${parent}/${name}` : name;

const parentOf = (path: string) => path.split('/').slice(0, -1).join('/');

function Action(props: ComponentProps<typeof Button>) {
    return <Button variant="ghost" size="icon" className="size-6" {...props} />;
}

function NewButtons({
    project,
    parent,
    onDone,
}: {
    project: [number, string];
    parent: string;
    onDone: (path: string, directory: boolean) => void;
}) {
    return [false, true].map((directory) => {
        const label = directory ? 'New folder' : 'New file';
        const Icon = directory ? FolderPlus : FilePlus;

        return (
            <NameDialog
                key={label}
                title={label}
                description={`In ${parent || project[1]}`}
                trigger={
                    <Action aria-label={label} title={label}>
                        <Icon />
                    </Action>
                }
                onSubmit={async (name) => {
                    const path = join(parent, name);
                    await api(store(project), { path, directory });
                    onDone(path, directory);
                }}
            />
        );
    });
}

function Row({
    entry,
    parent,
    depth,
    ...tree
}: Tree & { entry: Entry; parent: string; depth: number }) {
    const { confirmDelete } = usePage<{ confirmDelete: boolean }>().props;
    const path = join(parent, entry.name);
    const open = entry.directory && tree.expanded.has(path);
    const { present } = usePresence(open);
    const target = entry.directory ? path : parent;
    const Icon = entry.directory ? (open ? FolderOpen : Folder) : File;
    const mark = entry.directory
        ? [...tree.marks.keys()].some((changed) =>
              changed.startsWith(`${path}/`),
          )
            ? 'M'
            : undefined
        : tree.marks.get(path);

    const keys = (event: KeyboardEvent<HTMLButtonElement>) => {
        const action = { F2: 'Rename', Delete: 'Delete' }[event.key];

        if (!action) {
            return;
        }

        event.preventDefault();

        // One key press must never delete on its own.
        if (
            action === 'Delete' &&
            !confirmDelete &&
            !window.confirm(`Permanently delete ${path}?`)
        ) {
            return;
        }

        event.currentTarget.parentElement
            ?.querySelector<HTMLElement>(`[aria-label^="${action} "]`)
            ?.click();
    };

    return (
        <li>
            <div
                className={cn(
                    'group flex items-center pr-1 transition-colors hover:bg-muted',
                    tree.active === path && 'bg-muted',
                    entry.directory && tree.over === path && 'bg-primary/15',
                )}
                draggable={!tree.readOnly}
                onDragStart={(event) => {
                    event.dataTransfer.setData(DRAGGED, path);
                    event.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(event) => tree.dragOver(event, target)}
                onDrop={(event) => tree.drop(event, target)}
            >
                <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left"
                    style={{ paddingLeft: depth * 12 + 8 }}
                    onKeyDown={keys}
                    onClick={() =>
                        entry.directory
                            ? tree.expand(path, !open)
                            : tree.onOpen(path)
                    }
                >
                    <ChevronRight
                        className={cn(
                            'size-3.5 shrink-0 transition-transform',
                            open && 'rotate-90',
                            !entry.directory && 'invisible',
                        )}
                    />
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span
                        className={cn('truncate', mark && STATUS_STYLE[mark])}
                    >
                        {entry.name}
                    </span>
                    {mark && (
                        <span
                            className={cn(
                                'ml-auto shrink-0 pl-2 text-xs font-semibold',
                                STATUS_STYLE[mark],
                            )}
                        >
                            {entry.directory ? '•' : mark === '?' ? 'U' : mark}
                        </span>
                    )}
                </button>
                {!tree.readOnly && (
                    <span className="hidden shrink-0 animate-in fade-in-0 group-focus-within:flex group-hover:flex pointer-coarse:flex">
                        {entry.directory && (
                            <NewButtons
                                project={tree.project}
                                parent={path}
                                onDone={(created, directory) => {
                                    tree.expand(path, true);
                                    tree.onChange();

                                    if (!directory) {
                                        tree.onOpen(created);
                                    }
                                }}
                            />
                        )}
                        <NameDialog
                            title={`Rename ${entry.name}`}
                            description="Open tabs of it are closed."
                            initial={entry.name}
                            trigger={
                                <Action aria-label={`Rename ${entry.name}`}>
                                    <Pencil />
                                </Action>
                            }
                            onSubmit={async (name) => {
                                if (
                                    name === entry.name ||
                                    !tree.canRename(path)
                                ) {
                                    return;
                                }

                                await api(rename(tree.project), {
                                    path,
                                    to: join(parent, name),
                                });
                                tree.onGone(path);
                                tree.onChange();
                            }}
                        />
                        <ConfirmDelete
                            name={entry.name}
                            className="size-6"
                            description={`This permanently deletes ${path}${entry.directory ? ' and everything in it' : ''}. It can not be undone.`}
                            onDelete={async (confirmation) => {
                                await api(destroy(tree.project), {
                                    path,
                                    confirmation,
                                });
                                tree.onGone(path);
                                tree.onChange();
                            }}
                        />
                    </span>
                )}
            </div>
            {present && (
                <Branch {...tree} open={open} path={path} depth={depth + 1} />
            )}
        </li>
    );
}

function Branch({
    open,
    path,
    depth,
    ...tree
}: Tree & { open: boolean; path: string; depth: number }) {
    const [entries, setEntries] = useState<Entry[]>();
    const [error, setError] = useState<string>();
    const [environment, project] = tree.project;
    const { revision } = tree;

    useEffect(() => {
        let current = true;

        api<Entry[]>(index([environment, project], { query: { path } })).then(
            (found) => {
                if (current) {
                    setEntries(found);
                    setError(undefined);
                }
            },
            (reason: Error) => current && setError(reason.message),
        );

        return () => {
            current = false;
        };
    }, [environment, project, path, revision]);

    if (error) {
        return <p className="px-3 py-1 text-destructive">{error}</p>;
    }

    return (
        <Reveal open={open && entries !== undefined}>
            <ul>
                {entries?.map((entry) => (
                    <Row
                        key={entry.name}
                        {...tree}
                        entry={entry}
                        parent={path}
                        depth={depth}
                    />
                ))}
            </ul>
        </Reveal>
    );
}

export default function FileTree(
    props: Props & { onFind?: () => void; onHide?: () => void },
) {
    const [expanded, setExpanded] = useState(new Set<string>());
    const [over, setOver] = useState<string>();

    const expand = (path: string, open: boolean) =>
        setExpanded((paths) => {
            const next = new Set(paths);

            if (open) {
                next.add(path);
            } else {
                next.delete(path);
            }

            return next;
        });

    const move = async (path: string, folder: string) => {
        const name = path.split('/').at(-1)!;

        if (
            parentOf(path) === folder ||
            folder === path ||
            folder.startsWith(`${path}/`) ||
            !props.canRename(path)
        ) {
            return;
        }

        try {
            await api(rename(props.project), { path, to: join(folder, name) });
            props.onGone(path);
            expand(folder, true);
        } catch (error) {
            toast.error((error as Error).message);
        }

        props.onChange();
    };

    const dragOver = (event: DragEvent, folder: string) => {
        const { types } = event.dataTransfer;

        if (props.readOnly) {
            return;
        }

        if (types.includes(DRAGGED) || types.includes('Files')) {
            event.preventDefault();
            event.stopPropagation();
            setOver(folder);
        }
    };

    const drop = (event: DragEvent, folder: string) => {
        if (props.readOnly) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        setOver(undefined);

        const path = event.dataTransfer.getData(DRAGGED);

        if (path) {
            void move(path, folder);

            return;
        }

        const uploading = toast.loading('Uploading…');

        void uploadDrop(props.project, event.dataTransfer, folder).then(
            (problems) => {
                toast.dismiss(uploading);
                problems.slice(0, 3).forEach((problem) => toast.error(problem));
                expand(folder, true);
                props.onChange();
            },
        );
    };

    const tree: Tree = { ...props, expanded, expand, over, dragOver, drop };

    return (
        <div className="flex h-full flex-col text-sm">
            <div className="flex items-center gap-1 border-b py-1 pr-2 pl-3">
                <span className="flex-1 truncate font-medium">
                    {props.project[1]}
                </span>
                {props.onFind && (
                    <Action
                        aria-label="Open a file by name"
                        title="Open a file (Ctrl+P)"
                        onClick={props.onFind}
                    >
                        <Search />
                    </Action>
                )}
                {!props.readOnly && (
                    <span className="flex" data-root-actions>
                        <NewButtons
                            project={props.project}
                            parent=""
                            onDone={(path, directory) => {
                                props.onChange();

                                if (!directory) {
                                    props.onOpen(path);
                                }
                            }}
                        />
                    </span>
                )}
                <Action
                    aria-label="Refresh files"
                    title="Refresh"
                    onClick={props.onChange}
                >
                    <RefreshCw />
                </Action>
                {props.onHide && (
                    <Action
                        aria-label="Hide the files"
                        title="Hide the files (Ctrl+B)"
                        onClick={props.onHide}
                    >
                        <PanelLeftClose />
                    </Action>
                )}
            </div>
            <div
                className={cn(
                    'min-h-0 flex-1 overflow-auto py-1',
                    over === '' && 'bg-primary/10',
                )}
                onDragOver={(event) => dragOver(event, '')}
                onDragLeave={(event) => {
                    if (
                        !event.currentTarget.contains(
                            event.relatedTarget as Node | null,
                        )
                    ) {
                        setOver(undefined);
                    }
                }}
                onDrop={(event) => drop(event, '')}
                onDragEnd={() => setOver(undefined)}
            >
                <Branch {...tree} open path="" depth={0} />
            </div>
        </div>
    );
}
