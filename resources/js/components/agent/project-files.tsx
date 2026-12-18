import { File, Folder, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FilePreview } from '@/components/agent/files-panel';
import FileTree from '@/components/ide/file-tree';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { all } from '@/routes/ide/files';

const SHOWN = 50;

const matches = (path: string, query: string) =>
    path.toLowerCase().includes(query);

type Props = {
    project: [number, string];
    revision: number;
    marks: Map<string, string>;
    onRefresh: () => void;
};

/** Browse the files of the project as they are on the current branch. */
export default function ProjectFiles({
    project,
    revision,
    marks,
    onRefresh,
}: Props) {
    const [picked, setPicked] = useState<string>();
    const [query, setQuery] = useState('');
    const [paths, setPaths] = useState<string[]>([]);
    const [environment, name] = project;

    useEffect(() => {
        api<string[]>(all([environment, name])).then(setPaths, () => {});
    }, [environment, name, revision]);

    const wanted = query.trim().toLowerCase();
    const folders = new Set<string>();

    for (const path of paths) {
        const parts = path.split('/');

        for (let i = 1; i < parts.length; i++) {
            folders.add(parts.slice(0, i).join('/'));
        }
    }

    const found = wanted
        ? [
              ...[...folders]
                  .filter((p) => matches(p, wanted))
                  .map((p) => ({ p, folder: true })),
              ...paths
                  .filter((p) => matches(p, wanted))
                  .map((p) => ({ p, folder: false })),
          ]
              .sort((a, b) => a.p.length - b.p.length)
              .slice(0, SHOWN)
        : [];

    return (
        <div className="flex h-full min-h-0 flex-col gap-3">
            <div className="group relative -m-1 shrink-0 p-1">
                <Search className="absolute top-3.5 left-3.5 size-4 text-muted-foreground group-focus-within:text-foreground" />
                <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search files and folders"
                    aria-label="Search files and folders"
                    className="rounded-lg bg-muted/40 pr-8 pl-9 transition-none"
                />
                {query && (
                    <Button
                        size="icon"
                        variant="ghost"
                        className="absolute top-1.5 right-1.5 size-7 text-muted-foreground"
                        aria-label="Clear search"
                        onClick={() => setQuery('')}
                    >
                        <X />
                    </Button>
                )}
            </div>
            <div className="max-h-72 min-h-32 shrink-0 overflow-auto rounded-lg border">
                {wanted ? (
                    found.length ? (
                        <ul className="p-1 text-sm">
                            {found.map(({ p, folder }) => (
                                <li key={`${folder}${p}`}>
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent pointer-coarse:py-2.5"
                                        onClick={() =>
                                            folder
                                                ? setQuery(`${p}/`)
                                                : setPicked(p)
                                        }
                                    >
                                        {folder ? (
                                            <Folder className="size-4 shrink-0 text-muted-foreground" />
                                        ) : (
                                            <File className="size-4 shrink-0 text-muted-foreground" />
                                        )}
                                        <span className="min-w-0 truncate">
                                            <span className="text-muted-foreground">
                                                {p.includes('/')
                                                    ? p.slice(
                                                          0,
                                                          p.lastIndexOf('/') +
                                                              1,
                                                      )
                                                    : ''}
                                            </span>
                                            <span className="font-medium">
                                                {p.slice(
                                                    p.lastIndexOf('/') + 1,
                                                )}
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="p-3 text-sm text-muted-foreground">
                            Nothing matches.
                        </p>
                    )
                ) : (
                    <FileTree
                        project={project}
                        active={picked}
                        revision={revision}
                        marks={marks}
                        readOnly
                        onOpen={setPicked}
                        onChange={onRefresh}
                        onGone={() => {}}
                        canRename={() => false}
                    />
                )}
            </div>
            {picked ? (
                <FilePreview
                    project={project}
                    path={picked}
                    version={String(revision)}
                />
            ) : (
                <p className="text-sm text-muted-foreground">
                    Pick a file to see what it contains.
                </p>
            )}
        </div>
    );
}
