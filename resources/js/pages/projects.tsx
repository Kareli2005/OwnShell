import NewProjectForm from '@/components/projects/new-project-form';
import ProjectCard from '@/components/projects/project-card';
import type { ProjectGroup } from '@/components/projects/types';
import GridPage from '@/layouts/page/grid-page';
import { index } from '@/routes/projects';

export default function Projects({
    environments,
}: {
    environments: ProjectGroup[];
}) {
    const items = environments.flatMap((environment) =>
        environment.projects.map((project) => ({ environment, project })),
    );

    return (
        <GridPage
            title="Projects"
            description="Open a project or start one"
            items={items}
            itemKey={({ environment, project }) =>
                `${environment.id}/${project.name}`
            }
            renderItem={(item) => <ProjectCard {...item} />}
            empty="No projects yet."
            toolbar={
                <>
                    <NewProjectForm environments={environments} />
                    {environments
                        .filter(({ error }) => error)
                        .map(({ id, name, error }) => (
                            <p key={id} className="text-sm text-destructive">
                                {name}: {error}
                            </p>
                        ))}
                </>
            }
        />
    );
}

Projects.layout = {
    breadcrumbs: [{ title: 'Projects', href: index() }],
};
