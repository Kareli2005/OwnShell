import { Link } from '@inertiajs/react';
import { Folder, FolderGit2 } from 'lucide-react';
import ConfirmDelete from '@/components/confirm-delete';
import EditProjectDialog from '@/components/projects/edit-project-dialog';
import NewProjectDialog from '@/components/projects/new-project-dialog';
import type { Project, ProjectGroup } from '@/components/projects/types';
import TablePage from '@/layouts/page/table-page';
import type { Column } from '@/layouts/page/table-page';
import { destroy, index, show } from '@/routes/projects';

type Row = { environment: ProjectGroup; project: Project };

const route = ({ environment, project }: Row): [number, string] => [
    environment.id,
    project.name,
];

const columns: Column<Row>[] = [
    {
        key: 'name',
        header: 'Name',
        cell: (row) => {
            const Icon = row.project.isRepository ? FolderGit2 : Folder;

            return (
                <Link
                    href={show(route(row))}
                    className="flex items-center gap-2 font-medium hover:underline"
                >
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    {row.project.name}
                </Link>
            );
        },
    },
    {
        key: 'environment',
        header: 'Environment',
        cell: ({ environment }) => environment.name,
    },
    {
        key: 'changed',
        header: 'Changed',
        cell: ({ project }) =>
            new Date(project.modifiedAt * 1000).toLocaleDateString(),
        className: 'text-muted-foreground',
    },
    {
        key: 'actions',
        header: <span className="sr-only">Actions</span>,
        cell: (row) => (
            <div className="flex justify-end">
                <EditProjectDialog
                    environmentId={row.environment.id}
                    name={row.project.name}
                />
                <ConfirmDelete
                    name={row.project.name}
                    url={destroy(route(row)).url}
                    description={`It disappears from OwnShell and its terminal closes. The files are kept in a hidden folder named .deleted-… in ${row.environment.folder}.`}
                />
            </div>
        ),
        className: 'w-px',
    },
];

export default function Projects({
    environments,
}: {
    environments: ProjectGroup[];
}) {
    const rows = environments.flatMap((environment) =>
        environment.projects.map((project) => ({ environment, project })),
    );

    return (
        <TablePage
            title="Projects"
            description="Open a project or start one"
            actions={<NewProjectDialog environments={environments} />}
            columns={columns}
            items={rows}
            itemKey={({ environment, project }) =>
                `${environment.id}/${project.name}`
            }
            empty="No projects yet."
            toolbar={environments
                .filter(({ error }) => error)
                .map(({ id, name, error }) => (
                    <p key={id} className="text-sm text-destructive">
                        {name}: {error}
                    </p>
                ))}
        />
    );
}

Projects.layout = {
    breadcrumbs: [{ title: 'Projects', href: index() }],
};
