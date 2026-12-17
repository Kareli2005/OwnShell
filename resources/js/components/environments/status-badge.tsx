import { cn } from '@/lib/utils';

const states: Record<string, [label: string, color: string]> = {
    running: ['Running', 'bg-emerald-500'],
    creating: ['Creating', 'animate-pulse bg-sky-500'],
    restarting: ['Restarting', 'animate-pulse bg-sky-500'],
    exited: ['Stopped', 'bg-neutral-400'],
    created: ['Stopped', 'bg-neutral-400'],
    failed: ['Failed', 'bg-red-500'],
    missing: ['Missing', 'bg-amber-500'],
    unreachable: ['Unreachable', 'bg-red-500'],
};

export default function StatusBadge({ state }: { state: string }) {
    const [label, color] = states[state] ?? [state, 'bg-amber-500'];

    return (
        <span className="inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-xs font-medium">
            <span className={cn('size-2 rounded-full', color)} />
            {label}
        </span>
    );
}
