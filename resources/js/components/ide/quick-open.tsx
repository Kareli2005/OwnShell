import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { all } from '@/routes/ide/files';

const SHOWN = 50;

/** Whether the letters appear in the path in this order. */
const matches = (path: string, query: string) => {
    let at = 0;

    for (const letter of query) {
        at = path.indexOf(letter, at) + 1;

        if (at === 0) {
            return false;
        }
    }

    return true;
};

type Props = {
    open: boolean;
    project: [number, string];
    onClose: () => void;
    onOpen: (path: string) => void;
};

/** Finds a file of the project by parts of its path. */
export default function QuickOpen({ open, project, onClose, onOpen }: Props) {
    const [files, setFiles] = useState<string[]>();
    const [error, setError] = useState<string>();
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(0);
    const [environment, name] = project;
    const chosen = useRef(false);

    useEffect(() => {
        api<string[]>(all([environment, name])).then(
            setFiles,
            (reason: Error) => setError(reason.message),
        );
    }, [environment, name]);

    const wanted = query.toLowerCase().replaceAll(' ', '');
    const found = (files ?? [])
        .filter((path) => matches(path.toLowerCase(), wanted))
        .sort(
            (a, b) =>
                Number(!a.toLowerCase().includes(wanted)) -
                    Number(!b.toLowerCase().includes(wanted)) ||
                a.length - b.length,
        )
        .slice(0, SHOWN);

    const choose = (path: string) => {
        chosen.current = true;
        onClose();
        onOpen(path);
    };

    const keys = (event: KeyboardEvent) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setSelected((selected + step + found.length) % (found.length || 1));
        } else if (event.key === 'Enter' && found[selected]) {
            event.preventDefault();
            choose(found[selected]);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(shown) => !shown && onClose()}>
            <DialogContent
                className="top-24 translate-y-0 gap-2 p-3 sm:max-w-xl"
                onCloseAutoFocus={(event) =>
                    chosen.current && event.preventDefault()
                }
            >
                <DialogTitle className="sr-only">Open a file</DialogTitle>
                <DialogDescription className="sr-only">
                    Type a part of its name
                </DialogDescription>
                <Input
                    aria-label="File name"
                    placeholder="Open a file…"
                    className="mr-8 w-[calc(100%-2rem)]"
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setSelected(0);
                    }}
                    onKeyDown={keys}
                    autoComplete="off"
                    spellCheck={false}
                />
                <ul className="max-h-80 overflow-auto font-mono text-xs">
                    {found.map((path, index) => (
                        <li key={path}>
                            <button
                                type="button"
                                ref={(node) => {
                                    if (index === selected) {
                                        node?.scrollIntoView({
                                            block: 'nearest',
                                        });
                                    }
                                }}
                                className={cn(
                                    'w-full truncate rounded px-2 py-1.5 text-left transition-colors hover:bg-muted',
                                    index === selected && 'bg-muted',
                                )}
                                onClick={() => choose(path)}
                            >
                                {path}
                            </button>
                        </li>
                    ))}
                </ul>
                {(error || found.length === 0) && (
                    <p className="px-2 pb-1 text-sm text-muted-foreground">
                        {error ?? (files ? 'No file matches.' : 'Loading…')}
                    </p>
                )}
            </DialogContent>
        </Dialog>
    );
}
