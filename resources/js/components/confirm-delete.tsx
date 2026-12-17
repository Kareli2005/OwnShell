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
    url: string;
    description: ReactNode;
};

/** A delete button that asks to type the name first, unless that is turned off. */
export default function ConfirmDelete({ name, url, description }: Props) {
    const { errors, confirmDelete } = usePage<{ confirmDelete: boolean }>()
        .props;
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [typed, setTyped] = useState('');
    const phrase = `delete-${name}`;

    const destroy = () =>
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

    const trigger = (
        <Button
            variant="ghost"
            size="icon"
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
                        error={errors.delete ?? errors.confirmation}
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
