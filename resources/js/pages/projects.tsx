import { Link } from '@inertiajs/react';
import NewProjectForm from '@/components/projects/new-project-form';
import ProjectCard from '@/components/projects/project-card';
import type { Project } from '@/components/projects/project-card';
import { Button } from '@/components/ui/button';
import BasePage from '@/layouts/page/base-page';
import { settings } from '@/routes';
import { index } from '@/routes/projects';

type Props = {
    projects: Project[];
    folder: string;
    error: string | null;
};

export default function Projects({ projects, folder, error }: Props) {
    return (
        <BasePage
            title="Projects"
            description={folder}
            actions={
                <Button variant="outline" size="sm" asChild>
                    <Link href={`${settings().url}#projects`}>
                        Change folder
                    </Link>
                </Button>
            }
        >
            <div className="flex flex-col gap-4">
                <NewProjectForm />

                {error && <p className="text-sm text-destructive">{error}</p>}

                {!error && projects.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        No projects in this folder yet.
                    </p>
                )}

                <ul className="grid gap-4 md:grid-cols-3">
                    {projects.map((project) => (
                        <ProjectCard key={project.name} project={project} />
                    ))}
                </ul>
            </div>
        </BasePage>
    );
}

Projects.layout = {
    breadcrumbs: [{ title: 'Projects', href: index() }],
};
