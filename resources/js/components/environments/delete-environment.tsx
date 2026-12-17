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
            description={`The container and everything installed inside it are removed. Project files in ${environment.folder} are kept.`}
        />
    );
}
