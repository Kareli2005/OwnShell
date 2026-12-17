import { ChevronRight, Folder, FolderOpen, FolderSearch } from 'lucide-react';
import { useEffect, useState } from 'react';
import Collapse from '@/components/collapse';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { index } from '@/routes/folders';

type Listing = { path: string; folders: string[] };

type Props = {
    id: string;
    name: string;
    defaultValue?: string;
    placeholder?: string;
    required?: boolean;
};

type BranchProps = {
    path: string;
    label: string;
    selected: string;
    onSelect: (path: string) => void;
    startOpen?: boolean;
};

async function listFolders(path?: string): Promise<Listing> {
    const response = await fetch(index({ query: { path } }).url, {
        headers: { Accept: 'application/json' },
    });
    const body = (await response.json()) as Listing & { message?: string };

    if (!response.ok) {
        throw new Error(body.message ?? 'This folder can not be opened.');
    }

    return body;
}

function Branch({
    path,
    label,
    selected,
    onSelect,
    startOpen = false,
}: BranchProps) {
    const [open, setOpen] = useState(startOpen);
    const [folders, setFolders] = useState<string[]>();
    const [error, setError] = useState<string>();
    const active = selected === path;
    const Icon = open ? FolderOpen : Folder;

    useEffect(() => {
        if (!open) {
            return;
        }

        let current = true;

        listFolders(path).then(
            (listing) => {
                if (current) {
                    setFolders(listing.folders);
                    setError(undefined);
                }
            },
            (reason: Error) => {
                if (current) {
                    setError(reason.message);
                }
            },
        );

        return () => {
            current = false;
        };
    }, [open, path]);

    return (
        <li>
            <div
                className={cn(
                    'flex items-center rounded-md transition-colors hover:bg-muted',
                    active && 'bg-muted font-medium',
                )}
            >
                <button
                    type="button"
                    aria-expanded={open}
                    aria-label={`${open ? 'Close' : 'Open'} ${label}`}
                    onClick={() => setOpen(!open)}
                    className="cursor-pointer p-1.5"
                >
                    <ChevronRight
                        className={cn(
                            'size-4 transition-transform',
                            open && 'rotate-90',
                        )}
                    />
                </button>
                <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelect(path)}
                    onDoubleClick={() => setOpen(!open)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1.5 pr-2 text-left"
                >
                    <Icon className="size-4 shrink-0" />
                    <span className="truncate">{label}</span>
                </button>
            </div>
            <Collapse open={open && Boolean(folders ?? error)}>
                <ul className="ml-3.5 border-l pl-2">
                    {folders?.map((folder) => (
                        <Branch
                            key={folder}
                            path={`${path === '/' ? '' : path}/${folder}`}
                            label={folder}
                            selected={selected}
                            onSelect={onSelect}
                        />
                    ))}
                    {(error || folders?.length === 0) && (
                        <li className="px-2 py-1.5 text-xs text-muted-foreground">
                            {error ?? 'No folders'}
                        </li>
                    )}
                </ul>
            </Collapse>
        </li>
    );
}

/** A path input with a button that opens a tree of the server's folders. */
export default function FolderPicker({
    id,
    name,
    defaultValue = '',
    placeholder,
    required,
}: Props) {
    const [value, setValue] = useState(defaultValue);
    const [open, setOpen] = useState(false);
    const [home, setHome] = useState<string>();
    const [error, setError] = useState<string>();

    const toggle = () => {
        setOpen(!open);

        if (!open && !home) {
            listFolders().then(
                (listing) => {
                    setHome(listing.path);
                    setError(undefined);
                },
                (reason: Error) => setError(reason.message),
            );
        }
    };

    const branch = { selected: value, onSelect: setValue };

    return (
        <div className="min-w-0">
            <div className="flex gap-2">
                <Input
                    id={id}
                    name={name}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    placeholder={placeholder}
                    required={required}
                />
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Browse folders"
                    aria-expanded={open}
                    onClick={toggle}
                    className="shrink-0"
                >
                    <FolderSearch />
                </Button>
            </div>
            <Collapse open={open && Boolean(home ?? error)}>
                <ul className="mt-2 rounded-md border p-1 text-sm">
                    {home && (
                        <>
                            {defaultValue && defaultValue !== home && (
                                <Branch
                                    path={defaultValue}
                                    label={`Current (${defaultValue})`}
                                    {...branch}
                                />
                            )}
                            <Branch
                                path={home}
                                label={`Home (${home})`}
                                startOpen
                                {...branch}
                            />
                            <Branch path="/" label="Server (/)" {...branch} />
                        </>
                    )}
                    {error && (
                        <li className="p-2 text-xs text-muted-foreground">
                            {error}
                        </li>
                    )}
                </ul>
            </Collapse>
        </div>
    );
}
