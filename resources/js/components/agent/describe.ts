import {
    Bot,
    FilePen,
    FilePlus,
    FileText,
    Globe,
    ListTodo,
    Search,
    SquareTerminal,
    Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Item } from '@/components/agent/types';

type Kind = {
    icon: LucideIcon;
    verb: string;
    ask: string;
    count: (n: number) => string;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const read: Kind = {
    icon: FileText,
    verb: 'Read',
    ask: 'Read this file?',
    count: (n) => `read ${plural(n, 'file')}`,
};
const edit: Kind = {
    icon: FilePen,
    verb: 'Edit',
    ask: 'Make this change?',
    count: (n) => `made ${plural(n, 'edit')}`,
};
const search: Kind = {
    icon: Search,
    verb: 'Search',
    ask: 'Run this search?',
    count: (n) => `searched ${plural(n, 'time')}`,
};
const web: Kind = {
    icon: Globe,
    verb: 'Web',
    ask: 'Use the web for this?',
    count: (n) => `used the web ${plural(n, 'time')}`,
};
const todo: Kind = {
    icon: ListTodo,
    verb: 'Update the task list',
    ask: 'Update the task list?',
    count: () => 'updated the task list',
};
const helper: Kind = {
    icon: Bot,
    verb: 'Helper',
    ask: 'Start a helper for this?',
    count: (n) => `used ${plural(n, 'helper')}`,
};

const kinds: Record<string, Kind> = {
    Bash: {
        icon: SquareTerminal,
        verb: 'Run',
        ask: 'Run this command?',
        count: (n) => `ran ${plural(n, 'command')}`,
    },
    Read: read,
    Write: {
        icon: FilePlus,
        verb: 'Write',
        ask: 'Write this file?',
        count: (n) => `wrote ${plural(n, 'file')}`,
    },
    Edit: edit,
    MultiEdit: edit,
    NotebookEdit: edit,
    Glob: search,
    Grep: search,
    WebSearch: web,
    WebFetch: web,
    TodoWrite: todo,
    TaskCreate: todo,
    TaskUpdate: todo,
    Task: helper,
    Agent: helper,
};

export function kindOf({ name = 'Tool' }: Item): Kind {
    return (
        kinds[name] ?? {
            icon: Wrench,
            verb: name,
            ask: `Use ${name}?`,
            count: (n) => `used ${name} ${plural(n, 'time')}`,
        }
    );
}

export const text = (value: unknown) =>
    typeof value === 'string' ? value : '';

/** Shorten a path inside the project to the part that matters. */
export const relative = (path: string, root: string) =>
    path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;

/** Return the one value that says what a tool call is about. */
export function subject({ input = {} }: Item, root: string): string {
    const file = text(input.file_path) || text(input.notebook_path);

    return file
        ? relative(file, root)
        : text(input.command) ||
              text(input.pattern) ||
              text(input.url) ||
              text(input.query) ||
              text(input.description);
}

/** Say in one line what a run of tool calls did. */
export function summary(items: Item[]): string {
    const counts = new Map<Kind['count'], number>();

    items.forEach((item) => {
        const { count } = kindOf(item);
        const key =
            [...counts.keys()].find((other) => other(1) === count(1)) ?? count;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    const line = [...counts].map(([count, n]) => count(n)).join(', ');

    return line.charAt(0).toUpperCase() + line.slice(1);
}
