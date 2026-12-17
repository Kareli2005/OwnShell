import NewProjectForm from '@/components/projects/new-project-form';
import ProjectCard from '@/components/projects/project-card';
import type { ProjectGroup } from '@/components/projects/types';
import BasePage from '@/layouts/page/base-page';
import { index } from '@/routes/projects';

export default function Projects({
    environments,
}: {
    environments: ProjectGroup[];
}) {
    const failed = environments.filter(({ error }) => error);
    const empty = environments.every(({ projects }) => projects.length === 0);

    return (
        <BasePage title="Projects" description="Open a project or start one">
            <div className="flex flex-col gap-6">
                <NewProjectForm environments={environments} />

                {failed.map(({ id, name, error }) => (
                    <p key={id} className="text-sm text-destructive">
                        {name}: {error}
                    </p>
                ))}

                {empty && failed.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        No projects yet.
                    </p>
                )}

                <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {environments.flatMap((environment) =>
                        environment.projects.map((project) => (
                            <ProjectCard
                                key={`${environment.id}/${project.name}`}
                                environment={environment}
                                project={project}
                            />
                        )),
                    )}
                </ul>
            </div>
        </BasePage>
    );
}

Projects.layout = {
    breadcrumbs: [{ title: 'Projects', href: index() }],
};
