import { router } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import Section from '@/components/section';
import Switch from '@/components/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { index, update } from '@/routes/users';

type Account = {
    name: string;
    uid: number;
    sudo: boolean;
    allowed: boolean;
    admin: boolean;
    self: boolean;
};

/** The accounts of the server, with a switch for who may sign in and who is an admin. */
export default function Users() {
    const [accounts, setAccounts] = useState<Account[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(() => {
        api<Account[]>(index())
            .then((result) => {
                setAccounts(result);
                setError(null);
            })
            .catch((failure: Error) => setError(failure.message));
    }, []);

    useEffect(load, [load]);

    const change = (account: Account, allowed: boolean, admin: boolean) =>
        router.put(
            update(account.name).url,
            { allowed, admin: allowed && admin },
            {
                preserveScroll: true,
                onSuccess: load,
                onError: (errors) =>
                    toast.error(Object.values(errors)[0] ?? 'Not saved.'),
            },
        );

    return (
        <Section
            title="Users"
            description="Accounts of this server that may sign in. Each one works with its own permissions on the server."
        >
            {error && <p className="text-sm text-destructive">{error}</p>}
            {!accounts && !error && <Spinner />}
            {accounts?.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    This server has no other accounts with a login shell.
                </p>
            )}
            {accounts && accounts.length > 0 && (
                <ul className="divide-y rounded-lg border">
                    {accounts.map((account) => (
                        <li
                            key={account.name}
                            className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
                        >
                            <div className="min-w-0">
                                <p className="truncate font-medium">
                                    {account.name}
                                    {account.self && (
                                        <span className="ml-2 text-xs text-muted-foreground">
                                            you
                                        </span>
                                    )}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    uid {account.uid}
                                    {account.sudo && ' · sudo group'}
                                </p>
                            </div>
                            <div className="flex items-center gap-6">
                                <label className="flex cursor-pointer items-center gap-2 text-sm">
                                    <Checkbox
                                        checked={account.admin}
                                        disabled={
                                            account.self || !account.allowed
                                        }
                                        onCheckedChange={(checked) =>
                                            change(
                                                account,
                                                true,
                                                checked === true,
                                            )
                                        }
                                    />
                                    Admin
                                </label>
                                {account.self ? (
                                    <span className="w-11 text-xs text-muted-foreground">
                                        Allowed
                                    </span>
                                ) : (
                                    <Switch
                                        checked={account.allowed}
                                        label={`Let ${account.name} sign in`}
                                        onChange={(allowed) =>
                                            change(
                                                account,
                                                allowed,
                                                account.admin,
                                            )
                                        }
                                    />
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    );
}
