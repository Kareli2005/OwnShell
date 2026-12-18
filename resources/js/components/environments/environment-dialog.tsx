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

type Props = {
    environment?: Environment;
    children: ReactNode;
};

/** Creates an environment or edits the given one. */
export default function EnvironmentDialog({ environment, children }: Props) {
    return (
        <FormDialog
            trigger={children}
            title={environment ? `Edit ${environment.name}` : 'New environment'}
            description={
                environment
                    ? 'Project files stay where they are when you change the folder.'
                    : 'A folder on the server. The folder is created with your own permissions.'
            }
            submitLabel={environment ? 'Save' : 'Create'}
            form={environment ? update.form(environment.id) : store.form()}
        >
            {(errors) => (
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
                    <Field
                        id="folder"
                        label="Projects folder on the server"
                        error={errors.folder}
                    >
                        <FolderPicker
                            id="folder"
                            name="folder"
                            defaultValue={environment?.folder}
                            placeholder="/projects"
                            required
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
