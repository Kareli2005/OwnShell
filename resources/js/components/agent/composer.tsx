import { ArrowUp, Square } from 'lucide-react';
import { useState } from 'react';
import type { Mode } from '@/components/agent/types';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const modes: [Mode, string][] = [
    ['default', 'Ask before acting'],
    ['acceptEdits', 'Accept file edits'],
    ['plan', 'Plan only'],
];

const models: [string, string][] = [
    ['default', 'Default model'],
    ['opus', 'Opus'],
    ['sonnet', 'Sonnet'],
    ['haiku', 'Haiku'],
];

type Props = {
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
    ready,
    running,
    mode,
    model,
    onSubmit,
    onStop,
    onMode,
    onModel,
}: Props) {
    const [text, setText] = useState('');
    const sendable = ready && !running && text.trim() !== '';

    const submit = () => {
        if (sendable) {
            onSubmit(text);
            setText('');
        }
    };

    return (
        <div className="rounded-2xl border bg-background p-2 shadow-sm focus-within:border-ring">
            <textarea
                autoFocus
                rows={1}
                value={text}
                aria-label="Message"
                placeholder="Ask for a change or a question about this project"
                className="field-sizing-content max-h-60 min-h-11 w-full resize-none bg-transparent px-2 py-2 outline-none"
                onChange={(event) => setText(event.target.value)}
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
                        className="border-0 shadow-none"
                        aria-label="Permission mode"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {modes.map(([value, label]) => (
                            <SelectItem key={value} value={value}>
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
                        className="border-0 shadow-none"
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
