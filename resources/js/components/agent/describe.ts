import type { Item } from '@/components/agent/types';

/** Return the one value that says what a tool call is about. */
export function subject({ input = {} }: Item): string {
    const value =
        input.command ??
        input.file_path ??
        input.pattern ??
        input.url ??
        input.query ??
        input.description;

    return typeof value === 'string' ? value : '';
}

/** Return everything a tool call will do, to read before approving it. */
export function details({ name, input = {} }: Item): string {
    if (name === 'Bash') {
        return String(input.command);
    }

    if (name === 'Edit') {
        return `${String(input.file_path)}\n\n- ${String(input.old_string).replace(/\n/g, '\n- ')}\n+ ${String(input.new_string).replace(/\n/g, '\n+ ')}`;
    }

    if (name === 'Write') {
        return `${String(input.file_path)}\n\n${String(input.content)}`;
    }

    if (name === 'ExitPlanMode') {
        return typeof input.plan === 'string' ? input.plan : '';
    }

    return JSON.stringify(input, null, 2);
}
