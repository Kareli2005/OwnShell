import { ArrowUp, FilePen, Hand, ListChecks, Square } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Mode } from '@/components/agent/types';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const modes: [Mode, string, LucideIcon][] = [
    ['default', 'Ask before acting', Hand],
    ['acceptEdits', 'Accept file edits', FilePen],
    ['plan', 'Plan only', ListChecks],
];

const models: [string, string][] = [
    ['default', 'Default model'],
    ['opus', 'Opus'],
    ['sonnet', 'Sonnet'],
    ['haiku', 'Haiku'],
];

const select =
    'rounded-full border-0 text-muted-foreground shadow-none hover:bg-muted hover:text-foreground dark:bg-transparent dark:hover:bg-muted';

type Props = {
    text: string;
    onText: (text: string) => void;
    ready: boolean;
    running: boolean;
    mode: Mode;
    model: string;
    onSubmit: (text: string) => void;
    onStop: () => void;
    onMode: (mode: Mode) => void;
    onModel: (model: string) => void;
};

export default function Composer({
    text,
    onText,
    ready,
    running,
    mode,
    model,
    onSubmit,
    onStop,
    onMode,
    onModel,
}: Props) {
    const field = useRef<HTMLTextAreaElement>(null);
    const sendable = ready && !running && text.trim() !== '';

    const submit = () => {
        if (sendable) {
            onSubmit(text);
            onText('');
        }
    };

    useEffect(() => field.current?.focus(), [ready]);

    return (
        <div className="rounded-3xl border bg-card p-2.5 shadow-md transition-colors focus-within:border-ring">
            <textarea
                ref={field}
                rows={1}
                value={text}
                aria-label="Message"
                placeholder="Describe a change or ask about this project"
                className="field-sizing-content max-h-60 min-h-14 w-full resize-none bg-transparent px-2.5 py-2 outline-none placeholder:text-muted-foreground"
                onChange={(event) => onText(event.target.value)}
                onKeyDown={(event) => {
                    if (
                        event.key === 'Enter' &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                    ) {
                        event.preventDefault();
                        submit();
                    } else if (event.key === 'Escape' && running) {
                        onStop();
                    }
                }}
            />
            <div className="flex items-center gap-2">
                <Select
                    value={mode}
                    onValueChange={(value) => onMode(value as Mode)}
                >
                    <SelectTrigger
                        size="sm"
                        className={select}
                        aria-label="Permission mode"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {modes.map(([value, label, Icon]) => (
                            <SelectItem key={value} value={value}>
                                <Icon />
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <span className="ml-auto" />
                <Select
                    value={model || 'default'}
                    onValueChange={(value) =>
                        onModel(value === 'default' ? '' : value)
                    }
                >
                    <SelectTrigger
                        size="sm"
                        className={select}
                        aria-label="Model"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {models.map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {running ? (
                    <Button
                        size="icon"
                        variant="secondary"
                        className="size-9 rounded-full"
                        aria-label="Stop"
                        onClick={onStop}
                    >
                        <Square />
                    </Button>
                ) : (
                    <Button
                        size="icon"
                        className="size-9 rounded-full"
                        aria-label="Send"
                        disabled={!sendable}
                        onClick={submit}
                    >
                        <ArrowUp />
                    </Button>
                )}
            </div>
        </div>
    );
}
