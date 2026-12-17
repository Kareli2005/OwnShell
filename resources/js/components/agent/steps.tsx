import { ChevronRight, CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { kindOf, subject, summary } from '@/components/agent/describe';
import ToolDetails from '@/components/agent/tool-details';
import type { Item } from '@/components/agent/types';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Spinner } from '@/components/ui/spinner';

type Props = { items: Item[]; root: string; running: boolean };

const trigger =
    'group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:py-2.5';
const chevron =
    'size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90';

function Fold({
    className,
    children,
}: {
    className: string;
    children: ReactNode;
}) {
    return (
        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
            <div className={className}>{children}</div>
        </CollapsibleContent>
    );
}

function Step({
    item,
    root,
    running,
}: {
    item: Item;
    root: string;
    running: boolean;
}) {
    const { icon: Icon, verb } = kindOf(item);
    const quiet =
        (item.name === 'Edit' || item.name === 'Write') && !item.error;

    return (
        <Collapsible className="text-sm">
            <CollapsibleTrigger className={trigger}>
                {item.result === undefined && running ? (
                    <Spinner className="shrink-0" />
                ) : item.error ? (
                    <CircleAlert className="size-4 shrink-0 text-destructive-foreground" />
                ) : (
                    <Icon className="size-4 shrink-0" />
                )}
                <span className="shrink-0">{verb}</span>
                <span className="min-w-0 truncate font-mono text-xs">
                    {subject(item, root)}
                </span>
                <ChevronRight className={`ml-auto ${chevron}`} />
            </CollapsibleTrigger>
            <Fold className="space-y-2 py-2 pr-2 pl-8">
                <ToolDetails item={item} root={root} />
                {item.result && !quiet && (
                    <pre className="max-h-64 overflow-auto rounded-lg bg-muted px-3 py-2 font-mono text-xs leading-5 break-words whitespace-pre-wrap">
                        {item.result}
                    </pre>
                )}
            </Fold>
        </Collapsible>
    );
}

/** Folds a run of tool calls into one line once the agent has moved on. */
export default function Steps({ items, root, running }: Props) {
    const list = items.map((item) => (
        <Step key={item.id} item={item} root={root} running={running} />
    ));

    if (items.length === 1 || running) {
        return <div className="-mx-2">{list}</div>;
    }

    return (
        <Collapsible className="-mx-2 text-sm">
            <CollapsibleTrigger className={trigger}>
                <ChevronRight className={chevron} />
                {summary(items)}
                {items.some(({ error }) => error) && (
                    <CircleAlert className="size-4 shrink-0 text-destructive-foreground" />
                )}
            </CollapsibleTrigger>
            <Fold className="ml-4 border-l pl-2">{list}</Fold>
        </Collapsible>
    );
}
