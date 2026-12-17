import { relative, text } from '@/components/agent/describe';
import type { Item } from '@/components/agent/types';
import { cn } from '@/lib/utils';

type Line = { sign: '+' | '-' | ' '; text: string };

/** Mark the lines that differ, leaving out what both ends share. */
function diff(before: string, after: string): Line[] {
    const old = before === '' ? [] : before.split('\n');
    const fresh = after === '' ? [] : after.split('\n');
    let start = 0;
    let end = 0;

    while (
        start < Math.min(old.length, fresh.length) &&
        old[start] === fresh[start]
    ) {
        start++;
    }

    while (
        end < Math.min(old.length, fresh.length) - start &&
        old[old.length - 1 - end] === fresh[fresh.length - 1 - end]
    ) {
        end++;
    }

    const line = (sign: Line['sign']) => (value: string) => ({
        sign,
        text: value,
    });

    return [
        ...old.slice(0, start).map(line(' ')),
        ...old.slice(start, old.length - end).map(line('-')),
        ...fresh.slice(start, fresh.length - end).map(line('+')),
        ...old.slice(old.length - end).map(line(' ')),
    ];
}

const box =
    'max-h-80 overflow-auto rounded-lg border bg-card font-mono text-xs leading-5';

function Diff({ lines }: { lines: Line[] }) {
    return (
        <div className={cn(box, 'py-2')}>
            <div className="w-max min-w-full">
                {lines.map((line, index) => (
                    <div
                        key={index}
                        className={cn(
                            'px-3 whitespace-pre',
                            line.sign === '+' &&
                                'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
                            line.sign === '-' &&
                                'bg-red-500/10 text-red-800 dark:text-red-300',
                        )}
                    >
                        <span className="mr-2 select-none">{line.sign}</span>
                        {line.text}
                    </div>
                ))}
            </div>
        </div>
    );
}

/** Shows everything a tool call does, so it can be read before approving it. */
export default function ToolDetails({
    item,
    root,
}: {
    item: Item;
    root: string;
}) {
    const { name, input = {} } = item;

    if (name === 'Bash') {
        return (
            <div className="space-y-2">
                {text(input.description) && (
                    <p className="text-muted-foreground">
                        {text(input.description)}
                    </p>
                )}
                <pre
                    className={cn(
                        box,
                        'px-3 py-2 break-words whitespace-pre-wrap',
                    )}
                >
                    <span className="text-muted-foreground select-none">
                        ${' '}
                    </span>
                    {text(input.command)}
                </pre>
            </div>
        );
    }

    if (name === 'Edit' || name === 'Write') {
        return (
            <div className="space-y-2">
                <p className="font-mono text-xs break-all text-muted-foreground">
                    {relative(text(input.file_path), root)}
                    {input.replace_all === true && ' · every match'}
                </p>
                <Diff
                    lines={
                        name === 'Edit'
                            ? diff(
                                  text(input.old_string),
                                  text(input.new_string),
                              )
                            : diff('', text(input.content))
                    }
                />
            </div>
        );
    }

    return (
        <pre className={cn(box, 'px-3 py-2 break-words whitespace-pre-wrap')}>
            {JSON.stringify(input, null, 2)}
        </pre>
    );
}
