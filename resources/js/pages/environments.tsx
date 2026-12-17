import { router, usePage, usePoll } from '@inertiajs/react';
import { Play, Plus, Square } from 'lucide-react';
import { useState } from 'react';
import EnvironmentDialog from '@/components/environments/environment-dialog';
import EnvironmentRow from '@/components/environments/environment-row';
import type { Environment } from '@/components/environments/types';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import BasePage from '@/layouts/page/base-page';
import { bulk, index } from '@/routes/environments';

const POLL_INTERVAL = 4000;

export default function Environments({
    environments,
}: {
    environments: Environment[];
}) {
    const { errors } = usePage().props;
    const [selected, setSelected] = useState<number[]>([]);
    const [busy, setBusy] = useState(false);

    usePoll(POLL_INTERVAL, { only: ['environments'] });

    const docker = environments
        .filter(({ type }) => type === 'docker')
        .map(({ id }) => id);
    const ids = docker.filter((id) => selected.includes(id));

    const run = (action: 'start' | 'stop') =>
        router.post(
            bulk().url,
            { action, ids },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
            },
        );

    return (
        <BasePage
            title="Environments"
            description="Where your projects live and their terminals run"
            actions={
                <EnvironmentDialog>
                    <Button size="sm">
                        <Plus />
                        New environment
                    </Button>
                </EnvironmentDialog>
            }
        >
            <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                {docker.length > 0 && (
                    <div className="flex flex-wrap items-center gap-4 border-b p-4">
                        <Checkbox
                            checked={ids.length === docker.length}
                            onCheckedChange={(checked) =>
                                setSelected(checked === true ? docker : [])
                            }
                            aria-label="Select all Docker environments"
                        />
                        <p className="flex-1 text-sm text-muted-foreground">
                            {ids.length} selected
                        </p>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || ids.length === 0}
                            onClick={() => run('start')}
                        >
                            <Play />
                            Start
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || ids.length === 0}
                            onClick={() => run('stop')}
                        >
                            <Square />
                            Stop
                        </Button>
                    </div>
                )}
                <InputError
                    message={errors.action}
                    className="border-b px-4 py-2"
                />
                <ul className="divide-y">
                    {environments.map((environment) => (
                        <EnvironmentRow
                            key={environment.id}
                            environment={environment}
                            selected={ids.includes(environment.id)}
                            onSelect={(checked) =>
                                setSelected(
                                    checked
                                        ? [...ids, environment.id]
                                        : ids.filter(
                                              (id) => id !== environment.id,
                                          ),
                                )
                            }
                        />
                    ))}
                </ul>
            </div>
        </BasePage>
    );
}

Environments.layout = {
    breadcrumbs: [{ title: 'Environments', href: index() }],
};
