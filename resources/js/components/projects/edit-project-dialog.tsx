import { Pencil } from 'lucide-react';
import Field from '@/components/field';
import FormDialog from '@/components/form-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { update } from '@/routes/projects';

export default function EditProjectDialog({
    environmentId,
    name,
}: {
    environmentId: number;
    name: string;
}) {
    return (
        <FormDialog
            trigger={
                <Button variant="ghost" size="icon" aria-label={`Edit ${name}`}>
                    <Pencil />
                </Button>
            }
            title={`Edit ${name}`}
            description="Renaming renames the folder and closes the project's terminal."
            submitLabel="Save"
            form={update.form([environmentId, name])}
        >
            {(errors) => (
                <Field id="name" label="Name" error={errors.name}>
                    <Input
                        id="name"
                        name="name"
                        defaultValue={name}
                        maxLength={100}
                        required
                    />
                </Field>
            )}
        </FormDialog>
    );
}
