import { Link } from '@inertiajs/react';
import { Folder, FolderGit2 } from 'lucide-react';
import type { Project } from '@/components/projects/types';
import { show } from '@/routes/projects';

type Props = {
    environment: number;
    project: Project;
};

export default function ProjectCard({ environment, project }: Props) {
    const Icon = project.isRepository ? FolderGit2 : Folder;

    return (
        <li>
            <Link
                href={show([environment, project.name])}
                className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors hover:bg-muted"
            >
                <Icon className="size-5 shrink-0" />
                <div className="min-w-0">
                    <p className="truncate font-medium">{project.name}</p>
                    <p className="text-sm text-muted-foreground">
                        {new Date(
                            project.modifiedAt * 1000,
                        ).toLocaleDateString()}
                    </p>
                </div>
            </Link>
        </li>
    );
}
