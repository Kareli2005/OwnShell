import { Head } from '@inertiajs/react';
import { PanelLeftOpen, Save, Search, SquareTerminal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import AppLogo from '@/components/app-logo';
import FileTree from '@/components/ide/file-tree';
import QuickOpen from '@/components/ide/quick-open';
import ShortcutsDialog from '@/components/ide/shortcuts-dialog';
import { useEditor } from '@/components/ide/use-editor';
import { useResize } from '@/components/ide/use-resize';
import { useShortcuts } from '@/components/ide/use-shortcuts';
import Reveal from '@/components/reveal';
import SlidePanel from '@/components/slide-panel';
import TerminalPanel from '@/components/terminal/terminal-panel';
import { Button } from '@/components/ui/button';
import { usePresence } from '@/hooks/use-presence';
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
    const [files, setFiles] = useState(true);
    const [finding, setFinding] = useState(false);
    const quickOpen = usePresence(finding);
    const [revision, setRevision] = useState(0);
    const unsaved = editor.hasUnsaved();
    const sidebar = useResize('ide.sidebar', 256, [200, 600], (e) => e.clientX);
    const dock = useResize(
        'ide.terminal',
        280,
        [120, 700],
        (e) => window.innerHeight - e.clientY,
    );

    useShortcuts({
        'mod+KeyS': () => void editor.save(),
        'mod+KeyP': () => setFinding(true),
        'mod+KeyB': () => setFiles((shown) => !shown),
        'mod+Backquote': () => setTerminal((shown) => !shown),
        'alt+KeyW': () => editor.active && editor.close(editor.active),
        'alt+BracketLeft': () => editor.step(-1),
        'alt+BracketRight': () => editor.step(1),
        'alt+KeyN': () =>
            document
                .querySelector<HTMLElement>(
                    '[data-root-actions] [aria-label="New file"]',
                )
                ?.click(),
    });

    // A file dropped beside a drop target must not replace the page.
    useEffect(() => {
        const ignore = (event: DragEvent) => {
            if (event.dataTransfer?.types.includes('Files')) {
                event.preventDefault();
            }
        };

        window.addEventListener('dragover', ignore);
        window.addEventListener('drop', ignore);

        return () => {
            window.removeEventListener('dragover', ignore);
            window.removeEventListener('drop', ignore);
        };
    }, []);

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
                <span className="ml-auto" />
                <ShortcutsDialog />
                <Button
                    size="sm"
                    variant="outline"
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
                <SlidePanel open={!files} side="left" size="2.5rem">
                    <div className="flex h-full flex-col items-center gap-1 border-r py-1">
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            aria-label="Show the files"
                            title="Show the files (Ctrl+B)"
                            onClick={() => setFiles(true)}
                        >
                            <PanelLeftOpen />
                        </Button>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-8"
                            aria-label="Open a file by name"
                            title="Open a file (Ctrl+P)"
                            onClick={() => setFinding(true)}
                        >
                            <Search />
                        </Button>
                    </div>
                </SlidePanel>

                <SlidePanel
                    open={files}
                    side="left"
                    size={`${sidebar.value}px`}
                    keep
                >
                    <aside className="h-full border-r">
                        <FileTree
                            project={project}
                            onFind={() => setFinding(true)}
                            onHide={() => setFiles(false)}
                            active={editor.active}
                            revision={revision}
                            onChange={() => setRevision((value) => value + 1)}
                            onOpen={(path) => void editor.open(path)}
                            canRename={(path) =>
                                !editor.hasUnsaved(path) ||
                                window.confirm('Unsaved changes will be lost.')
                            }
                            onGone={editor.forget}
                        />
                        <div
                            role="separator"
                            aria-orientation="vertical"
                            className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize hover:bg-primary/20"
                            onPointerDown={sidebar.onPointerDown}
                        />
                    </aside>
                </SlidePanel>

                <main className="flex min-w-0 flex-1 flex-col">
                    <div
                        role="tablist"
                        className="flex shrink-0 overflow-x-auto border-b text-sm"
                    >
                        {editor.tabs.map(({ path, dirty }) => (
                            <div
                                key={path}
                                draggable
                                onDragStart={(event) =>
                                    event.dataTransfer.setData(
                                        'application/x-ownshell-tab',
                                        path,
                                    )
                                }
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    editor.reorder(
                                        event.dataTransfer.getData(
                                            'application/x-ownshell-tab',
                                        ),
                                        path,
                                    );
                                }}
                                onAuxClick={(event) =>
                                    event.button === 1 && editor.close(path)
                                }
                                className={cn(
                                    'flex animate-in items-center gap-1 border-r pr-1 transition-colors fade-in-0',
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

                    <Reveal open={Boolean(editor.conflict)}>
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
                    </Reveal>

                    <div className="relative min-h-0 flex-1">
                        <div
                            ref={editor.container}
                            className="absolute inset-0"
                        />
                        {!editor.active && (
                            <p className="absolute inset-0 flex animate-in items-center justify-center text-sm text-muted-foreground fade-in-0">
                                Choose a file to edit.
                            </p>
                        )}
                    </div>

                    {terminalEnabled && (
                        <SlidePanel
                            open={terminal}
                            side="bottom"
                            size={`min(${dock.value}px, 75dvh)`}
                        >
                            <div className="h-full border-t">
                                <div
                                    role="separator"
                                    aria-orientation="horizontal"
                                    className="absolute inset-x-0 -top-1 z-10 h-2 cursor-row-resize hover:bg-primary/20"
                                    onPointerDown={dock.onPointerDown}
                                />
                                <TerminalPanel
                                    environment={environment.id}
                                    project={name}
                                    fill
                                />
                            </div>
                        </SlidePanel>
                    )}
                </main>
            </div>

            {quickOpen.present && (
                <QuickOpen
                    open={finding}
                    project={project}
                    onClose={() => setFinding(false)}
                    onOpen={(path) => void editor.open(path)}
                />
            )}
        </div>
    );
}
