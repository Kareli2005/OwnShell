import { Form, Head, Link } from '@inertiajs/react';
import { Folder, FolderGit2 } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { index, store } from '@/routes/projects';
import { settings } from '@/routes';

type Project = {
    name: string;
    isRepository: boolean;
    modifiedAt: number;
};

type Props = {
    projects: Project[];
    folder: string;
    error: string | null;
};

export default function Projects({ projects, folder, error }: Props) {
    return (
        <>
            <Head title="Projects" />
            <div className="flex h-full flex-1 flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center gap-3">
                    <p className="font-mono text-sm break-all">{folder}</p>
                    <Button variant="outline" size="sm" asChild>
                        <Link href={`${settings().url}#projects`}>
                            Change folder
                        </Link>
                    </Button>
                </div>

                <Form {...store.form()} resetOnSuccess className="max-w-md">
                    {({ processing, errors }) => (
                        <>
                            <div className="flex gap-2">
                                <Input
                                    name="name"
                                    placeholder="New project name"
                                    required
                                />
                                <Button disabled={processing}>Create</Button>
                            </div>
                            <InputError message={errors.name} />
                        </>
                    )}
                </Form>

                {error && <p className="text-sm text-destructive">{error}</p>}

                {!error && projects.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        No projects in this folder yet.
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
