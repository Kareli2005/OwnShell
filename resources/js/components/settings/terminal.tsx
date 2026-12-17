import { Form } from '@inertiajs/react';
import { useState } from 'react';
import Field from '@/components/field';
import InputError from '@/components/input-error';
import SegmentedControl from '@/components/segmented-control';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { terminal as update } from '@/routes/settings';

export type TerminalProps = {
    mode: string;
    serverRoot: string;
    serverReachable: boolean;
};

export default function TerminalSettings({
    mode: saved,
    serverRoot,
    serverReachable,
}: TerminalProps) {
    const [mode, setMode] = useState(saved);

    return (
        <Form
            {...update.form()}
            options={{ preserveScroll: true }}
            className="max-w-md space-y-4"
        >
            {({ processing, errors }) => (
                <>
                    <input type="hidden" name="mode" value={mode} />

                    <SegmentedControl
                        value={mode}
                        onChange={setMode}
                        options={[
                            { value: 'container', label: 'Container' },
                            { value: 'server', label: 'Server' },
                        ]}
                    />
                    <InputError message={errors.mode} />

                    {mode === 'server' ? (
                        <>
                            <p className="flex items-center gap-2 text-sm">
                                <span
                                    className={cn(
                                        'size-2 rounded-full',
                                        serverReachable
                                            ? 'bg-emerald-500'
                                            : 'bg-amber-500',
                                    )}
                                />
                                {serverReachable
                                    ? 'Server terminal is running'
                                    : 'Server terminal is not running. Run: sudo sh scripts/install-server-terminal.sh'}
                            </p>
                            <Field
                                id="server_root"
                                label="Projects folder on the server"
                                error={errors.server_root}
                            >
                                <Input
                                    id="server_root"
                                    name="server_root"
                                    defaultValue={serverRoot}
                                    required
                                />
                            </Field>
                            <p className="text-sm text-muted-foreground">
                                Shells run as your own user on the server, with
                                full access to it.
                            </p>
                        </>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            Shells run inside OwnShell&apos;s container and only
                            see the projects.
                        </p>
                    )}

                    <Button disabled={processing}>Save</Button>
                </>
            )}
        </Form>
    );
}
