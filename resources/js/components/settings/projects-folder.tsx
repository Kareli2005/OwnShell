import { Form } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import SegmentedControl from '@/components/segmented-control';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { folder as update } from '@/routes/settings';

export type FolderProps = {
    selected: string | null;
    default: string;
};

export default function ProjectsFolder({
    selected,
    default: defaultPath,
}: FolderProps) {
    const custom = selected !== null && selected !== defaultPath;
    const [mode, setMode] = useState(custom ? 'custom' : 'default');

    return (
        <Form
            {...update.form()}
            options={{ preserveScroll: true }}
            className="space-y-4"
        >
            {({ processing, errors }) => (
                <>
                    <input type="hidden" name="mode" value={mode} />

                    <SegmentedControl
                        value={mode}
                        onChange={setMode}
                        options={[
                            { value: 'default', label: 'Default' },
                            { value: 'custom', label: 'Custom' },
                        ]}
                    />

                    {mode === 'custom' ? (
                        <Input
                            name="path"
                            aria-label="Folder path"
                            defaultValue={custom ? selected : ''}
                            placeholder="/path/to/projects"
                            required
                        />
                    ) : (
                        <p className="rounded-md border bg-muted/50 px-3 py-2 font-mono text-sm">
                            {defaultPath}
                        </p>
                    )}
                    <InputError message={errors.path} />

                    <Button disabled={processing}>Save</Button>
                </>
            )}
        </Form>
    );
}
