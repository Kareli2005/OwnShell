import { Container, Pencil, Server } from 'lucide-react';
import DeleteEnvironment from '@/components/environments/delete-environment';
import EnvironmentDialog from '@/components/environments/environment-dialog';
import StatusBadge from '@/components/environments/status-badge';
import type { Environment } from '@/components/environments/types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

type Props = {
    environment: Environment;
    selected: boolean;
    onSelect: (selected: boolean) => void;
};

export default function EnvironmentRow({
    environment,
    selected,
    onSelect,
}: Props) {
    const docker = environment.type === 'docker';
    const Icon = docker ? Container : Server;

    return (
        <li className="flex items-center gap-4 p-4">
            {docker ? (
                <Checkbox
                    checked={selected}
                    onCheckedChange={(checked) => onSelect(checked === true)}
                    aria-label={`Select ${environment.name}`}
                />
            ) : (
                <span className="size-4 shrink-0" />
            )}
            <Icon className="size-5 shrink-0" />
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{environment.name}</p>
                    <StatusBadge state={environment.state} />
                    {environment.image && (
                        <span className="text-xs text-muted-foreground">
                            {environment.image}
                        </span>
                    )}
                </div>
                <p className="truncate font-mono text-xs text-muted-foreground">
                    {environment.folder}
                </p>
                {environment.detail && (
                    <p className="text-xs break-words text-muted-foreground">
                        {environment.detail}
                    </p>
                )}
            </div>
            <div className="flex shrink-0">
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
            </div>
        </li>
    );
}
