import { Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type Queued = { id: string; text: string; files: string[] };

type Props = {
    items: Queued[];
    onEdit: (item: Queued) => void;
    onRemove: (item: Queued) => void;
};

/** Messages waiting for the agent to finish its current answer. */
export default function MessageQueue({ items, onEdit, onRemove }: Props) {
    if (items.length === 0) {
        return null;
    }

    return (
        <ul
            aria-label="Queued messages"
            className="space-y-1 rounded-xl border bg-card p-1.5 text-sm"
        >
            {items.map((item) => (
                <li
                    key={item.id}
                    className="flex items-center gap-1 rounded-lg px-2 py-1"
                >
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                        {item.text.trim() ||
                            `${item.files.length} attached file(s)`}
                    </span>
                    {item.files.length === 0 && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 pointer-coarse:size-10"
                            aria-label="Edit queued message"
                            onClick={() => onEdit(item)}
                        >
                            <Pencil />
                        </Button>
                    )}
                    <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 pointer-coarse:size-10"
                        aria-label="Remove queued message"
                        onClick={() => onRemove(item)}
                    >
                        <X />
                    </Button>
                </li>
            ))}
        </ul>
    );
}
