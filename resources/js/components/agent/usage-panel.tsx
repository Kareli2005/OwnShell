import { Cpu } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Usage } from '@/components/agent/types';
import { cn } from '@/lib/utils';

const compact = new Intl.NumberFormat('en', {
    notation: 'compact',
    maximumFractionDigits: 1,
});

const money = (amount: number, currency = 'USD') =>
    (amount > 0 && amount < 0.01 ? '<' : '') +
    new Intl.NumberFormat('en', { style: 'currency', currency }).format(
        amount > 0 ? Math.max(amount, 0.01) : 0,
    );

const resets = (at: string) =>
    new Date(at).toLocaleString([], {
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-3 rounded-xl border p-4">
            <h2 className="text-sm font-medium">{title}</h2>
            {children}
        </section>
    );
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between gap-3 text-xs">
            <span className="text-muted-foreground">{label}</span>
            <span className="text-right tabular-nums">{value}</span>
        </div>
    );
}

function Bar({
    label,
    percent,
    note,
}: {
    label: string;
    percent: number;
    note?: string | null;
}) {
    return (
        <div className="space-y-1.5">
            <div className="flex justify-between gap-3 text-sm">
                <span>{label}</span>
                <span
                    className={cn(
                        'tabular-nums',
                        percent >= 90 && 'text-destructive-foreground',
                    )}
                >
                    {Math.round(percent)}%
                </span>
            </div>
            <div
                role="meter"
                aria-label={label}
                aria-valuenow={Math.round(percent)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 overflow-hidden rounded-full bg-muted"
            >
                <div
                    className="h-full rounded-full bg-[var(--viz-1)] transition-all"
                    style={{ width: `${Math.min(100, percent)}%` }}
                />
            </div>
            {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
    );
}

type Props = { usage: Usage | null; ready: boolean; model: string };

/** Shows how full the context is and what is left of the plan. */
export default function UsagePanel({ usage, ready, model }: Props) {
    if (!usage) {
        return (
            <p className="text-sm text-muted-foreground">
                {ready
                    ? 'Restart the OwnShell service on the server to see usage here.'
                    : 'Loading usage.'}
            </p>
        );
    }

    const { context, limits, credits, tokens, plan, cost } = usage;

    return (
        <div className="space-y-3">
            <Section title="Model">
                <p className="flex items-center gap-2 text-sm">
                    <Cpu className="size-4 text-muted-foreground" />
                    {model || 'Loading'}
                </p>
            </Section>

            <Section title="Context">
                {context ? (
                    <>
                        <Bar
                            label={`${compact.format(context.used)} of ${compact.format(context.max)}`}
                            percent={context.percent}
                        />
                        <div className="space-y-1">
                            {context.parts.map(({ name, tokens: size }) => (
                                <Row
                                    key={name}
                                    label={name}
                                    value={compact.format(size)}
                                />
                            ))}
                        </div>
                    </>
                ) : (
                    <p className="text-xs text-muted-foreground">
                        Not known yet.
                    </p>
                )}
            </Section>

            {limits.length > 0 && (
                <Section
                    title={
                        plan
                            ? `${plan.charAt(0).toUpperCase()}${plan.slice(1)} plan`
                            : 'Plan'
                    }
                >
                    {limits.map(({ label, percent, resetsAt }) => (
                        <Bar
                            key={label}
                            label={label}
                            percent={percent}
                            note={resetsAt && `Resets ${resets(resetsAt)}`}
                        />
                    ))}
                </Section>
            )}

            {credits && (
                <Section title="Usage credits">
                    <Row
                        label="Status"
                        value={credits.enabled ? 'On' : 'Off'}
                    />
                    <Row
                        label="Used this month"
                        value={
                            money(credits.used, credits.currency) +
                            (credits.limit === null
                                ? ''
                                : ` of ${money(credits.limit, credits.currency)}`)
                        }
                    />
                    <p className="text-xs text-muted-foreground">
                        Credits pay for use beyond the plan limits.
                    </p>
                </Section>
            )}

            <Section title="This chat">
                <div className="space-y-1">
                    <Row label="Input" value={compact.format(tokens.input)} />
                    <Row
                        label="From cache"
                        value={compact.format(tokens.cached)}
                    />
                    <Row label="Output" value={compact.format(tokens.output)} />
                    <Row
                        label={plan ? 'Value at API prices' : 'Estimated cost'}
                        value={money(cost)}
                    />
                </div>
                {plan && (
                    <p className="text-xs text-muted-foreground">
                        An estimate, not a bill. Use within the plan limits is
                        not charged.
                    </p>
                )}
            </Section>
        </div>
    );
}
