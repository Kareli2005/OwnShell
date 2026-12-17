import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import Field from '@/components/field';
import PasswordInput from '@/components/password-input';
import Section from '@/components/section';
import Switch from '@/components/switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { show, update } from '@/routes/network';

type Settings = {
    domain: string;
    port: number;
    direct: boolean;
    httpPort: number;
    httpsPort: number;
    tls: 'self' | 'custom' | 'letsencrypt';
    email: string;
};

type Status = Settings & {
    available: boolean;
    applying: boolean;
    error: string | null;
};

const certificates = {
    self: 'Self-signed, for use behind Cloudflare',
    letsencrypt: "Let's Encrypt, free and renewed by itself",
    custom: 'My own certificate',
};

const area =
    'min-h-28 w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs outline-none focus-visible:border-ring';

/** The addresses that will reach OwnShell after the settings are applied. */
function addresses({ domain, direct, port, httpsPort }: Settings) {
    const secure = httpsPort === 443 ? '' : `:${httpsPort}`;

    return [
        ...(domain ? [`https://${domain}${secure}`] : []),
        ...(direct ? [`http://${window.location.hostname}:${port}`] : []),
    ];
}

function Form({ saved, reload }: { saved: Status; reload: () => void }) {
    const [form, setForm] = useState<Settings>(saved);
    const [certificate, setCertificate] = useState('');
    const [key, setKey] = useState('');
    const [password, setPassword] = useState('');
    const [sent, setSent] = useState<Settings | null>(null);
    const [busy, setBusy] = useState(false);

    const set = (changes: Partial<Settings>) =>
        setForm((current) => ({ ...current, ...changes }));

    const port = (name: 'port' | 'httpPort' | 'httpsPort', label: string) => (
        <Field id={name} label={label}>
            <Input
                id={name}
                type="number"
                min={1}
                max={65535}
                required
                value={form[name] || ''}
                onChange={({ target }) => set({ [name]: Number(target.value) })}
            />
        </Field>
    );

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);

        try {
            await api(update(), {
                ...form,
                certificate,
                key,
                current_password: password,
            });
            setSent(form);
            setPassword('');
            reload();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={(event) => void submit(event)} className="space-y-6">
            <Section
                title="Domain"
                description="Point the domain's DNS record at this server first"
            >
                <Field id="domain" label="Domain">
                    <Input
                        id="domain"
                        value={form.domain}
                        placeholder="shell.example.com"
                        autoCapitalize="none"
                        onChange={({ target }) =>
                            set({ domain: target.value.trim() })
                        }
                    />
                </Field>
                {form.domain && (
                    <>
                        <Field id="tls" label="Certificate">
                            <Select
                                value={form.tls}
                                onValueChange={(tls) =>
                                    set({ tls: tls as Settings['tls'] })
                                }
                            >
                                <SelectTrigger id="tls" className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.entries(certificates).map(
                                        ([value, label]) => (
                                            <SelectItem
                                                key={value}
                                                value={value}
                                            >
                                                {label}
                                            </SelectItem>
                                        ),
                                    )}
                                </SelectContent>
                            </Select>
                        </Field>
                        {form.tls === 'letsencrypt' && (
                            <Field id="email" label="Email for expiry notices">
                                <Input
                                    id="email"
                                    type="email"
                                    required
                                    value={form.email}
                                    onChange={({ target }) =>
                                        set({ email: target.value })
                                    }
                                />
                            </Field>
                        )}
                        {form.tls === 'custom' && (
                            <>
                                <Field id="certificate" label="Certificate">
                                    <textarea
                                        id="certificate"
                                        className={area}
                                        value={certificate}
                                        placeholder="-----BEGIN CERTIFICATE-----"
                                        onChange={({ target }) =>
                                            setCertificate(target.value)
                                        }
                                    />
                                </Field>
                                <Field id="key" label="Private key">
                                    <textarea
                                        id="key"
                                        className={area}
                                        value={key}
                                        placeholder="-----BEGIN PRIVATE KEY-----"
                                        onChange={({ target }) =>
                                            setKey(target.value)
                                        }
                                    />
                                </Field>
                            </>
                        )}
                    </>
                )}
            </Section>

            <Section
                title="Direct access"
                description="Open OwnShell at the server's address and a port, over plain HTTP"
                action={
                    <Switch
                        checked={form.direct}
                        label="Direct access"
                        onChange={(direct) => set({ direct })}
                    />
                }
            >
                {port('port', 'Port')}
                {form.direct && (
                    <p className="text-sm text-muted-foreground">
                        Plain HTTP does not encrypt your password. Use a domain
                        and turn this off once it works.
                    </p>
                )}
            </Section>

            {form.domain && (
                <Section
                    title="Web server ports"
                    description="Shared by every copy of OwnShell on this server"
                >
                    {port('httpPort', 'HTTP port')}
                    {port('httpsPort', 'HTTPS port')}
                </Section>
            )}

            <Section
                title="Apply"
                description="The page can be unreachable for a few seconds"
                footer={
                    <Button disabled={busy || saved.applying}>
                        {saved.applying && <Spinner />}
                        Save and apply
                    </Button>
                }
            >
                <Field id="network_password" label="Current password">
                    <PasswordInput
                        id="network_password"
                        required
                        value={password}
                        onChange={({ target }) => setPassword(target.value)}
                    />
                </Field>
                {saved.error && (
                    <p className="text-sm text-destructive-foreground">
                        The change was undone: {saved.error}
                    </p>
                )}
                {sent && !saved.error && (
                    <p role="status" className="text-sm">
                        {saved.applying ? 'Applying. ' : 'Applied. '}
                        OwnShell is at{' '}
                        {addresses(sent).map((address) => (
                            <a
                                key={address}
                                href={`${address}/settings#network`}
                                className="mr-3 underline"
                            >
                                {address}
                            </a>
                        ))}
                    </p>
                )}
            </Section>
        </form>
    );
}

export default function Network() {
    const [status, setStatus] = useState<Status | null>(null);
    const [error, setError] = useState<string | null>(null);

    const reload = useCallback(
        () =>
            void api<Status>(show())
                .then((next) => {
                    setStatus(next);
                    setError(null);
                })
                .catch((reason: Error) => setError(reason.message)),
        [],
    );

    useEffect(reload, [reload]);

    useEffect(() => {
        if (status?.applying) {
            const timer = window.setTimeout(reload, 2000);

            return () => window.clearTimeout(timer);
        }
    }, [status, reload]);

    if (!status) {
        return <Section title="Network" description={error ?? 'Loading.'} />;
    }

    if (!status.available) {
        return (
            <Section
                title="Network"
                description="Run sudo sh scripts/setup.sh on the server once to change the address from here."
            />
        );
    }

    return <Form saved={status} reload={reload} />;
}
