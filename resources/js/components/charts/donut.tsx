import { useState } from 'react';

export type Slice = {
    key: string;
    label: string;
    value: number;
    color: string;
    /** Listed in the legend but left as the bare gray ring. */
    empty?: boolean;
};

type Props = {
    slices: Slice[];
    format: (value: number) => string;
    total: string;
    caption: string;
};

const RADIUS = 40;
const LENGTH = 2 * Math.PI * RADIUS;
const WIDTH = 10;
const TRACK = 'var(--border)';

/** A ring of parts with a legend that lists every value. */
export default function Donut({ slices, format, total, caption }: Props) {
    const [active, setActive] = useState<string>();
    const sum = slices.reduce((all, { value }) => all + value, 0) || 1;
    const focused = slices.find(({ key }) => key === active);
    const parts = slices.filter(
        ({ value, empty }) => value > 0 && !empty,
    ).length;
    // Round ends reach half the width past a dash, so each dash is shortened by that.
    const cut = parts > 1 ? WIDTH + 2 : WIDTH;

    return (
        <div className="flex flex-wrap items-center gap-6">
            <div className="relative size-40 shrink-0">
                <svg
                    viewBox="0 0 100 100"
                    className="size-full -rotate-90"
                    role="img"
                    aria-label={caption}
                >
                    <circle
                        cx="50"
                        cy="50"
                        r={RADIUS}
                        fill="none"
                        stroke={TRACK}
                        strokeWidth={WIDTH}
                    />
                    {slices.map((slice, index) => {
                        const before = slices
                            .slice(0, index)
                            .reduce((all, { value }) => all + value, 0);
                        const size = (slice.value / sum) * LENGTH;
                        const dash = Math.max(0.01, size - cut);

                        if (slice.value <= 0 || slice.empty) {
                            return null;
                        }

                        return (
                            <circle
                                key={slice.key}
                                cx="50"
                                cy="50"
                                r={RADIUS}
                                fill="none"
                                stroke={slice.color}
                                strokeWidth={
                                    active === slice.key ? WIDTH + 3 : WIDTH
                                }
                                strokeLinecap="round"
                                strokeDasharray={`${dash} ${LENGTH}`}
                                strokeDashoffset={
                                    -(before / sum) * LENGTH - (size - dash) / 2
                                }
                                className="transition-all"
                                onPointerEnter={() => setActive(slice.key)}
                                onPointerLeave={() => setActive(undefined)}
                            />
                        );
                    })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-semibold">
                        {focused ? format(focused.value) : total}
                    </span>
                    <span className="max-w-24 truncate text-xs text-muted-foreground">
                        {focused ? focused.label : caption}
                    </span>
                </div>
            </div>

            <ul className="min-w-40 flex-1 space-y-2 text-sm">
                {slices.map((slice) => (
                    <li
                        key={slice.key}
                        className="flex items-center gap-2"
                        onPointerEnter={() => setActive(slice.key)}
                        onPointerLeave={() => setActive(undefined)}
                    >
                        <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{
                                background: slice.empty ? TRACK : slice.color,
                            }}
                        />
                        <span className="min-w-0 flex-1 truncate">
                            {slice.label}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                            {format(slice.value)}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
