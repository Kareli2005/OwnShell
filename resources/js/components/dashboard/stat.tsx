import type { LucideIcon } from 'lucide-react';

/** One headline number. */
export default function Stat({
    icon: Icon,
    label,
    value,
    detail,
}: {
    icon: LucideIcon;
    label: string;
    value: string;
    detail: string;
}) {
    return (
        <div className="rounded-xl border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
                {label}
                <Icon className="size-4" />
            </div>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
            <p className="truncate text-xs text-muted-foreground">{detail}</p>
        </div>
    );
}
