import { Folder, FolderGit2 } from 'lucide-react';
import ConfirmDelete from '@/components/confirm-delete';
import GridCard from '@/components/grid-card';
import type { Project, ProjectGroup } from '@/components/projects/types';
import { destroy, show } from '@/routes/projects';

type Props = {
    environment: ProjectGroup;
    project: Project;
};

export default function ProjectCard({ environment, project }: Props) {
    const route: [number, string] = [environment.id, project.name];

    return (
        <GridCard
            icon={project.isRepository ? FolderGit2 : Folder}
            title={project.name}
            href={show(route)}
            actions={
                <ConfirmDelete
                    name={project.name}
                    url={destroy(route).url}
                    description={`It disappears from OwnShell and its terminal closes. The files are kept in a hidden folder named .deleted-… in ${environment.folder}.`}
                />
            }
        >
            <p className="truncate text-sm text-muted-foreground">
                {environment.name}
            </p>
            <p className="text-xs text-muted-foreground">
                Changed{' '}
                {new Date(project.modifiedAt * 1000).toLocaleDateString()}
            </p>
        </GridCard>
    );
}
