import { cn } from '@/lib/utils';

type Props = {
    checked: boolean;
    label: string;
    onChange: (checked: boolean) => void;
};

export default function Switch({ checked, label, onChange }: Props) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className={cn(
                'inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none',
                checked
                    ? 'bg-emerald-500'
                    : 'bg-neutral-300 dark:bg-neutral-700',
            )}
        >
            <span
                className={cn(
                    'size-5 rounded-full bg-white shadow transition-transform',
                    checked && 'translate-x-5',
                )}
            />
        </button>
    );
}
