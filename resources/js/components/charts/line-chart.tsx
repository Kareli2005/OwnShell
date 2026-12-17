import { useState } from 'react';
import type { PointerEvent } from 'react';

export type Series = {
    key: string;
    label: string;
    color: string;
    values: number[];
};

type Props = {
    times: number[];
    series: Series[];
    format: (value: number) => string;
    max?: number;
};

const clock = (time: number) =>
    new Date(time).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });

/** Lines over time on one scale, with a crosshair that reads the values. */
export default function LineChart({ times, series, format, max }: Props) {
    const [index, setIndex] = useState<number>();
    const top = max ?? Math.max(1024, ...series.flatMap((line) => line.values));
    const last = Math.max(1, times.length - 1);
    const x = (at: number) => (at / last) * 100;
    const y = (value: number) => 100 - (value / top) * 100;
    const at = index === undefined ? times.length - 1 : index;

    const move = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        const share = (event.clientX - box.left) / box.width;

        setIndex(Math.min(times.length - 1, Math.round(share * last)));
    };

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {series.map((line) => (
                    <span key={line.key} className="flex items-center gap-2">
                        {series.length > 1 && (
                            <span
                                className="size-2.5 rounded-full"
                                style={{ background: line.color }}
                            />
                        )}
                        <span className="text-muted-foreground">
                            {line.label}
                        </span>
                        <span className="font-medium tabular-nums">
                            {format(line.values[at] ?? 0)}
                        </span>
                    </span>
                ))}
                {index !== undefined && (
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        {clock(times[at])}
                    </span>
                )}
            </div>

            <div
                className="relative mt-5 h-36"
                onPointerMove={move}
                onPointerLeave={() => setIndex(undefined)}
            >
                <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="size-full overflow-visible"
                >
                    {[0, 50, 100].map((line) => (
                        <line
                            key={line}
                            x1="0"
                            x2="100"
                            y1={line}
                            y2={line}
                            className="stroke-border"
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                    {series.map((line) => (
                        <polyline
                            key={line.key}
                            points={line.values
                                .map((value, i) => `${x(i)},${y(value)}`)
                                .join(' ')}
                            fill="none"
                            stroke={line.color}
                            strokeWidth="2"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                    {index !== undefined && (
                        <line
                            x1={x(at)}
                            x2={x(at)}
                            y1="0"
                            y2="100"
                            className="stroke-muted-foreground"
                            vectorEffect="non-scaling-stroke"
                        />
                    )}
                </svg>
                <span className="absolute -top-5 right-0 text-xs text-muted-foreground">
                    {format(top)}
                </span>
            </div>

            <div className="flex justify-between text-xs text-muted-foreground">
                <span>{times.length > 0 && clock(times[0])}</span>
                <span>now</span>
            </div>
        </div>
    );
}
