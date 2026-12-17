import { Form } from '@inertiajs/react';
import type { FormDataErrors } from '@inertiajs/core';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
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

type Props = {
    trigger: ReactNode;
    title: string;
    description: string;
    submitLabel: string;
    form: Pick<ComponentProps<typeof Form>, 'action' | 'method'>;
    children: (errors: FormDataErrors<Record<string, string>>) => ReactNode;
};

/** A dialog of fixed size holding one form; it closes once the form is saved. */
export default function FormDialog({
    trigger,
    title,
    description,
    submitLabel,
    form,
    children,
}: Props) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent className="flex h-[min(36rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
                <DialogHeader className="shrink-0 border-b p-6 pr-12">
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <Form
                    {...form}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setOpen(false)}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto p-6">
                                {children(errors)}
                            </div>
                            <DialogFooter className="shrink-0 border-t px-6 py-4">
                                <Button disabled={processing}>
                                    {submitLabel}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}
