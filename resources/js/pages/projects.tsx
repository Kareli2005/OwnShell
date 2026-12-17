import { Head } from '@inertiajs/react';
import { Folder, FolderGit2 } from 'lucide-react';
import { index } from '@/routes/projects';

type Project = {
    name: string;
    isRepository: boolean;
    modifiedAt: number;
};

type Props = {
    projects: Project[];
    error: string | null;
};

export default function Projects({ projects, error }: Props) {
    return (
        <>
            <Head title="Projects" />
            <div className="flex h-full flex-1 flex-col gap-4 p-4">
                {error && <p className="text-sm text-destructive">{error}</p>}

                {!error && projects.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        No folders in the projects root yet.
                    </p>
                )}

                <ul className="grid gap-4 md:grid-cols-3">
                    {projects.map((project) => {
                        const Icon = project.isRepository ? FolderGit2 : Folder;

                        return (
                            <li
                                key={project.name}
                                className="flex items-center gap-3 rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border"
                            >
                                <Icon className="size-5 shrink-0" />
                                <div className="min-w-0">
                                    <p className="truncate font-medium">
                                        {project.name}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {new Date(
                                            project.modifiedAt * 1000,
                                        ).toLocaleDateString()}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </>
    );
}

Projects.layout = {
    breadcrumbs: [
        {
            title: 'Projects',
            href: index(),
        },
    ],
};
