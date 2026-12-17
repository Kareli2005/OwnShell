export type Item = {
    id: string;
    kind: 'user' | 'text' | 'tool' | 'permission' | 'notice' | 'model';
    text?: string;
    name?: string;
    input?: Record<string, unknown>;
    result?: string;
    error?: boolean;
    status?: 'pending' | 'allowed' | 'denied';
    canAlways?: boolean;
    files?: string[];
};

export type Mode = 'default' | 'acceptEdits' | 'plan' | 'auto';

export type Session = { id: string; title: string; modified: number };

export type Answer = {
    allow: boolean;
    always?: boolean;
    answers?: Record<string, string>;
};

export type Model = {
    value: string;
    resolved: string;
    name: string;
    description: string;
    efforts: string[];
    auto: boolean;
    older: boolean;
};

export type Usage = {
    context: {
        used: number;
        max: number;
        percent: number;
        parts: { name: string; tokens: number }[];
    } | null;
    cost: number;
    tokens: { input: number; output: number; cached: number };
    plan: string | null;
    limits: { label: string; percent: number; resetsAt: string | null }[];
    credits: {
        enabled: boolean;
        used: number;
        limit: number | null;
        currency: string;
    } | null;
};
