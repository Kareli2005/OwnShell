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
    return (
        <BasePage title="Projects" description="Grouped by environment">
            <div className="flex flex-col gap-8">
                <NewProjectForm environments={environments} />

                {environments.map(({ id, name, folder, projects, error }) => (
                    <section key={id} className="space-y-3">
                        <div>
                            <h3 className="font-medium">{name}</h3>
                            <p className="font-mono text-xs break-all text-muted-foreground">
                                {folder}
                            </p>
                        </div>

                        {error && (
                            <p className="text-sm text-destructive">{error}</p>
                        )}

                        {!error && projects.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                No projects here yet.
                            </p>
                        )}

                        <ul className="grid gap-4 md:grid-cols-3">
                            {projects.map((project) => (
                                <ProjectCard
                                    key={project.name}
                                    environment={id}
                                    project={project}
                                />
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
        </BasePage>
    );
}

Projects.layout = {
    breadcrumbs: [{ title: 'Projects', href: index() }],
};
