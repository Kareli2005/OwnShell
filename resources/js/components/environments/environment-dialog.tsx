import type { ReactNode } from 'react';
import type { Environment } from '@/components/environments/types';
import Field from '@/components/field';
import FolderPicker from '@/components/folder-picker';
import FormDialog from '@/components/form-dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
    server?: boolean;
    children: ReactNode;
};

/** Creates a Docker environment or this server's one, or edits the given environment. */
export default function EnvironmentDialog({
    environment,
    server = false,
    children,
}: Props) {
    return (
        <FormDialog
            trigger={children}
            title={
                environment
                    ? `Edit ${environment.name}`
                    : server
                      ? 'Add this server'
                      : 'New Docker environment'
            }
            description={
                environment?.type === 'docker'
                    ? 'Changing the folder replaces the container. Anything installed inside it is lost, and project files stay where they are.'
                    : environment
                      ? 'Project files stay where they are when you change the folder.'
                      : server
                        ? 'Terminals run directly on the server.'
                        : 'A container with its own tools and its own projects folder.'
            }
            submitLabel={environment ? 'Save' : 'Create'}
            form={environment ? update.form(environment.id) : store.form()}
        >
            {(errors) => (
                <>
                    {server && (
                        <input type="hidden" name="type" value="server" />
                    )}
                    <Field id="name" label="Name" error={errors.name}>
                        <Input
                            id="name"
                            name="name"
                            defaultValue={
                                environment?.name ??
                                (server ? 'This server' : '')
                            }
                            maxLength={50}
                            required
                        />
                    </Field>
                    {!environment && !server && (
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
                            placeholder={
                                server
                                    ? '/projects'
                                    : 'Leave empty for ~/ownshell/name'
                            }
                            required={Boolean(environment) || server}
                        />
                    </Field>
                    <Field id="agent" label="Agent" error={errors.agent}>
                        <Select
                            name="agent"
                            defaultValue={environment?.agent ?? 'none'}
                        >
                            <SelectTrigger id="agent" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                <SelectItem value="claude">
                                    Claude Code
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </Field>
                </>
            )}
        </FormDialog>
    );
}
