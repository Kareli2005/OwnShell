import { Head } from '@inertiajs/react';
import { Save, SquareTerminal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import AppLogo from '@/components/app-logo';
import FileTree from '@/components/ide/file-tree';
import { useEditor } from '@/components/ide/use-editor';
import TerminalPanel from '@/components/terminal/terminal-panel';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { show } from '@/routes/projects';

type Props = {
    projectName: string;
    environment: { id: number; name: string };
    terminalEnabled: boolean;
};

export default function Ide({
    projectName: name,
    environment,
    terminalEnabled,
}: Props) {
    const project: [number, string] = [environment.id, name];
    const editor = useEditor(project);
    const [terminal, setTerminal] = useState(true);
    const unsaved = editor.hasUnsaved();

    useEffect(() => {
        if (!unsaved) {
            return;
        }

        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, [unsaved]);

    return (
        <div className="flex h-dvh flex-col overflow-hidden">
            <Head title={`${name} - IDE`} />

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
                <span className="truncate text-muted-foreground">
                    {environment.name}
                </span>
                <Button
                    size="sm"
                    variant="outline"
                    className="ml-auto"
                    disabled={!editor.active}
                    onClick={() => void editor.save()}
                >
                    <Save />
                    Save
                </Button>
                {terminalEnabled && (
                    <Button
                        size="sm"
                        variant={terminal ? 'secondary' : 'outline'}
                        aria-pressed={terminal}
                        onClick={() => setTerminal(!terminal)}
                    >
                        <SquareTerminal />
                        Terminal
                    </Button>
                )}
            </header>

            <div className="flex min-h-0 flex-1">
                <aside className="w-64 shrink-0 border-r max-md:w-44">
                    <FileTree
                        project={project}
                        active={editor.active}
                        onOpen={(path) => void editor.open(path)}
                        canRename={(path) =>
                            !editor.hasUnsaved(path) ||
                            window.confirm('Unsaved changes will be lost.')
                        }
                        onGone={editor.forget}
                    />
                </aside>

                <main className="flex min-w-0 flex-1 flex-col">
                    <div
                        role="tablist"
                        className="flex shrink-0 overflow-x-auto border-b text-sm"
                    >
                        {editor.tabs.map(({ path, dirty }) => (
                            <div
                                key={path}
                                className={cn(
                                    'flex items-center gap-1 border-r pr-1',
                                    editor.active === path
                                        ? 'bg-muted'
                                        : 'text-muted-foreground',
                                )}
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={editor.active === path}
                                    title={path}
                                    className="py-1.5 pl-3 whitespace-nowrap"
                                    onClick={() => editor.activate(path)}
                                >
                                    {path.split('/').at(-1)}
                                    {dirty && ' •'}
                                </button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-6"
                                    aria-label={`Close ${path}`}
                                    onClick={() => editor.close(path)}
                                >
                                    <X />
                                </Button>
                            </div>
                        ))}
                    </div>

                    {editor.conflict && (
                        <div className="flex flex-wrap items-center gap-2 border-b bg-muted px-3 py-2 text-sm">
                            <span className="flex-1">
                                This file changed on disk since you opened it.
                            </span>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={editor.reload}
                            >
                                Load the new one
                            </Button>
                            <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => void editor.save(true)}
                            >
                                Overwrite
                            </Button>
                        </div>
                    )}

                    <div className="relative min-h-0 flex-1">
                        <div
                            ref={editor.container}
                            className="absolute inset-0"
                        />
                        {!editor.active && (
                            <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
                                Choose a file to edit.
                            </p>
                        )}
                    </div>

                    {terminalEnabled && terminal && (
                        <div className="h-2/5 shrink-0 border-t">
                            <TerminalPanel
                                environment={environment.id}
                                project={name}
                                fill
                            />
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
