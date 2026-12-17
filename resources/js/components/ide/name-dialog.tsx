import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type Props = {
    trigger: ReactNode;
    title: string;
    description: string;
    initial?: string;
    onSubmit: (name: string) => Promise<void>;
};

/** Asks for one file or folder name. */
export default function NameDialog({
    trigger,
    title,
    description,
    initial = '',
    onSubmit,
}: Props) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState(initial);
    const [error, setError] = useState<string>();

    const submit = async (event: FormEvent) => {
        event.preventDefault();

        try {
            await onSubmit(name.trim());
            setOpen(false);
        } catch (reason) {
            setError((reason as Error).message);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setName(initial);
                setError(undefined);
            }}
        >
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <Field id="entry" label="Name" error={error}>
                        <Input
                            id="entry"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            autoComplete="off"
                            spellCheck={false}
                            required
                        />
                    </Field>
                    <DialogFooter>
                        <Button>Save</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
