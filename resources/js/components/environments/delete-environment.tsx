import ConfirmDelete from '@/components/confirm-delete';
import type { Environment } from '@/components/environments/types';
import { destroy } from '@/routes/environments';

export default function DeleteEnvironment({
    environment,
}: {
    environment: Environment;
}) {
    const { type, projects, sharesFolder, folder } = environment;
    const erased = sharesFolder ? [] : projects;
    const action =
        type === 'docker'
            ? 'This permanently deletes the container and everything installed inside it.'
            : 'This permanently removes it from OwnShell and closes its terminals.';

    return (
        <ConfirmDelete
            name={environment.name}
            url={destroy(environment.id).url}
            alwaysAsk={erased.length > 0}
            description={
                sharesFolder
                    ? `${action} Another environment uses ${folder} too, so the project files are kept.`
                    : `${action} Projects in ${folder} are erased with it. It can not be undone.`
            }
        >
            {erased.length > 0 && (
                <div className="space-y-2 text-sm">
                    <p className="font-medium text-destructive">
                        This environment has {erased.length}{' '}
                        {erased.length === 1 ? 'project' : 'projects'}. All of
                        their files will be deleted:
                    </p>
                    <ul className="max-h-40 overflow-auto rounded-md border px-3 py-2 font-mono text-xs">
                        {erased.map((project) => (
                            <li key={project} className="truncate py-0.5">
                                {project}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </ConfirmDelete>
    );
}
