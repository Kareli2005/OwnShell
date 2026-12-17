import type { LucideIcon } from 'lucide-react';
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

export default function SegmentedControl<T extends string>({
    options,
    value,
    onChange,
}: Props<T>) {
    return (
        <div className="inline-flex gap-1 rounded-lg bg-muted p-1">
            {options.map(({ value: option, label, icon: Icon }) => (
                <button
                    key={option}
                    type="button"
                    aria-pressed={value === option}
                    onClick={() => onChange(option)}
                    className={cn(
                        'flex cursor-pointer items-center gap-1.5 rounded-md px-4 py-1.5 text-sm transition-colors',
                        value === option
                            ? 'bg-background font-medium shadow-xs'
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
