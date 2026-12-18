import { GitBranch } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { GitStatus } from '@/components/ide/use-git';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { api } from '@/lib/api';
import { branches as branchesRoute, checkout } from '@/routes/ide/git';

type Branches = { current: string | null; local: string[]; remote: string[] };

type Props = {
    project: [number, string];
    state?: GitStatus;
    error?: string;
    onRefresh: () => Promise<void>;
    disabled: boolean;
    onError: (message: string) => void;
};

/** Show the project's branches and switch to the selected one. */
export default function BranchMenu({
    project,
    state,
    error,
    onRefresh: refresh,
    disabled,
    onError,
}: Props) {
    const [branches, setBranches] = useState<Branches>();
    const [busy, setBusy] = useState(false);
    const repository = state?.repository ?? false;
    const branch = state?.branch;

    const load = useCallback(async () => {
        try {
            setBranches(await api<Branches>(branchesRoute(project)));
        } catch {
            // The next refresh tries again.
        }
    }, [project]);

    useEffect(() => {
        if (repository) {
            void load();
        }
    }, [repository, load, branch]);

    if (error && !state) {
        return (
            <span
                className="flex min-w-0 shrink items-center gap-1 text-xs text-muted-foreground"
                title={error}
            >
                <GitBranch className="size-4 shrink-0" />
                <span className="truncate">Git unavailable</span>
            </span>
        );
    }

    if (!repository) {
        return null;
    }

    const remote = (branches?.remote ?? [])
        .map((name) => name.split('/').slice(1).join('/'))
        .filter((name) => name && !branches?.local.includes(name));

    const change = async (next: string) => {
        setBusy(true);
        onError('');

        try {
            await api(checkout(project), { branch: next, create: false });
            await refresh();
        } catch (error) {
            onError(
                error instanceof Error
                    ? error.message
                    : 'Could not switch the branch.',
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <Select
            value={branches?.current ?? branch ?? ''}
            onValueChange={(next) => void change(next)}
            disabled={disabled || busy}
        >
            <SelectTrigger
                size="sm"
                aria-label="Branch"
                title={disabled ? 'Wait for the agent to finish' : 'Branch'}
                className="min-w-0 shrink gap-1 pointer-coarse:h-10"
            >
                <GitBranch className="size-4 shrink-0" />
                <SelectValue placeholder={branch ?? 'No branch'} />
            </SelectTrigger>
            <SelectContent
                align="start"
                avoidCollisions
                collisionPadding={8}
                className="max-w-[min(22rem,var(--radix-select-content-available-width))]"
            >
                {branches && branches.local.length > 0 && (
                    <SelectGroup>
                        <SelectLabel>Branches</SelectLabel>
                        {branches.local.map((name) => (
                            <SelectItem key={name} value={name}>
                                <span className="truncate">{name}</span>
                            </SelectItem>
                        ))}
                    </SelectGroup>
                )}
                {remote.length > 0 && (
                    <SelectGroup>
                        <SelectLabel>Remote</SelectLabel>
                        {remote.map((name) => (
                            <SelectItem key={name} value={name}>
                                <span className="truncate">{name}</span>
                            </SelectItem>
                        ))}
                    </SelectGroup>
                )}
            </SelectContent>
        </Select>
    );
}
