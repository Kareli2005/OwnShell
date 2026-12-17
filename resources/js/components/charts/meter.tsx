/** One labelled share of a whole, as a bar. */
export default function Meter({
    label,
    percent,
    value,
}: {
    label: string;
    percent: number;
    value: string;
}) {
    return (
        <div className="flex items-center gap-3 text-sm">
            <span className="w-16 shrink-0 text-muted-foreground">{label}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span
                    className="block h-full rounded-full bg-[var(--viz-1)] transition-all"
                    style={{ width: `${Math.min(100, percent)}%` }}
                />
            </span>
            <span className="w-28 shrink-0 text-right tabular-nums">
                {value}
            </span>
        </div>
    );
}
