import { randomUUID } from 'node:crypto';
import { attachedIn } from './uploads.ts';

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

type Block = {
    type: string;
    text?: string;
    id?: string;
    name?: string;
    input?: Record<string, unknown>;
    tool_use_id?: string;
    content?: unknown;
    is_error?: boolean;
};

export type Entry = {
    type: string;
    message?: { content?: string | Block[]; model?: string };
    parent_tool_use_id?: string | null;
    isSidechain?: boolean;
    isMeta?: boolean;
    aiTitle?: string;
};

const TEXT_LIMIT = 20_000;
const INTERNAL = /^<(command-|local-command|system-reminder|task-)/;

const clip = (text: string) => (text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT)}\n…` : text);

const textOf = (content: unknown): string =>
    typeof content === 'string'
        ? content
        : Array.isArray(content)
          ? content.map((block: Block) => block.text ?? '').join('')
          : '';

/** The messages of one conversation, in the shape the page shows them. */
export class Transcript {
    items = new Map<string, Item>();
    model: string | null = null;

    /** Note which model is answering and return a marker when it changed. */
    using(model: string | undefined): Item[] {
        if (!model || model.startsWith('<') || model === this.model) {
            return [];
        }

        const changed = this.model !== null;
        this.model = model;

        return changed ? [this.upsert({ id: randomUUID(), kind: 'model', text: model })] : [];
    }

    upsert(item: Item): Item {
        this.items.set(item.id, item);

        return item;
    }

    /** Add what one message of Claude Code contains and return the changed items. */
    apply(entry: Entry, draft?: string): Item[] {
        const content = entry.message?.content;

        if (entry.isSidechain || entry.isMeta || entry.parent_tool_use_id || !content) {
            return [];
        }

        const blocks: Block[] = typeof content === 'string' ? [{ type: 'text', text: content }] : content;
        const changed: Item[] = entry.type === 'assistant' ? this.using(entry.message?.model) : [];

        const files = entry.type === 'user' ? blocks.flatMap((block) => (block.type === 'text' && attachedIn(block.text ?? '')) || []) : [];

        if (files.length > 0) {
            const text = blocks.filter((block) => block.type === 'text' && !attachedIn(block.text ?? '')).map((block) => block.text).join('\n');

            return [this.upsert({ id: randomUUID(), kind: 'user', text, files })];
        }

        for (const block of blocks) {
            if (block.type === 'text' && block.text?.trim()) {
                if (entry.type === 'assistant') {
                    changed.push(this.upsert({ id: draft ?? randomUUID(), kind: 'text', text: block.text }));
                } else if (block.text.startsWith('[Request interrupted')) {
                    changed.push(this.upsert({ id: randomUUID(), kind: 'notice', text: 'Stopped.' }));
                } else if (!INTERNAL.test(block.text)) {
                    changed.push(this.upsert({ id: randomUUID(), kind: 'user', text: block.text }));
                }
            } else if (block.type === 'tool_use') {
                changed.push(this.upsert({ id: block.id!, kind: 'tool', name: block.name, input: block.input }));
            } else if (block.type === 'tool_result' && this.items.has(block.tool_use_id!)) {
                const tool = this.items.get(block.tool_use_id!)!;

                changed.push(this.upsert({ ...tool, result: clip(textOf(block.content)), error: block.is_error === true }));
            }
        }

        return changed;
    }
}

export function parseEntries(file: string): Entry[] {
    return file.split('\n').flatMap((line) => {
        try {
            return line ? [JSON.parse(line) as Entry] : [];
        } catch {
            return [];
        }
    });
}

/** Name a saved conversation by its title, or else by its first message. */
export function titleOf(entries: Entry[]): string | null {
    const titled = entries.findLast((entry) => entry.type === 'ai-title')?.aiTitle;

    if (titled) {
        return titled;
    }

    const transcript = new Transcript();

    for (const entry of entries) {
        if (entry.type === 'user') {
            const first = transcript.apply(entry).find((item) => item.kind === 'user');

            if (first) {
                return (first.text || first.files!.map((name) => name.slice(9)).join(', ')).slice(0, 80);
            }
        }
    }

    return null;
}
