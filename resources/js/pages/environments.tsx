import { Folder, Pencil, Plus } from 'lucide-react';
import DeleteEnvironment from '@/components/environments/delete-environment';
import EnvironmentDialog from '@/components/environments/environment-dialog';
import type { Environment } from '@/components/environments/types';
import { Button } from '@/components/ui/button';
import TablePage from '@/layouts/page/table-page';
import type { Column } from '@/layouts/page/table-page';
import { index } from '@/routes/environments';

const columns: Column<Environment>[] = [
    {
        key: 'name',
        header: 'Name',
        cell: ({ name }) => (
            <div className="flex items-center gap-2 font-medium whitespace-nowrap">
                <Folder className="size-4 shrink-0 text-muted-foreground" />
                {name}
            </div>
        ),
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

export default function Environments({
    environments,
}: {
    environments: Environment[];
}) {
    return (
        <TablePage
            title="Environments"
            description="Folders on the server where projects live. Everyone works in them with the permissions of their own account"
            actions={
                <EnvironmentDialog>
                    <Button size="sm">
                        <Plus />
                        New environment
                    </Button>
                </EnvironmentDialog>
            }
            columns={columns}
            items={environments}
            itemKey={({ id }) => id}
            empty="No environments yet."
        />
    );
}

Environments.layout = {
    breadcrumbs: [{ title: 'Environments', href: index() }],
};
