import { Form, Head, Link } from '@inertiajs/react';
import { CornerLeftUp, Folder } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { edit, update } from '@/routes/projects/folder';

type Props = {
    path: string;
    parent: string | null;
    folders: string[];
    bases: string[];
};

const open = (path: string) => edit({ query: { path } });

export default function ProjectsFolder({
    path,
    parent,
    folders,
    bases,
}: Props) {
    return (
        <>
            <Head title="Projects folder" />
            <div className="flex max-w-2xl flex-col gap-4 p-4">
                <p className="text-sm text-muted-foreground">
                    Choose the folder that holds your projects.
                </p>

                <div className="flex flex-wrap gap-2">
                    {bases.map((base) => (
                        <Button key={base} variant="outline" size="sm" asChild>
                            <Link href={open(base)}>{base}</Link>
                        </Button>
                    ))}
                </div>

                <p className="font-mono text-sm break-all">{path}</p>

                <ul className="max-h-96 overflow-y-auto rounded-xl border border-sidebar-border/70 dark:border-sidebar-border">
                    {parent && (
                        <li>
                            <Link
                                href={open(parent)}
                                className="flex items-center gap-2 p-2"
                            >
                                <CornerLeftUp className="size-4" /> Up
                            </Link>
                        </li>
                    )}
                    {folders.map((folder) => (
                        <li key={folder}>
                            <Link
                                href={open(folder)}
                                className="flex items-center gap-2 p-2"
                            >
                                <Folder className="size-4" />
                                {folder.split('/').pop()}
                            </Link>
                        </li>
                    ))}
                </ul>

                <Form {...update.form()}>
                    {({ processing, errors }) => (
                        <>
                            <input type="hidden" name="path" value={path} />
                            <Button disabled={processing}>
                                Use this folder
                            </Button>
                            <InputError message={errors.path} />
                        </>
                    )}
                </Form>
            </div>
        </>
    );
}

ProjectsFolder.layout = {
    breadcrumbs: [{ title: 'Projects folder', href: edit() }],
};
