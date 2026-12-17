import {
    ArrowUp,
    FilePen,
    Hand,
    ListChecks,
    Paperclip,
    Square,
    Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { PendingFiles } from '@/components/agent/attachments';
import ModelMenu from '@/components/agent/model-menu';
import type { Mode, Model } from '@/components/agent/types';
import type { Attachment } from '@/components/agent/use-attachments';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useMedia } from '@/hooks/use-media';
import { cn } from '@/lib/utils';

const modes: [Mode, string, LucideIcon][] = [
    ['default', 'Ask before acting', Hand],
    ['acceptEdits', 'Accept file edits', FilePen],
    ['plan', 'Plan only', ListChecks],
    ['auto', 'Auto mode', Zap],
];

type Props = {
    compact: boolean;
    text: string;
    onText: (text: string) => void;
    attachments: Attachment[];
    onAttach: (files: File[]) => void;
    onDetach: (attachment: Attachment) => void;
    ready: boolean;
    running: boolean;
    mode: Mode;
    models: Model[];
    model: string;
    effort: string;
    onSubmit: (text: string, files: string[]) => void;
    onStop: () => void;
    onMode: (mode: Mode) => void;
    onModel: (model: string) => void;
    onEffort: (effort: string) => void;
};

export default function Composer({
    compact,
    text,
    onText,
    attachments,
    onAttach,
    onDetach,
    ready,
    running,
    mode,
    models,
    model,
    effort,
    onSubmit,
    onStop,
    onMode,
    onModel,
    onEffort,
}: Props) {
    const field = useRef<HTMLTextAreaElement>(null);
    const picker = useRef<HTMLInputElement>(null);
    const touch = useMedia('(pointer: coarse)');
    const stored = attachments.flatMap((one) => one.stored ?? []);
    const sendable =
        ready &&
        !running &&
        stored.length === attachments.length &&
        (text.trim() !== '' || stored.length > 0);

    const autoless =
        models.find(({ value }) => value === model)?.auto === false;

    const submit = () => {
        if (sendable) {
            onSubmit(text, stored);
            onText('');
        }
    };

    useEffect(() => {
        if (!window.matchMedia('(pointer: coarse)').matches) {
            field.current?.focus();
        }
    }, [ready]);

    return (
        <div className="rounded-xl border bg-card p-2 shadow-sm transition-colors focus-within:border-ring">
            {attachments.length > 0 && (
                <PendingFiles attachments={attachments} onRemove={onDetach} />
            )}
            <textarea
                ref={field}
                rows={1}
                value={text}
                aria-label="Message"
                placeholder={
                    compact
                        ? 'Ask about this project'
                        : 'Describe a change or ask about this project'
                }
                enterKeyHint={touch ? 'enter' : 'send'}
                className={cn(
                    'field-sizing-content max-h-[min(15rem,30dvh)] min-h-14 w-full resize-none bg-transparent px-2.5 py-2 outline-none placeholder:text-muted-foreground',
                    compact && 'min-h-10',
                )}
                onChange={(event) => onText(event.target.value)}
                onPaste={(event) => {
                    const { files } = event.clipboardData;

                    // Office programs add a picture of copied text, so text goes first.
                    if (
                        files.length > 0 &&
                        !event.clipboardData.getData('text/plain')
                    ) {
                        event.preventDefault();
                        onAttach([...files]);
                    }
                }}
                onKeyDown={(event) => {
                    if (
                        event.key === 'Enter' &&
                        !touch &&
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
            <div className={cn('flex items-center gap-2', compact && 'gap-1')}>
                <input
                    ref={picker}
                    type="file"
                    multiple
                    hidden
                    onChange={({ target }) => {
                        onAttach([...(target.files ?? [])]);
                        target.value = '';
                    }}
                />
                <Button
                    size="icon"
                    variant="ghost"
                    className="size-8 shrink-0 pointer-coarse:size-11"
                    aria-label="Attach files"
                    title="Attach files"
                    onClick={() => picker.current?.click()}
                >
                    <Paperclip />
                </Button>
                <Select
                    value={mode}
                    onValueChange={(value) => onMode(value as Mode)}
                >
                    <SelectTrigger
                        size="sm"
                        className={cn(
                            'border-0 shadow-none hover:bg-accent dark:bg-transparent dark:hover:bg-accent pointer-coarse:data-[size=sm]:h-11',
                            compact &&
                                'px-2 [&_[data-slot=select-value]]:text-[0px]',
                        )}
                        aria-label="Permission mode"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent side="top" align="start" avoidCollisions>
                        {modes.map(([value, label, Icon]) => (
                            <SelectItem
                                key={value}
                                value={value}
                                disabled={value === 'auto' && autoless}
                                className="pointer-coarse:py-3"
                            >
                                <Icon />
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <span className="ml-auto" />
                <ModelMenu
                    compact={compact}
                    models={models}
                    model={model}
                    effort={effort}
                    onModel={onModel}
                    onEffort={onEffort}
                />
                {running ? (
                    <Button
                        size="icon"
                        variant="secondary"
                        className="size-8 shrink-0 pointer-coarse:size-11"
                        aria-label="Stop"
                        onClick={onStop}
                    >
                        <Square />
                    </Button>
                ) : (
                    <Button
                        size="icon"
                        className="size-8 shrink-0 pointer-coarse:size-11"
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
