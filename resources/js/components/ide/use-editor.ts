import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { monaco } from '@/components/ide/monaco';
import type { Marker } from '@/components/ide/use-git';
import { useDark } from '@/hooks/use-dark';
import { api } from '@/lib/api';
import { show, update } from '@/routes/ide/files';

type Buffer = {
    model: monaco.editor.ITextModel;
    version: string;
    saved: number;
    marks: string[];
};

export type Tab = {
    path: string;
    dirty: boolean;
    view?: 'preview' | 'binary';
};

const PREVIEW = new Set([
    'png',
    'jpg',
    'jpeg',
    'gif',
    'webp',
    'avif',
    'bmp',
    'ico',
    'svg',
    'mp4',
    'webm',
    'mp3',
    'wav',
    'ogg',
    'pdf',
]);

const NOT_TEXT = ['This is not a text file.', 'Files over 2 MB'];

const within = (path: string, parent: string) =>
    path === parent || path.startsWith(`${parent}/`);

/** The open files of a project in one Monaco editor. */
export function useEditor(project: [number, string], onSaved?: () => void) {
    const container = useRef<HTMLDivElement>(null);
    const editor = useRef<monaco.editor.IStandaloneCodeEditor>(null);
    const buffers = useRef(new Map<string, Buffer>());
    const current = useRef<string>(undefined);
    const [active, setActive] = useState<string>();
    const [tabs, setTabs] = useState<Tab[]>([]);
    const [conflict, setConflict] = useState<string>();
    const dark = useDark();

    const markDirty = (path: string) => {
        const buffer = buffers.current.get(path);

        if (buffer) {
            const dirty =
                buffer.model.getAlternativeVersionId() !== buffer.saved;

            setTabs((all) =>
                all.map((tab) => (tab.path === path ? { ...tab, dirty } : tab)),
            );
        }
    };

    const activate = (path?: string) => {
        current.current = path;
        setActive(path);
        setConflict(undefined);
        editor.current?.setModel(
            (path && buffers.current.get(path)?.model) || null,
        );
        editor.current?.focus();
    };

    const addView = (path: string, view: Tab['view']) =>
        setTabs((all) =>
            all.some((tab) => tab.path === path)
                ? all
                : [...all, { path, dirty: false, view }],
        );

    const open = async (path: string) => {
        const extension = path.split('.').pop()?.toLowerCase() ?? '';

        if (PREVIEW.has(extension)) {
            addView(path, 'preview');
            activate(path);

            return;
        }

        if (!buffers.current.has(path)) {
            try {
                const file = await api<{ content: string; version: string }>(
                    show(project, { query: { path } }),
                );

                if (!buffers.current.has(path)) {
                    const model = monaco.editor.createModel(
                        file.content,
                        undefined,
                        monaco.Uri.file(path),
                    );

                    buffers.current.set(path, {
                        model,
                        version: file.version,
                        saved: model.getAlternativeVersionId(),
                        marks: [],
                    });
                    model.onDidChangeContent(() => markDirty(path));
                    setTabs((all) => [...all, { path, dirty: false }]);
                }
            } catch (error) {
                const { message } = error as Error;

                if (NOT_TEXT.some((text) => message.startsWith(text))) {
                    addView(path, 'binary');
                    activate(path);
                } else {
                    toast.error(message);
                }

                return;
            }
        }

        activate(path);
    };

    const save = async (overwrite = false) => {
        const path = current.current;
        const buffer = path ? buffers.current.get(path) : undefined;

        if (!path || !buffer) {
            return;
        }

        const saved = buffer.model.getAlternativeVersionId();

        try {
            const { version } = await api<{ version: string }>(
                update(project),
                {
                    path,
                    content: buffer.model.getValue(),
                    version: overwrite ? null : buffer.version,
                },
            );

            buffer.version = version;
            buffer.saved = saved;
            setConflict(undefined);
            markDirty(path);
            onSaved?.();
        } catch (error) {
            const { message } = error as Error;

            if (message.includes('changed on disk')) {
                setConflict(path);
            } else {
                toast.error(message);
            }
        }
    };

    /** Show which lines of a file were added, changed or removed since the last commit. */
    const mark = (path: string, markers: Marker[]) => {
        const buffer = buffers.current.get(path);

        if (!buffer) {
            return;
        }

        const last = buffer.model.getLineCount();

        buffer.marks = buffer.model.deltaDecorations(
            buffer.marks,
            markers.map(({ type, from, to }) => ({
                range: new monaco.Range(
                    Math.min(from, last),
                    1,
                    Math.min(to, last),
                    1,
                ),
                options: {
                    isWholeLine: true,
                    linesDecorationsClassName: `git-gutter git-gutter-${type}`,
                    overviewRuler: {
                        color: {
                            added: '#2ea043',
                            modified: '#1f6feb',
                            deleted: '#f85149',
                        }[type],
                        position: monaco.editor.OverviewRulerLane.Left,
                    },
                },
            })),
        );
    };

    const drop = (paths: string[]) => {
        paths.forEach((path) => {
            buffers.current.get(path)?.model.dispose();
            buffers.current.delete(path);
        });

        const rest = tabs.filter(({ path }) => !paths.includes(path));
        setTabs(rest);

        if (current.current && paths.includes(current.current)) {
            activate(rest.at(-1)?.path);
        }
    };

    const close = (path: string) => {
        const dirty = tabs.find((tab) => tab.path === path)?.dirty;

        if (!dirty || window.confirm(`Close ${path} without saving?`)) {
            drop([path]);
        }
    };

    /** Close the tabs of a file or folder that was renamed or deleted. */
    const forget = (path: string) =>
        drop(tabs.map((tab) => tab.path).filter((tab) => within(tab, path)));

    const reload = () => {
        const path = current.current;

        if (path) {
            drop([path]);
            void open(path);
        }
    };

    /** Put one tab where another is. */
    const reorder = (path: string, before: string) =>
        setTabs((all) => {
            const moved = all.find((tab) => tab.path === path);
            const to = all.findIndex((tab) => tab.path === before);

            if (!moved || to < 0 || path === before) {
                return all;
            }

            const rest = all.filter((tab) => tab !== moved);
            rest.splice(to, 0, moved);

            return rest;
        });

    const step = (by: number) => {
        const at = tabs.findIndex(({ path }) => path === current.current);

        if (tabs.length > 0) {
            activate(tabs[(at + by + tabs.length) % tabs.length].path);
        }
    };

    const hasUnsaved = (path = '') =>
        tabs.some((tab) => tab.dirty && (!path || within(tab.path, path)));

    useEffect(() => {
        const instance = monaco.editor.create(container.current!, {
            model: null,
            automaticLayout: true,
            fontSize: 14,
            minimap: { enabled: false },
            scrollbar: {
                verticalScrollbarSize: 10,
                horizontalScrollbarSize: 10,
                useShadows: false,
            },
        });
        const open = buffers.current;

        editor.current = instance;

        return () => {
            instance.dispose();
            open.forEach(({ model }) => model.dispose());
            open.clear();
        };
    }, []);

    useEffect(() => {
        monaco.editor.setTheme(dark ? 'vs-dark' : 'vs');
    }, [dark]);

    return {
        container,
        tabs,
        active,
        conflict,
        open,
        activate,
        close,
        forget,
        save,
        reload,
        reorder,
        mark,
        step,
        hasUnsaved,
    };
}
