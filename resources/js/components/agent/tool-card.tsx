import { Check, ChevronRight, CircleAlert, LoaderCircle } from 'lucide-react';
import { details, subject } from '@/components/agent/describe';
import type { Item } from '@/components/agent/types';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';

export default function ToolCard({
    item,
    running,
}: {
    item: Item;
    running: boolean;
}) {
    const waiting = item.result === undefined && running;

    return (
        <Collapsible className="rounded-xl border text-sm">
            <CollapsibleTrigger className="group flex w-full items-center gap-2 px-3 py-2 text-left">
                <ChevronRight className="size-4 shrink-0 text-muted-foreground group-data-[state=open]:rotate-90" />
                <span className="font-medium">{item.name}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
                    {subject(item)}
                </span>
                {waiting ? (
                    <LoaderCircle className="size-4 shrink-0 animate-spin text-muted-foreground" />
                ) : item.error ? (
                    <CircleAlert className="size-4 shrink-0 text-destructive" />
                ) : (
                    item.result !== undefined && (
                        <Check className="size-4 shrink-0 text-muted-foreground" />
                    )
                )}
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 border-t p-3">
                <pre className="max-h-64 overflow-auto font-mono text-xs break-words whitespace-pre-wrap">
                    {details(item)}
                </pre>
                {item.result && (
                    <pre className="max-h-64 overflow-auto rounded-lg bg-muted p-2 font-mono text-xs break-words whitespace-pre-wrap">
                        {item.result}
                    </pre>
                )}
            </CollapsibleContent>
        </Collapsible>
    );
}
