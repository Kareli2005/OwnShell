import { Form } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { store } from '@/routes/projects';

export default function NewProjectForm() {
    return (
        <Form {...store.form()} resetOnSuccess className="max-w-md">
            {({ processing, errors }) => (
                <>
                    <div className="flex gap-2">
                        <Input
                            name="name"
                            aria-label="New project name"
                            placeholder="New project name"
                            required
                        />
                        <Button disabled={processing}>Create</Button>
                    </div>
                    <InputError message={errors.name} />
                </>
            )}
        </Form>
    );
}
