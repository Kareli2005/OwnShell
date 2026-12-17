import { router, usePage } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { toast } from 'sonner';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type Props = {
    name: string;
    description: ReactNode;
    className?: string;
} & (
    | { url: string; onDelete?: never }
    | { url?: never; onDelete: (confirmation: string) => Promise<void> }
);

/** A delete button that asks to type the name first, unless that is turned off. */
export default function ConfirmDelete({
    name,
    url,
    description,
    className,
    onDelete,
}: Props) {
    const { errors, confirmDelete } = usePage<{ confirmDelete: boolean }>()
        .props;
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [typed, setTyped] = useState('');
    const phrase = `delete-${name}`;

    const [problem, setProblem] = useState<string>();

    const destroyWith = async (action: NonNullable<Props['onDelete']>) => {
        setBusy(true);
        setProblem(undefined);

        try {
            await action(typed);
            setOpen(false);
        } catch (error) {
            const { message } = error as Error;
            setProblem(message);

            if (!confirmDelete) {
                toast.error(message);
            }
        } finally {
            setBusy(false);
        }
    };

    const destroy = () => {
        if (onDelete) {
            void destroyWith(onDelete);

            return;
        }

        router.delete(url, {
            data: { confirmation: typed },
            preserveScroll: true,
            onStart: () => setBusy(true),
            onSuccess: () => setOpen(false),
            onError: (failed) => {
                if (!confirmDelete) {
                    toast.error(failed.delete ?? failed.confirmation);
                }
            },
            onFinish: () => setBusy(false),
        });
    };

    const trigger = (
        <Button
            variant="ghost"
            size="icon"
            className={className}
            aria-label={`Delete ${name}`}
            disabled={busy}
            onClick={confirmDelete ? undefined : destroy}
        >
            <Trash2 />
        </Button>
    );

    if (!confirmDelete) {
        return trigger;
    }

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (typed === phrase) {
            destroy();
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setTyped('');
            }}
        >
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete {name}?</DialogTitle>
                    <DialogDescription className="break-words">
                        {description}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <Field
                        id="confirmation"
                        label={`Type ${phrase} to confirm`}
                        error={problem ?? errors.delete ?? errors.confirmation}
                    >
                        <Input
                            id="confirmation"
                            value={typed}
                            onChange={(event) => setTyped(event.target.value)}
                            autoComplete="off"
                            spellCheck={false}
                        />
                    </Field>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline">
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            variant="destructive"
                            disabled={busy || typed !== phrase}
                        >
                            Delete permanently
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
