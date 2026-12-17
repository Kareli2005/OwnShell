import { Form, Link } from '@inertiajs/react';
import { CornerLeftUp, Folder } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { settings } from '@/routes';
import { folder as update } from '@/routes/settings';

export type FolderProps = {
    selected: string | null;
    path: string;
    parent: string | null;
    folders: string[];
    bases: string[];
};

function Browse({
    path,
    className,
    children,
}: {
    path: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <Link
            href={settings({ query: { path } })}
            className={className}
            preserveScroll
        >
            {children}
        </Link>
    );
}

export default function ProjectsFolder({
    selected,
    path,
    parent,
    folders,
    bases,
}: FolderProps) {
    return (
        <div className="space-y-4">
            <p className="text-sm">
                Saved:{' '}
                <span className="font-mono break-all">
                    {selected ?? 'not chosen yet'}
                </span>
            </p>

            <div className="flex flex-wrap gap-2">
                {bases.map((base) => (
                    <Button key={base} variant="outline" size="sm" asChild>
                        <Browse path={base}>{base}</Browse>
                    </Button>
                ))}
            </div>

            <p className="font-mono text-sm break-all">{path}</p>

            <ul className="max-h-64 overflow-y-auto rounded-lg border">
                {parent && (
                    <li>
                        <Browse
                            path={parent}
                            className="flex items-center gap-2 p-2"
                        >
                            <CornerLeftUp className="size-4" /> Up
                        </Browse>
                    </li>
                )}
                {folders.map((folder) => (
                    <li key={folder}>
                        <Browse
                            path={folder}
                            className="flex items-center gap-2 p-2"
                        >
                            <Folder className="size-4" />
                            {folder.split('/').pop()}
                        </Browse>
                    </li>
                ))}
            </ul>

            <Form {...update.form()} options={{ preserveScroll: true }}>
                {({ processing, errors }) => (
                    <>
                        <input type="hidden" name="path" value={path} />
                        <Button disabled={processing}>Use this folder</Button>
                        <InputError message={errors.path} />
                    </>
                )}
            </Form>
        </div>
    );
}
