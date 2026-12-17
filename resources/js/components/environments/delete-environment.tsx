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
                    ? `The container and everything installed inside it are removed. Project files in ${environment.folder} are kept.`
                    : `It is removed from OwnShell and its terminals close. Project files in ${environment.folder} are kept, and you can add this server again.`
            }
        />
    );
}
