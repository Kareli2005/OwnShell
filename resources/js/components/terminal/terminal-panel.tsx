import '@xterm/xterm/css/xterm.css';
import { useTerminal } from '@/components/terminal/use-terminal';
import type { Status } from '@/components/terminal/use-terminal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const labels: Record<Status, string> = {
    connecting: 'Connecting…',
    connected: 'Connected',
    exited: 'Shell closed',
    error: 'Not connected',
};

type Props = {
    environment: number;
    project: string;
};

export default function TerminalPanel({ environment, project }: Props) {
    const { container, status, error, restart } = useTerminal(
        environment,
        project,
    );

    return (
        <div className="overflow-hidden rounded-xl border bg-neutral-950 text-neutral-200 shadow-xs">
            <div className="flex items-center gap-2 border-b border-neutral-800 px-4 py-2 text-sm">
                <span
                    className={cn(
                        'size-2 rounded-full',
                        status === 'connected'
                            ? 'bg-emerald-500'
                            : 'bg-amber-500',
                    )}
                />
                <span role="status">{error ?? labels[status]}</span>
                {(status === 'exited' || status === 'error') && (
                    <Button
                        size="sm"
                        variant="secondary"
                        className="ml-auto"
                        onClick={restart}
                    >
                        Start again
                    </Button>
                )}
            </div>
            <div className="h-[65vh] p-2">
                <div ref={container} className="size-full" />
            </div>
        </div>
    );
}
