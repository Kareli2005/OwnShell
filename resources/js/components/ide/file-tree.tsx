import {
    ChevronRight,
    File,
    FilePlus,
    Folder,
    FolderOpen,
    FolderPlus,
    Pencil,
    RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import ConfirmDelete from '@/components/confirm-delete';
import NameDialog from '@/components/ide/name-dialog';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { destroy, index, rename, store } from '@/routes/ide/files';

type Entry = { name: string; directory: boolean };

type Props = {
    project: [number, string];
    active?: string;
    onOpen: (path: string) => void;
    /** Called before a file or folder is renamed; false stops it. */
    canRename: (path: string) => boolean;
    onGone: (path: string) => void;
};

const join = (parent: string, name: string) =>
    parent ? `${parent}/${name}` : name;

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
    reload,
    ...tree
}: Props & {
    entry: Entry;
    parent: string;
    depth: number;
    reload: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [version, setVersion] = useState(0);
    const path = join(parent, entry.name);
    const Icon = entry.directory ? (open ? FolderOpen : Folder) : File;

    return (
        <li>
            <div
                className={cn(
                    'group flex items-center pr-1 hover:bg-muted',
                    tree.active === path && 'bg-muted',
                )}
            >
                <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left"
                    style={{ paddingLeft: depth * 12 + 8 }}
                    onClick={() =>
                        entry.directory ? setOpen(!open) : tree.onOpen(path)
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
                    <span className="truncate">{entry.name}</span>
                </button>
                <span className="hidden shrink-0 group-focus-within:flex group-hover:flex">
                    {entry.directory && (
                        <NewButtons
                            project={tree.project}
                            parent={path}
                            onDone={(created, directory) => {
                                setOpen(true);
                                setVersion(version + 1);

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
                            if (name === entry.name || !tree.canRename(path)) {
                                return;
                            }

                            await api(rename(tree.project), {
                                path,
                                to: join(parent, name),
                            });
                            tree.onGone(path);
                            reload();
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
                            reload();
                        }}
                    />
                </span>
            </div>
            {open && (
                <Branch key={version} {...tree} path={path} depth={depth + 1} />
            )}
        </li>
    );
}

function Branch({
    path,
    depth,
    ...tree
}: Props & { path: string; depth: number }) {
    const [entries, setEntries] = useState<Entry[]>();
    const [error, setError] = useState<string>();
    const [version, setVersion] = useState(0);
    const [environment, project] = tree.project;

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
    }, [environment, project, path, version]);

    if (error) {
        return <p className="px-3 py-1 text-destructive">{error}</p>;
    }

    return (
        <ul>
            {entries?.map((entry) => (
                <Row
                    key={entry.name}
                    {...tree}
                    entry={entry}
                    parent={path}
                    depth={depth}
                    reload={() => setVersion((value) => value + 1)}
                />
            ))}
        </ul>
    );
}

export default function FileTree(tree: Props) {
    const [version, setVersion] = useState(0);
    const refresh = () => setVersion((value) => value + 1);

    return (
        <div className="flex h-full flex-col text-sm">
            <div className="flex items-center gap-1 border-b px-3 py-1">
                <span className="flex-1 truncate font-medium">
                    {tree.project[1]}
                </span>
                <NewButtons
                    project={tree.project}
                    parent=""
                    onDone={(path, directory) => {
                        refresh();

                        if (!directory) {
                            tree.onOpen(path);
                        }
                    }}
                />
                <Action
                    aria-label="Refresh files"
                    title="Refresh"
                    onClick={refresh}
                >
                    <RefreshCw />
                </Action>
            </div>
            <div className="min-h-0 flex-1 overflow-auto py-1">
                <Branch key={version} {...tree} path="" depth={0} />
            </div>
        </div>
    );
}
