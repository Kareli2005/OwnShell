import { Link } from '@inertiajs/react';
import { Folder, FolderGit2 } from 'lucide-react';
import ConfirmDelete from '@/components/confirm-delete';
import type { Project, ProjectGroup } from '@/components/projects/types';
import { destroy, show } from '@/routes/projects';

type Props = {
    environment: ProjectGroup;
    project: Project;
};

export default function ProjectCard({ environment, project }: Props) {
    const Icon = project.isRepository ? FolderGit2 : Folder;
    const route: [number, string] = [environment.id, project.name];

    return (
        <li className="flex items-center rounded-xl border bg-card pr-2 shadow-xs transition-colors hover:bg-muted">
            <Link
                href={show(route)}
                className="flex min-w-0 flex-1 items-center gap-3 p-4"
            >
                <Icon className="size-5 shrink-0" />
                <div className="min-w-0">
                    <p className="truncate font-medium">{project.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                        {environment.name} ·{' '}
                        {new Date(
                            project.modifiedAt * 1000,
                        ).toLocaleDateString()}
                    </p>
                </div>
            </Link>
            <ConfirmDelete
                name={project.name}
                url={destroy(route).url}
                description={`It disappears from OwnShell and its terminal closes. The files are kept in a hidden folder named .deleted-… in ${environment.folder}.`}
            />
        </li>
    );
}
