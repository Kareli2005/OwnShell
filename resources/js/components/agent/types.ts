export type Item = {
    id: string;
    kind: 'user' | 'text' | 'tool' | 'permission' | 'notice';
    text?: string;
    name?: string;
    input?: Record<string, unknown>;
    result?: string;
    error?: boolean;
    status?: 'pending' | 'allowed' | 'denied';
    canAlways?: boolean;
};

export type Mode = 'default' | 'acceptEdits' | 'plan';

export type Session = { id: string; title: string; modified: number };

export type Answer = {
    allow: boolean;
    always?: boolean;
    answers?: Record<string, string>;
};
