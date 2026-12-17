import { Form } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Environment } from '@/components/environments/types';
import Field from '@/components/field';
import FolderPicker from '@/components/folder-picker';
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
import { store, update } from '@/routes/environments';

const images = [
    'ubuntu:24.04',
    'debian:12',
    'node:22',
    'python:3.13',
    'php:8.4-cli',
    'golang:1.24',
];

type Props = {
    environment?: Environment;
    children: ReactNode;
};

/** Creates a Docker environment, or edits the given environment. */
export default function EnvironmentDialog({ environment, children }: Props) {
    const [open, setOpen] = useState(false);
    const form = environment ? update.form(environment.id) : store.form();

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {environment
                            ? `Edit ${environment.name}`
                            : 'New Docker environment'}
                    </DialogTitle>
                    <DialogDescription>
                        {environment?.type === 'docker'
                            ? 'Changing the folder replaces the container. Anything installed inside it is lost, and project files stay where they are.'
                            : environment
                              ? 'Project files stay where they are when you change the folder.'
                              : 'A container with its own tools and its own projects folder.'}
                    </DialogDescription>
                </DialogHeader>
                <Form
                    {...form}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setOpen(false)}
                    className="space-y-4"
                >
                    {({ processing, errors }) => (
                        <>
                            <Field id="name" label="Name" error={errors.name}>
                                <Input
                                    id="name"
                                    name="name"
                                    defaultValue={environment?.name}
                                    maxLength={50}
                                    required
                                />
                            </Field>
                            {!environment && (
                                <Field
                                    id="image"
                                    label="Docker image"
                                    error={errors.image}
                                >
                                    <Input
                                        id="image"
                                        name="image"
                                        list="images"
                                        defaultValue={images[0]}
                                        required
                                    />
                                    <datalist id="images">
                                        {images.map((image) => (
                                            <option key={image} value={image} />
                                        ))}
                                    </datalist>
                                </Field>
                            )}
                            <Field
                                id="folder"
                                label="Projects folder on the server"
                                error={errors.folder}
                            >
                                <FolderPicker
                                    id="folder"
                                    name="folder"
                                    defaultValue={environment?.folder}
                                    placeholder="Leave empty for ~/ownshell/name"
                                    required={Boolean(environment)}
                                />
                            </Field>
                            <DialogFooter>
                                <Button disabled={processing}>
                                    {environment ? 'Save' : 'Create'}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}
