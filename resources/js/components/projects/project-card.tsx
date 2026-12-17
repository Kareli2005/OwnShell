import { Link } from '@inertiajs/react';
import { Folder, FolderGit2 } from 'lucide-react';
import { show } from '@/routes/projects';

export type Project = {
    name: string;
    isRepository: boolean;
    modifiedAt: number;
};

export default function ProjectCard({ project }: { project: Project }) {
    const Icon = project.isRepository ? FolderGit2 : Folder;

    return (
        <li>
            <Link
                href={show(project.name)}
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
