import { Container, Pencil, Server } from 'lucide-react';
import DeleteEnvironment from '@/components/environments/delete-environment';
import EnvironmentDialog from '@/components/environments/environment-dialog';
import StatusBadge from '@/components/environments/status-badge';
import type { Environment } from '@/components/environments/types';
import GridCard from '@/components/grid-card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

type Props = {
    environment: Environment;
    selected: boolean;
    onSelect: (selected: boolean) => void;
};

export default function EnvironmentCard({
    environment,
    selected,
    onSelect,
}: Props) {
    const docker = environment.type === 'docker';

    return (
        <GridCard
            icon={docker ? Container : Server}
            title={environment.name}
            badge={<StatusBadge state={environment.state} />}
            select={
                docker && (
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                        <Checkbox
                            checked={selected}
                            onCheckedChange={(checked) =>
                                onSelect(checked === true)
                            }
                        />
                        Select
                    </label>
                )
            }
            actions={
                <>
                    <EnvironmentDialog environment={environment}>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${environment.name}`}
                        >
                            <Pencil />
                        </Button>
                    </EnvironmentDialog>
                    {docker && <DeleteEnvironment environment={environment} />}
                </>
            }
        >
            <p className="truncate text-sm text-muted-foreground">
                {environment.image ?? 'Runs directly on the server'}
            </p>
            <p
                className="truncate font-mono text-xs text-muted-foreground"
                title={environment.folder}
            >
                {environment.folder}
            </p>
            {environment.detail && (
                <p className="line-clamp-3 text-xs break-words text-muted-foreground">
                    {environment.detail}
                </p>
            )}
        </GridCard>
    );
}
