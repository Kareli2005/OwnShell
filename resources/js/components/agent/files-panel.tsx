import { FilePen, FilePlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Changed } from '@/components/agent/changed-files';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { show } from '@/routes/ide/files';

type Props = { project: [number, string]; files: Changed[] };

/** Shows the files the agent changed and what they contain now. */
export default function FilesPanel({ project, files }: Props) {
    const [environment, name] = project;
    const [picked, setPicked] = useState<string>();
    const [loaded, setLoaded] = useState<{ key: string; content: string }>();
    const [failed, setFailed] = useState<string>();
    const current = files.find(({ path }) => path === picked) ?? files.at(-1);
    const key = current ? `${current.path}:${current.version}` : '';

    useEffect(() => {
        if (!current) {
            return;
        }

        let live = true;

        api<{ content: string }>(
            show([environment, name], { query: { path: current.path } }),
        )
            .then(({ content }) => {
                if (live) {
                    setFailed(undefined);
                    setLoaded({ key, content });
                }
            })
            .catch((error: Error) => live && setFailed(error.message));

        return () => {
            live = false;
        };
    }, [key, current, environment, name]);

    useEffect(() => {
        setPicked(undefined);
    }, [files.at(-1)?.path]);

    if (!current) {
        return (
            <p className="text-sm text-muted-foreground">
                Files the agent adds or changes appear here.
            </p>
        );
    }

    const lines = loaded?.key === key ? loaded.content.split('\n') : null;

    return (
        <div className="flex h-full min-h-0 flex-col gap-3">
            <ul className="max-h-40 shrink-0 space-y-0.5 overflow-y-auto">
                {files.map(({ path, action }) => {
                    const Icon = action === 'added' ? FilePlus : FilePen;

                    return (
                        <li key={path}>
                            <button
                                type="button"
                                title={path}
                                aria-current={path === current.path}
                                onClick={() => setPicked(path)}
                                className={cn(
                                    'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted pointer-coarse:py-2.5',
                                    path === current.path && 'bg-muted',
                                )}
                            >
                                <Icon
                                    className={cn(
                                        'size-4 shrink-0',
                                        action === 'added'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-muted-foreground',
                                    )}
                                />
                                <span className="min-w-0 flex-1 truncate font-mono">
                                    {path}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border bg-card font-mono text-xs leading-5">
                {failed ? (
                    <p className="p-3 text-destructive-foreground">{failed}</p>
                ) : lines ? (
                    <div className="w-max min-w-full py-2">
                        {lines.map((line, index) => (
                            <div
                                key={index}
                                className="flex px-3 whitespace-pre"
                            >
                                <span className="mr-3 w-8 shrink-0 text-right text-muted-foreground select-none">
                                    {index + 1}
                                </span>
                                {line}
                            </div>
                        ))}
                    </div>
                ) : (
                    <Spinner className="m-3 text-muted-foreground" />
                )}
            </div>
        </div>
    );
}
