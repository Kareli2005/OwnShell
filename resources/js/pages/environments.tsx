import { router, usePage, usePoll } from '@inertiajs/react';
import { Container, Pencil, Play, Plus, Server, Square } from 'lucide-react';
import { useState } from 'react';
import DeleteEnvironment from '@/components/environments/delete-environment';
import EnvironmentDialog from '@/components/environments/environment-dialog';
import StatusBadge from '@/components/environments/status-badge';
import type { Environment } from '@/components/environments/types';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import TablePage from '@/layouts/page/table-page';
import type { Column } from '@/layouts/page/table-page';
import { bulk, index } from '@/routes/environments';

const POLL_INTERVAL = 4000;

const isUptime = (detail: string) => detail.startsWith('Up ');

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

    const columns: Column<Environment>[] = [
        {
            key: 'select',
            header: docker.length > 0 && (
                <Checkbox
                    checked={ids.length === docker.length}
                    onCheckedChange={(checked) =>
                        setSelected(checked === true ? docker : [])
                    }
                    aria-label="Select all Docker environments"
                />
            ),
            cell: ({ id, name, type }) =>
                type === 'docker' && (
                    <Checkbox
                        checked={ids.includes(id)}
                        onCheckedChange={(checked) =>
                            setSelected(
                                checked === true
                                    ? [...ids, id]
                                    : ids.filter((other) => other !== id),
                            )
                        }
                        aria-label={`Select ${name}`}
                    />
                ),
            className: 'w-px',
        },
        {
            key: 'name',
            header: 'Name',
            cell: ({ name, type }) => {
                const Icon = type === 'docker' ? Container : Server;

                return (
                    <div className="flex items-center gap-2 font-medium whitespace-nowrap">
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        {name}
                    </div>
                );
            },
        },
        {
            key: 'description',
            header: 'Description',
            cell: ({ image }) => image ?? 'Runs directly on the server',
            className: 'text-muted-foreground',
        },
        {
            key: 'status',
            header: 'Status',
            cell: ({ state, detail }) => (
                <div className="space-y-1">
                    <StatusBadge state={state} />
                    {detail && !isUptime(detail) && (
                        <p className="max-w-xs text-xs break-words text-muted-foreground">
                            {detail}
                        </p>
                    )}
                </div>
            ),
        },
        {
            key: 'uptime',
            header: 'Uptime',
            cell: ({ detail }) => (isUptime(detail) ? detail.slice(3) : '—'),
            className: 'whitespace-nowrap text-muted-foreground',
        },
        {
            key: 'folder',
            header: 'Projects folder',
            cell: ({ folder }) => (
                <span className="font-mono text-xs break-all text-muted-foreground">
                    {folder}
                </span>
            ),
        },
        {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            cell: (environment) => (
                <div className="flex justify-end">
                    <EnvironmentDialog environment={environment}>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${environment.name}`}
                        >
                            <Pencil />
                        </Button>
                    </EnvironmentDialog>
                    <DeleteEnvironment environment={environment} />
                </div>
            ),
            className: 'w-px',
        },
    ];

    return (
        <TablePage
            title="Environments"
            description="Where your projects live and their terminals run"
            actions={
                <div className="flex gap-2">
                    {environments.every(({ type }) => type === 'docker') && (
                        <EnvironmentDialog server>
                            <Button size="sm" variant="outline">
                                <Server />
                                Add this server
                            </Button>
                        </EnvironmentDialog>
                    )}
                    <EnvironmentDialog>
                        <Button size="sm">
                            <Plus />
                            New environment
                        </Button>
                    </EnvironmentDialog>
                </div>
            }
            columns={columns}
            items={environments}
            itemKey={({ id }) => id}
            empty="No environments yet."
            toolbar={
                docker.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="flex flex-1 items-center gap-2 text-sm text-muted-foreground">
                            <Checkbox
                                className="md:hidden"
                                checked={ids.length === docker.length}
                                onCheckedChange={(checked) =>
                                    setSelected(checked === true ? docker : [])
                                }
                                aria-label="Select all Docker environments"
                            />
                            {ids.length} selected
                        </label>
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
