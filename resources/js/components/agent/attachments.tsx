import { FileText, X } from 'lucide-react';
import { useState } from 'react';
import type { Attachment } from '@/components/agent/use-attachments';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { show } from '@/routes/agent/files';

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

function SentFile({ url, name }: { url: string; name: string }) {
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
        <span className={chip} title={label}>
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{label}</span>
        </span>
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
                />
            ))}
        </div>
    );
}
