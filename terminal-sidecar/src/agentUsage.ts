import type { Query } from '@anthropic-ai/claude-agent-sdk';

export type Model = { value: string; resolved: string; name: string; description: string; efforts: string[]; auto: boolean; older: boolean };

export type Limit = { label: string; percent: number; resetsAt: string | null };

export type Usage = {
    context: { used: number; max: number; percent: number; parts: { name: string; tokens: number }[] } | null;
    cost: number;
    tokens: { input: number; output: number; cached: number };
    plan: string | null;
    limits: Limit[];
    credits: { enabled: boolean; used: number; limit: number | null; currency: string } | null;
};

export const NO_USAGE: Usage = {
    context: null,
    cost: 0,
    tokens: { input: 0, output: 0, cached: 0 },
    plan: null,
    limits: [],
    credits: null,
};

/** Return the models this account may choose, without the entry that stands for the default. */
export async function readModels(query: Query): Promise<Model[]> {
    return (await query.supportedModels()).map((model) => ({
        value: model.value === 'default' ? '' : model.value,
        resolved: model.resolvedModel ?? model.value,
        name: model.displayName,
        description: model.description,
        efforts: model.supportedEffortLevels ?? [],
        auto: model.supportsAutoMode === true,
        older: (model as { overflow?: boolean }).overflow === true,
    }));
}

export async function readContext(query: Query): Promise<Usage['context']> {
    const { totalTokens, maxTokens, percentage, categories } = await query.getContextUsage({ detail: 'summary' });

    return {
        used: totalTokens,
        max: maxTokens,
        percent: percentage,
        parts: categories.filter(({ kind, tokens }) => kind === 'used' && tokens > 0).map(({ name, tokens }) => ({ name, tokens })),
    };
}

/** Return what this chat used and how much of the plan is left. */
export async function readAccount(query: Query): Promise<Omit<Usage, 'context'>> {
    const { session, subscription_type: plan, rate_limits: rates } =
        await query.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true });
    const models = Object.values(session.model_usage);
    const sum = (count: (model: (typeof models)[number]) => number) => models.reduce((total, model) => total + count(model), 0);
    const windows = [
        { label: '5-hour limit', window: rates?.five_hour },
        { label: 'Weekly limit', window: rates?.seven_day },
        { label: 'Weekly Opus limit', window: rates?.seven_day_opus },
        { label: 'Weekly Sonnet limit', window: rates?.seven_day_sonnet },
        ...(rates?.model_scoped ?? []).map((window) => ({ label: `Weekly ${window.display_name} limit`, window })),
    ];
    const extra = rates?.extra_usage;
    const unit = 10 ** ((extra as { decimal_places?: number } | null | undefined)?.decimal_places ?? 2);

    return {
        cost: session.total_cost_usd,
        tokens: {
            input: sum(({ inputTokens, cacheCreationInputTokens }) => inputTokens + cacheCreationInputTokens),
            output: sum(({ outputTokens }) => outputTokens),
            cached: sum(({ cacheReadInputTokens }) => cacheReadInputTokens),
        },
        plan,
        limits: windows.flatMap(({ label, window }) =>
            typeof window?.utilization === 'number' ? [{ label, percent: window.utilization, resetsAt: window.resets_at }] : [],
        ),
        credits: extra
            ? {
                  enabled: extra.is_enabled,
                  used: (extra.used_credits ?? 0) / unit,
                  limit: extra.monthly_limit === null ? null : extra.monthly_limit / unit,
                  currency: (extra as { currency?: string }).currency ?? 'USD',
              }
            : null,
    };
}
