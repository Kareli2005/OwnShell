import ConfirmDelete from '@/components/confirm-delete';
import type { Environment } from '@/components/environments/types';
import { destroy } from '@/routes/environments';

export default function DeleteEnvironment({
    environment,
}: {
    environment: Environment;
}) {
    return (
        <ConfirmDelete
            name={environment.name}
            url={destroy(environment.id).url}
            description={
                environment.type === 'docker'
                    ? `This permanently deletes the container and everything installed inside it. Project files in ${environment.folder} are kept.`
                    : `This permanently removes it from OwnShell and closes its terminals. Project files in ${environment.folder} are kept, and you can add this server again.`
            }
        />
    );
}
