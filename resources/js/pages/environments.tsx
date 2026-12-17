import { router, usePage, usePoll } from '@inertiajs/react';
import { Play, Plus, Square } from 'lucide-react';
import { useState } from 'react';
import EnvironmentDialog from '@/components/environments/environment-dialog';
import EnvironmentCard from '@/components/environments/environment-card';
import type { Environment } from '@/components/environments/types';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import GridPage from '@/layouts/page/grid-page';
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
        <GridPage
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
            items={environments}
            itemKey={({ id }) => id}
            empty="No environments yet."
            renderItem={(environment) => (
                <EnvironmentCard
                    environment={environment}
                    selected={ids.includes(environment.id)}
                    onSelect={(checked) =>
                        setSelected(
                            checked
                                ? [...ids, environment.id]
                                : ids.filter((id) => id !== environment.id),
                        )
                    }
                />
            )}
            toolbar={
                docker.length > 0 && (
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card px-4 py-3 shadow-xs">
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
                        <InputError
                            message={errors.action}
                            className="w-full"
                        />
                    </div>
                )
            }
        />
    );
}

Environments.layout = {
    breadcrumbs: [{ title: 'Environments', href: index() }],
};
