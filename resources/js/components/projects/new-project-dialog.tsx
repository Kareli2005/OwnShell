import { Plus } from 'lucide-react';
import Field from '@/components/field';
import FormDialog from '@/components/form-dialog';
import type { ProjectGroup } from '@/components/projects/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { store } from '@/routes/projects';

export default function NewProjectDialog({
    environments,
}: {
    environments: ProjectGroup[];
}) {
    const only = environments.length === 1 ? String(environments[0].id) : '';

    return (
        <FormDialog
            trigger={
                <Button size="sm">
                    <Plus />
                    New project
                </Button>
            }
            title="New project"
            description="A folder inside one of your environments."
            submitLabel="Create"
            form={store.form()}
        >
            {(errors) => (
                <>
                    <Field id="name" label="Name" error={errors.name}>
                        <Input id="name" name="name" maxLength={100} required />
                    </Field>
                    <Field
                        id="environment"
                        label="Environment"
                        error={errors.environment}
                    >
                        <Select name="environment" defaultValue={only} required>
                            <SelectTrigger id="environment" className="w-full">
                                <SelectValue placeholder="Choose environment" />
                            </SelectTrigger>
                            <SelectContent>
                                {environments.map(({ id, name }) => (
                                    <SelectItem key={id} value={String(id)}>
                                        {name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                </>
            )}
        </FormDialog>
    );
}
