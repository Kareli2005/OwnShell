import { Head } from "@inertiajs/react";
import {
    Bot,
    Files,
    GitBranch,
    PanelLeftOpen,
    Save,
    Search,
    SquareTerminal,
    X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import GitPanel, {
    Counts,
    STATUS_LABEL,
    STATUS_STYLE,
} from "@/components/ide/git-panel";
import AppLogo from "@/components/app-logo";
import FileTree from "@/components/ide/file-tree";
import FileViewer from "@/components/ide/file-viewer";
import QuickOpen from "@/components/ide/quick-open";
import ShortcutsDialog from "@/components/ide/shortcuts-dialog";
import { useEditor } from "@/components/ide/use-editor";
import { useGit } from "@/components/ide/use-git";
import type { Marker } from "@/components/ide/use-git";
import { useResize } from "@/components/ide/use-resize";
import { useShortcuts } from "@/components/ide/use-shortcuts";
import Reveal from "@/components/reveal";
import ProjectSwitcher from "@/components/project-switcher";
import type { ProjectGroup } from "@/components/project-switcher";
import SideRail from "@/components/side-rail";
import SlidePanel from "@/components/slide-panel";
import TerminalPanel from "@/components/terminal/terminal-panel";
import { Button } from "@/components/ui/button";
import { useLayout } from "@/hooks/use-layout";
import { usePresence } from "@/hooks/use-presence";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { agent, dashboard } from "@/routes";
import { lines } from "@/routes/ide/git";

type Props = {
    projectName: string;
    environment: { id: number; name: string };
    terminalEnabled: boolean;
    agentReady: boolean;
    groups?: ProjectGroup[];
};

export default function Ide({
    projectName: name,
    environment,
    terminalEnabled,
    agentReady,
    groups,
}: Props) {
    const project: [number, string] = [environment.id, name];
    const git = useGit(project);
    const editor = useEditor(project, () => void git.refresh());
    const [view, setView] = useState<"files" | "git">("files");
    const [terminal, setTerminal] = useState(true);
    const phone = useLayout().layout === "phone";
    const [files, setFiles] = useState(true);
    const [finding, setFinding] = useState(false);
    const quickOpen = usePresence(finding);
    const [revision, setRevision] = useState(0);
    const unsaved = editor.hasUnsaved();
    const viewing = editor.tabs.find(
        ({ path, view }) => view && path === editor.active,
    );
    const sidebar = useResize("ide.sidebar", 256, [200, 600], (e) => e.clientX);
    const dock = useResize(
        "ide.terminal",
        280,
        [120, 700],
        (e) => window.innerHeight - e.clientY,
    );

    const fileChange = [
        ...(git.state?.staged ?? []),
        ...(git.state?.changes ?? []),
    ]
        .filter(({ path }) => path === editor.active)
        .reduce<
            { status: string; additions: number; deletions: number } | undefined
        >(
            (sum, change) => ({
                status:
                    change.status === "?" || !sum ? change.status : sum.status,
                additions: (sum?.additions ?? 0) + change.additions,
                deletions: (sum?.deletions ?? 0) + change.deletions,
            }),
            undefined,
        );

    useShortcuts({
        "mod+KeyS": () => void editor.save(),
        "mod+KeyP": () => setFinding(true),
        "mod+KeyB": () => setFiles((shown) => !shown),
        "mod+Backquote": () => setTerminal((shown) => !shown),
        "alt+KeyG": () => {
            setFiles(true);
            setView("git");
        },
        "alt+KeyW": () => editor.active && editor.close(editor.active),
        "alt+BracketLeft": () => editor.step(-1),
        "alt+BracketRight": () => editor.step(1),
        "alt+KeyN": () =>
            document
                .querySelector<HTMLElement>(
                    '[data-root-actions] [aria-label="New file"]',
                )
                ?.click(),
    });

    // A file dropped beside a drop target must not replace the page.
    useEffect(() => {
        const ignore = (event: DragEvent) => {
            if (event.dataTransfer?.types.includes("Files")) {
                event.preventDefault();
            }
        };

        window.addEventListener("dragover", ignore);
        window.addEventListener("drop", ignore);

        return () => {
            window.removeEventListener("dragover", ignore);
            window.removeEventListener("drop", ignore);
        };
    }, []);

    const { active } = editor;
    const { mark } = editor;
    const { stamp } = git;

    const layoutKey = git.state
        ? [
              git.state.branch,
              ...git.state.staged.map(({ path }) => path),
              ...git.state.changes.map(({ path }) => path),
          ].join("\n")
        : null;
    const seen = useRef<string | null>(null);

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
        if (!active) {
            return;
        }

        let current = true;

        api<Marker[]>(lines(project, { query: { path: active } })).then(
            (found) => current && mark(active, found),
            () => current && mark(active, []),
        );

        return () => {
            current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, stamp, environment.id, name]);

    useEffect(() => {
        if (!unsaved) {
            return;
        }

        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", warn);

        return () => window.removeEventListener("beforeunload", warn);
    }, [unsaved]);

    return (
        <div className="flex h-dvh flex-col overflow-hidden">
            <Head title={`${name} - IDE`} />

            <header
                className={cn(
                    "flex items-center gap-3 border-b px-3 py-2 text-sm",
                    phone && "gap-2 px-2",
                )}
            >
                {phone && (
                    <Button
                        size="icon"
                        variant={files ? "secondary" : "ghost"}
                        className="size-10 shrink-0"
                        aria-label="Files"
                        aria-pressed={files}
                        onClick={() => setFiles(!files)}
                    >
                        <Files />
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
                <ProjectSwitcher project={project} groups={groups} mode="ide" />
                {!phone && (
                    <span className="truncate text-muted-foreground">
                        {environment.name}
                    </span>
                )}
                <span className="ml-auto" />
                {!phone && <ShortcutsDialog />}
                <Button
                    size="sm"
                    variant="outline"
                    disabled={!editor.active}
                    className="pointer-coarse:h-10"
                    aria-label="Save"
                    onClick={() => void editor.save()}
                >
                    <Save />
                    {!phone && "Save"}
                </Button>
                {!phone && terminalEnabled && (
                    <Button
                        size="sm"
                        variant={terminal ? "secondary" : "outline"}
                        aria-pressed={terminal}
                        aria-label="Terminal"
                        onClick={() => setTerminal(!terminal)}
                    >
                        <SquareTerminal />
                        Terminal
                    </Button>
                )}
                {!phone && agentReady && (
                    <Button size="sm" variant="outline" asChild>
                        <a href={agent(project).url} aria-label="Agent mode">
                            <Bot />
                            Agent mode
                        </a>
                    </Button>
                )}
            </header>

            <div className="relative flex min-h-0 flex-1">
                <SideRail
                    open={!files && !phone}
                    actions={[
                        {
                            icon: PanelLeftOpen,
                            label: "Show the files",
                            hint: "Ctrl+B",
                            onClick: () => setFiles(true),
                        },
                        {
                            icon: Search,
                            label: "Open a file by name",
                            hint: "Ctrl+P",
                            onClick: () => setFinding(true),
                        },
                    ]}
                />

                <SlidePanel
                    open={files}
                    side="left"
                    size={phone ? "85vw" : `${sidebar.value}px`}
                    keep
                    className={cn(phone && "absolute inset-y-0 left-0 z-20")}
                >
                    <aside className="flex h-full flex-col border-r bg-background">
                        {phone && (terminalEnabled || agentReady) && (
                            <div className="flex shrink-0 gap-2 border-b p-2">
                                {terminalEnabled && (
                                    <Button
                                        variant={
                                            terminal ? "secondary" : "outline"
                                        }
                                        className="h-11 flex-1"
                                        aria-pressed={terminal}
                                        onClick={() => {
                                            setTerminal(!terminal);
                                            setFiles(false);
                                        }}
                                    >
                                        <SquareTerminal />
                                        Terminal
                                    </Button>
                                )}
                                {agentReady && (
                                    <Button
                                        variant="outline"
                                        className="h-11 flex-1"
                                        asChild
                                    >
                                        <a href={agent(project).url}>
                                            <Bot />
                                            Agent mode
                                        </a>
                                    </Button>
                                )}
                            </div>
                        )}
                        <div
                            role="tablist"
                            className="flex shrink-0 border-b text-sm"
                        >
                            {(
                                [
                                    ["files", Files, "Files"],
                                    ["git", GitBranch, "Source control"],
                                ] as const
                            ).map(([key, Icon, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    role="tab"
                                    aria-selected={view === key}
                                    title={
                                        key === "git"
                                            ? `${label} (Alt+G)`
                                            : label
                                    }
                                    className={cn(
                                        "flex flex-1 items-center justify-center gap-1.5 border-b-2 py-1.5 transition-colors",
                                        view === key
                                            ? "border-primary"
                                            : "border-transparent text-muted-foreground hover:text-foreground",
                                    )}
                                    onClick={() => setView(key)}
                                >
                                    <Icon className="size-4" />
                                    {label}
                                    {key === "git" && git.marks.size > 0 && (
                                        <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                                            {git.marks.size}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                        <div
                            className={cn(
                                "min-h-0 flex-1",
                                view !== "files" && "hidden",
                            )}
                        >
                            <FileTree
                                project={project}
                                onFind={() => setFinding(true)}
                                onHide={() => setFiles(false)}
                                active={editor.active}
                                revision={revision}
                                marks={git.marks}
                                onChange={() => {
                                    setRevision((value) => value + 1);
                                    void git.refresh();
                                }}
                                onOpen={(path) => {
                                    void editor.open(path);
                                    setFiles((shown) => shown && !phone);
                                }}
                                canRename={(path) =>
                                    !editor.hasUnsaved(path) ||
                                    window.confirm(
                                        "Unsaved changes will be lost.",
                                    )
                                }
                                onGone={editor.forget}
                            />
                        </div>
                        {view === "git" && (
                            <div className="min-h-0 flex-1">
                                <GitPanel
                                    project={project}
                                    state={git.state}
                                    stamp={git.stamp}
                                    active={editor.active}
                                    onRefresh={git.refresh}
                                    onOpen={(path) => {
                                        void editor.open(path);
                                        setFiles((shown) => shown && !phone);
                                    }}
                                    onDiskChange={() =>
                                        setRevision((value) => value + 1)
                                    }
                                />
                            </div>
                        )}
                        {!phone && (
                            <div
                                role="separator"
                                aria-orientation="vertical"
                                className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize hover:bg-primary/20"
                                onPointerDown={sidebar.onPointerDown}
                            />
                        )}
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
                                        "application/x-ownshell-tab",
                                        path,
                                    )
                                }
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    editor.reorder(
                                        event.dataTransfer.getData(
                                            "application/x-ownshell-tab",
                                        ),
                                        path,
                                    );
                                }}
                                onAuxClick={(event) =>
                                    event.button === 1 && editor.close(path)
                                }
                                className={cn(
                                    "flex animate-in items-center gap-1 border-r pr-1 transition-colors fade-in-0",
                                    editor.active === path
                                        ? "bg-muted"
                                        : "text-muted-foreground",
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
                                    <span
                                        className={cn(
                                            git.marks.has(path) &&
                                                STATUS_STYLE[
                                                    git.marks.get(path)!
                                                ],
                                        )}
                                    >
                                        {path.split("/").at(-1)}
                                    </span>
                                    {dirty && " •"}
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

                    {fileChange && (
                        <div className="flex shrink-0 animate-in items-center gap-3 border-b px-3 py-1 text-xs fade-in-0">
                            <span
                                className={cn(
                                    "font-medium",
                                    STATUS_STYLE[fileChange.status],
                                )}
                            >
                                {STATUS_LABEL[fileChange.status]}
                            </span>
                            <Counts
                                additions={fileChange.additions}
                                deletions={fileChange.deletions}
                            />
                            {git.state?.branch && (
                                <span className="ml-auto flex items-center gap-1 text-muted-foreground">
                                    <GitBranch className="size-3" />
                                    {git.state.branch}
                                </span>
                            )}
                        </div>
                    )}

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
                        {viewing && (
                            <FileViewer
                                project={project}
                                path={viewing.path}
                                preview={viewing.view === "preview"}
                            />
                        )}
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
