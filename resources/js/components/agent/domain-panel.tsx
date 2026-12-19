import { ExternalLink, Globe, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import Field from '@/components/field';
import Switch from '@/components/switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { destroy, index, update } from '@/routes/domains';

type Site = {
    domain: string;
    owner: string;
    port: number;
    tls: 'http' | 'letsencrypt';
    email: string;
    certificate: 'none' | 'pending' | 'ready' | 'missing';
    error: string | null;
};

type Draft = Pick<Site, 'domain' | 'port' | 'tls' | 'email'> & {
    previous?: string;
};

const blank: Draft = { domain: '', port: 3000, tls: 'letsencrypt', email: '' };

const status = {
    none: ['HTTP only', 'text-muted-foreground'],
    pending: ['Getting a certificate', 'text-muted-foreground'],
    ready: ['HTTPS', 'text-emerald-600 dark:text-emerald-400'],
    missing: ['No certificate yet', 'text-destructive-foreground'],
} as const;

const address = ({ domain, certificate }: Site) =>
    `${certificate === 'ready' ? 'https' : 'http'}://${domain}`;

function Form({
    project,
    draft,
    onDone,
}: {
    project: [number, string];
    draft: Draft;
    onDone: (saved: boolean) => void;
}) {
    const [form, setForm] = useState(draft);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const set = (changes: Partial<Draft>) =>
        setForm((current) => ({ ...current, ...changes }));

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError('');

        try {
            await api(update(project), form);
            toast.success(`${form.domain} now opens this project.`);
            onDone(true);
        } catch (reason) {
            setError((reason as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form
            onSubmit={(event) => void submit(event)}
            className="space-y-4 rounded-xl border p-4"
        >
            <Field id="site_domain" label="Domain">
                <Input
                    id="site_domain"
                    required
                    autoFocus
                    value={form.domain}
                    placeholder="app.example.com"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={({ target }) =>
                        set({ domain: target.value.trim().toLowerCase() })
                    }
                />
            </Field>
            <Field id="site_port" label="Port your app listens on">
                <Input
                    id="site_port"
                    type="number"
                    required
                    min={1024}
                    max={65535}
                    value={form.port || ''}
                    onChange={({ target }) =>
                        set({ port: Number(target.value) })
                    }
                />
            </Field>
            <div className="flex items-center justify-between gap-3">
                <div className="text-sm">
                    <p>HTTPS</p>
                    <p className="text-xs text-muted-foreground">
                        A free Let&apos;s Encrypt certificate, renewed by itself
                    </p>
                </div>
                <Switch
                    checked={form.tls === 'letsencrypt'}
                    label="HTTPS"
                    onChange={(on) => set({ tls: on ? 'letsencrypt' : 'http' })}
                />
            </div>
            {form.tls === 'letsencrypt' && (
                <Field id="site_email" label="Email for expiry notices">
                    <Input
                        id="site_email"
                        type="email"
                        required
                        value={form.email}
                        onChange={({ target }) => set({ email: target.value })}
                    />
                </Field>
            )}
            <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                <li>
                    Point the domain&apos;s DNS A record at this server first.
                </li>
                <li>
                    Your app must listen on all addresses (0.0.0.0), not only on
                    localhost, so the web server can reach it.
                </li>
            </ul>
            {error && (
                <p role="alert" className="text-sm text-destructive-foreground">
                    {error}
                </p>
            )}
            <div className="flex justify-end gap-2">
                <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onDone(false)}
                >
                    Cancel
                </Button>
                <Button disabled={busy}>
                    {busy && <Spinner />}
                    Save
                </Button>
            </div>
        </form>
    );
}

/** Serve the app of a project on a domain through the server's web server. */
export default function DomainPanel({
    project,
}: {
    project: [number, string];
}) {
    const [sites, setSites] = useState<Site[] | null>(null);
    const [available, setAvailable] = useState(true);
    const [failed, setFailed] = useState('');
    const [draft, setDraft] = useState<Draft | null>(null);
    const [removing, setRemoving] = useState<string>();
    const [environment, name] = project;

    const load = useCallback(
        () =>
            void api<{ available: boolean; sites: Site[] }>(
                index([environment, name]),
            ).then(
                (result) => {
                    setAvailable(result.available);
                    setSites(result.sites);
                    setFailed('');
                },
                (reason: Error) => setFailed(reason.message),
            ),
        [environment, name],
    );

    useEffect(load, [load]);

    const done = (saved: boolean) => {
        setDraft(null);

        if (saved) {
            load();
        }
    };

    const pending = sites?.some(({ certificate }) => certificate === 'pending');

    useEffect(() => {
        if (pending) {
            const timer = window.setTimeout(load, 3000);

            return () => window.clearTimeout(timer);
        }
    }, [pending, sites, load]);

    const remove = async (domain: string) => {
        if (!window.confirm(`Stop serving this project on ${domain}?`)) {
            return;
        }

        setRemoving(domain);

        try {
            await api(destroy(project), { domain });
            load();
        } catch (reason) {
            toast.error((reason as Error).message);
        } finally {
            setRemoving(undefined);
        }
    };

    if (failed && !sites) {
        return <p className="text-sm text-destructive-foreground">{failed}</p>;
    }

    if (!sites) {
        return <Spinner className="text-muted-foreground" />;
    }

    if (!available) {
        return (
            <p className="text-sm text-muted-foreground">
                Run sudo sh scripts/setup.sh on the server once to set domains
                from here.
            </p>
        );
    }

    return (
        <div className="space-y-3">
            {sites.length === 0 && !draft && (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-center">
                    <Globe className="size-6 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                        Open the app of this project on your own domain.
                    </p>
                </div>
            )}
            {sites.map((site) =>
                draft?.previous === site.domain ? (
                    <Form
                        key={site.domain}
                        project={project}
                        draft={draft}
                        onDone={done}
                    />
                ) : (
                    <div key={site.domain} className="rounded-xl border p-4">
                        <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                                <a
                                    href={address(site)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex max-w-full items-center gap-1 text-sm font-medium hover:underline"
                                >
                                    <span className="truncate">
                                        {site.domain}
                                    </span>
                                    <ExternalLink className="size-3.5 shrink-0" />
                                </a>
                                <p className="text-xs text-muted-foreground">
                                    Port {site.port} · set by {site.owner}
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground"
                                aria-label={`Edit ${site.domain}`}
                                onClick={() =>
                                    setDraft({
                                        domain: site.domain,
                                        port: site.port,
                                        tls: site.tls,
                                        email: site.email,
                                        previous: site.domain,
                                    })
                                }
                            >
                                <Pencil />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground"
                                aria-label={`Remove ${site.domain}`}
                                disabled={removing === site.domain}
                                onClick={() => void remove(site.domain)}
                            >
                                {removing === site.domain ? (
                                    <Spinner />
                                ) : (
                                    <Trash2 />
                                )}
                            </Button>
                        </div>
                        <p
                            className={cn(
                                'mt-2 flex items-center gap-1.5 text-xs',
                                status[site.certificate][1],
                            )}
                        >
                            {site.certificate === 'pending' && (
                                <Spinner className="size-3" />
                            )}
                            {status[site.certificate][0]}
                        </p>
                        {site.error && (
                            <p className="mt-1 text-xs break-words text-destructive-foreground">
                                {site.error}
                            </p>
                        )}
                    </div>
                ),
            )}
            {draft && !draft.previous ? (
                <Form project={project} draft={draft} onDone={done} />
            ) : (
                !draft && (
                    <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => setDraft(blank)}
                    >
                        <Plus />
                        Add a domain
                    </Button>
                )
            )}
        </div>
    );
}
