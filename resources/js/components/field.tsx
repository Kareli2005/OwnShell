import type { PropsWithChildren } from 'react';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';

type Props = PropsWithChildren<{
    id: string;
    label: string;
    error?: string;
}>;

export default function Field({ id, label, error, children }: Props) {
    return (
        <div className="grid min-w-0 gap-2">
            <Label htmlFor={id}>{label}</Label>
            {children}
            <InputError message={error} />
        </div>
    );
}
