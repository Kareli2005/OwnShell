import { Form } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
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

                    <div className="inline-flex gap-1 rounded-lg bg-muted p-1">
                        {['default', 'custom'].map((option) => (
                            <button
                                key={option}
                                type="button"
                                aria-pressed={mode === option}
                                onClick={() => setMode(option)}
                                className={cn(
                                    'cursor-pointer rounded-md px-4 py-1.5 text-sm capitalize transition-colors',
                                    mode === option
                                        ? 'bg-background font-medium shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {option}
                            </button>
                        ))}
                    </div>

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
