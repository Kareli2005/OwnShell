import { router, usePage } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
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

type Props = {
    name: string;
    url: string;
    description: ReactNode;
};

/** A delete button that asks for confirmation first. */
export default function ConfirmDelete({ name, url, description }: Props) {
    const { errors } = usePage().props;
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);

    const submit = () =>
        router.delete(url, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onSuccess: () => setOpen(false),
            onFinish: () => setBusy(false),
        });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${name}`}
                >
                    <Trash2 />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete {name}?</DialogTitle>
                    <DialogDescription className="break-words">
                        {description}
                    </DialogDescription>
                </DialogHeader>
                <InputError message={errors.delete} />
                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button
                        variant="destructive"
                        disabled={busy}
                        onClick={submit}
                    >
                        Delete
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
