import { Download, FilePen, FilePlus } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import CopyButton from '@/components/agent/copy-button';
import type { Changed } from '@/components/agent/changed-files';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { show } from '@/routes/ide/files';

const FileViewer = lazy(() => import('@/components/agent/file-viewer'));

/** Save the text to the computer under the name of the file. */
function download(path: string, content: string) {
    const link = document.createElement('a');

    link.href = URL.createObjectURL(new Blob([content]));
    link.download = path.split('/').pop() ?? 'file';
    link.click();
    URL.revokeObjectURL(link.href);
}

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

    const text = loaded?.key === key ? loaded.content : null;

    return (
        <div className="flex h-full min-h-0 flex-col gap-3">
            <ul className="max-h-28 shrink-0 space-y-0.5 overflow-y-auto sm:max-h-40">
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
            <div className="flex shrink-0 items-center gap-1">
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
                    {current.path}
                </span>
                {text !== null && (
                    <>
                        <CopyButton text={() => text} />
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground"
                            aria-label="Download"
                            title="Download"
                            onClick={() => download(current.path, text)}
                        >
                            <Download />
                        </Button>
                    </>
                )}
            </div>
            <div className="min-h-64 flex-1 overflow-hidden rounded-lg border">
                {failed ? (
                    <p className="p-3 text-sm text-destructive-foreground">
                        {failed}
                    </p>
                ) : text !== null ? (
                    <Suspense fallback={<Spinner className="m-3" />}>
                        <FileViewer path={current.path} content={text} />
                    </Suspense>
                ) : (
                    <Spinner className="m-3 text-muted-foreground" />
                )}
            </div>
        </div>
    );
}
