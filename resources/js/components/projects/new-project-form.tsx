import { Form } from '@inertiajs/react';
import InputError from '@/components/input-error';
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

export default function NewProjectForm({
    environments,
}: {
    environments: ProjectGroup[];
}) {
    const only = environments.length === 1 ? String(environments[0].id) : '';

    return (
        <Form {...store.form()} resetOnSuccess={['name']} className="max-w-2xl">
            {({ processing, errors }) => (
                <>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                            name="name"
                            aria-label="New project name"
                            placeholder="New project name"
                            required
                        />
                        <Select name="environment" defaultValue={only} required>
                            <SelectTrigger
                                aria-label="Environment"
                                className="sm:w-64"
                            >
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
                        <Button disabled={processing}>Create</Button>
                    </div>
                    <InputError message={errors.name ?? errors.environment} />
                </>
            )}
        </Form>
    );
}
