import { FileText, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Attachment } from '@/components/agent/use-attachments';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { raw, show } from '@/routes/agent/files';

const chip =
    'flex h-14 max-w-56 items-center gap-2 rounded-lg border bg-background px-3 text-sm';

/** The files waiting above the message field. */
export function PendingFiles({
    attachments,
    onRemove,
}: {
    attachments: Attachment[];
    onRemove: (attachment: Attachment) => void;
}) {
    return (
        <ul className="flex flex-wrap gap-2 p-1.5">
            {attachments.map((attachment) => {
                const { id, name, preview, stored } = attachment;

                return (
                    <li key={id} className="relative animate-in fade-in-0">
                        {preview ? (
                            <img
                                src={preview}
                                alt={name}
                                title={name}
                                className="size-14 rounded-lg border object-cover"
                            />
                        ) : (
                            <span className={chip} title={name}>
                                <FileText className="size-4 shrink-0 text-muted-foreground" />
                                <span className="truncate">{name}</span>
                            </span>
                        )}
                        {!stored && (
                            <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/70">
                                <Spinner aria-label={`Uploading ${name}`} />
                            </span>
                        )}
                        <button
                            type="button"
                            aria-label={`Remove ${name}`}
                            className="absolute -top-1.5 -right-1.5 rounded-full border bg-background p-0.5 shadow-sm hover:bg-accent pointer-coarse:p-1.5"
                            onClick={() => onRemove(attachment)}
                        >
                            <X className="size-3" />
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}

type Preview =
    | { kind: 'table'; sheets: { name: string; rows: string[][] }[] }
    | { kind: 'text'; text: string }
    | { kind: 'pdf'; blob: string }
    | { kind: 'none' };

const extensionOf = (name: string) =>
    name.split('.').pop()?.toLowerCase() ?? '';

function parseDelimited(text: string, delimiter: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;

    for (let index = 0; index < text.length; index++) {
        const char = text[index];

        if (quoted) {
            if (char === '"' && text[index + 1] === '"') {
                cell += '"';
                index++;
            } else if (char === '"') {
                quoted = false;
            } else {
                cell += char;
            }
        } else if (char === '"') {
            quoted = true;
        } else if (char === delimiter) {
            row.push(cell);
            cell = '';
        } else if (char === '\n' || char === '\r') {
            if (char === '\r' && text[index + 1] === '\n') {
                index++;
            }

            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
        } else {
            cell += char;
        }
    }

    if (cell !== '' || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }

    return rows;
}

async function load(url: string, name: string): Promise<Preview> {
    const response = await fetch(url);

    if (!response.ok) {
        return { kind: 'none' };
    }

    const blob = await response.blob();
    const extension = extensionOf(name);

    if (extension === 'csv' || extension === 'tsv') {
        const text = await blob.text();

        return {
            kind: 'table',
            sheets: [
                {
                    name,
                    rows: parseDelimited(
                        text,
                        extension === 'tsv' ? '\t' : ',',
                    ),
                },
            ],
        };
    }

    if (extension === 'xlsx') {
        const { default: readWorkbook } =
            await import('read-excel-file/browser');
        const sheets = (await readWorkbook(blob)).map(({ sheet, data }) => ({
            name: sheet,
            rows: data.map((row) =>
                row.map((value) =>
                    value === null || value === undefined ? '' : String(value),
                ),
            ),
        }));

        return { kind: 'table', sheets };
    }

    if (extension === 'docx') {
        const mammoth = await import('mammoth/mammoth.browser');
        const result = await mammoth.extractRawText({
            arrayBuffer: await blob.arrayBuffer(),
        });

        return { kind: 'text', text: result.value };
    }

    if (extension === 'pdf') {
        return {
            kind: 'pdf',
            blob: URL.createObjectURL(
                new Blob([blob], { type: 'application/pdf' }),
            ),
        };
    }

    if (blob.size <= 2 * 1024 * 1024) {
        const text = await blob.text();

        if (!text.includes('\u0000')) {
            return { kind: 'text', text };
        }
    }

    return { kind: 'none' };
}

function FilePreview({
    url,
    name,
    label,
}: {
    url: string;
    name: string;
    label: string;
}) {
    const [preview, setPreview] = useState<Preview | null>(null);
    const [sheet, setSheet] = useState(0);

    useEffect(() => {
        let current = true;
        let blob: string | null = null;

        load(url, name)
            .then((result) => {
                if (result.kind === 'pdf') {
                    blob = result.blob;
                }

                if (current) {
                    setPreview(result);
                }
            })
            .catch(() => current && setPreview({ kind: 'none' }));

        return () => {
            current = false;

            if (blob) {
                URL.revokeObjectURL(blob);
            }
        };
    }, [url, name]);

    if (!preview) {
        return (
            <div className="flex h-40 items-center justify-center">
                <Spinner aria-label={`Loading ${label}`} />
            </div>
        );
    }

    if (preview.kind === 'table') {
        const rows = preview.sheets[sheet]?.rows.slice(0, 500) ?? [];

        return (
            <div className="flex min-h-0 min-w-0 flex-col gap-2">
                {preview.sheets.length > 1 && (
                    <div className="flex gap-1 overflow-x-auto">
                        {preview.sheets.map((one, index) => (
                            <button
                                key={one.name}
                                type="button"
                                className={`rounded-md border px-2 py-1 text-xs ${index === sheet ? 'bg-accent' : ''}`}
                                onClick={() => setSheet(index)}
                            >
                                {one.name}
                            </button>
                        ))}
                    </div>
                )}
                <div className="max-h-[75dvh] min-w-0 max-w-full overflow-auto rounded-md border">
                    <table className="text-sm">
                        <tbody>
                            {rows.map((row, index) => (
                                <tr
                                    key={index}
                                    className={
                                        index === 0
                                            ? 'bg-muted font-medium'
                                            : ''
                                    }
                                >
                                    {row.map((cell, column) => (
                                        <td
                                            key={column}
                                            className="border px-2 py-1 whitespace-nowrap"
                                        >
                                            {cell}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

    if (preview.kind === 'text') {
        return (
            <pre className="max-h-[75dvh] overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap">
                {preview.text}
            </pre>
        );
    }

    if (preview.kind === 'pdf') {
        return (
            <iframe
                src={preview.blob}
                title={label}
                className="h-[75dvh] w-full border-0"
            />
        );
    }

    return (
        <p className="p-4 text-sm text-muted-foreground">
            This file can not be shown here.
        </p>
    );
}

function SentFile({
    url,
    name,
    file,
}: {
    url: string;
    name: string;
    file: string;
}) {
    const [image, setImage] = useState(/\.(png|jpe?g|gif|webp)$/i.test(name));
    const [open, setOpen] = useState(false);
    const label = name.replace(/^[0-9a-f]{8}-/, '');

    return image ? (
        <>
            <button type="button" title={label} onClick={() => setOpen(true)}>
                <img
                    src={url}
                    alt={label}
                    className="max-h-48 max-w-full rounded-lg border object-contain"
                    onError={() => setImage(false)}
                />
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    className="max-h-[90dvh] w-fit max-w-[95vw] gap-2 p-3 pt-10 sm:max-w-[95vw]"
                    aria-describedby={undefined}
                >
                    <DialogTitle className="sr-only">{label}</DialogTitle>
                    <img
                        src={url}
                        alt={label}
                        className="max-h-[80dvh] max-w-full object-contain"
                    />
                </DialogContent>
            </Dialog>
        </>
    ) : (
        <>
            <button
                type="button"
                className={`${chip} hover:bg-accent`}
                title={label}
                onClick={() => setOpen(true)}
            >
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{label}</span>
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    className="max-h-[90dvh] w-fit max-w-[95vw] min-w-[min(32rem,95vw)] grid-cols-[minmax(0,1fr)] gap-2 p-3 pt-10 sm:max-w-[95vw]"
                    aria-describedby={undefined}
                >
                    <DialogTitle className="truncate text-sm">
                        {label}
                    </DialogTitle>
                    {open && (
                        <FilePreview url={file} name={name} label={label} />
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

/** The files that were sent with a message. */
export function SentFiles({
    project,
    chat,
    files,
}: {
    project: [number, string];
    chat: string;
    files: string[];
}) {
    return (
        <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
            {files.map((name) => (
                <SentFile
                    key={name}
                    name={name}
                    url={show(project, { query: { chat, name } }).url}
                    file={raw(project, { query: { chat, name } }).url}
                />
            ))}
        </div>
    );
}
