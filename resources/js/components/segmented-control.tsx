import type { LucideIcon } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

type Option<T> = {
    value: T;
    label: string;
    icon?: LucideIcon;
};

type Props<T> = {
    options: Option<T>[];
    value: T;
    onChange: (value: T) => void;
};

type Indicator = { left: number; width: number };

export default function SegmentedControl<T extends string>({
    options,
    value,
    onChange,
}: Props<T>) {
    const buttons = useRef<Map<T, HTMLButtonElement>>(new Map());
    const [indicator, setIndicator] = useState<Indicator | null>(null);
    const [ready, setReady] = useState(false);

    useLayoutEffect(() => {
        const update = () => {
            const button = buttons.current.get(value);

            if (button) {
                setIndicator({
                    left: button.offsetLeft,
                    width: button.offsetWidth,
                });
            }
        };

        update();
        window.addEventListener('resize', update);

        return () => window.removeEventListener('resize', update);
    }, [value, options]);

    useLayoutEffect(() => {
        if (indicator && !ready) {
            const frame = requestAnimationFrame(() => setReady(true));

            return () => cancelAnimationFrame(frame);
        }
    }, [indicator, ready]);

    return (
        <div className="relative inline-flex gap-1 rounded-lg bg-muted p-1">
            {indicator && (
                <span
                    aria-hidden
                    className={cn(
                        'absolute inset-y-1 rounded-md bg-background shadow-xs',
                        ready &&
                            'transition-[left,width] duration-300 ease-out',
                    )}
                    style={{ left: indicator.left, width: indicator.width }}
                />
            )}
            {options.map(({ value: option, label, icon: Icon }) => (
                <button
                    key={option}
                    ref={(node) => {
                        if (node) {
                            buttons.current.set(option, node);
                        } else {
                            buttons.current.delete(option);
                        }
                    }}
                    type="button"
                    aria-pressed={value === option}
                    onClick={() => onChange(option)}
                    className={cn(
                        'relative z-10 flex cursor-pointer items-center gap-1.5 rounded-md px-4 py-1.5 text-sm transition-colors',
                        value === option
                            ? 'font-medium'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    {Icon && <Icon className="size-4" />}
                    {label}
                </button>
            ))}
        </div>
    );
}
