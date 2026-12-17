import { ChevronDown, Cpu } from 'lucide-react';
import type { Model } from '@/components/agent/types';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const efforts: Record<string, string> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    xhigh: 'Very high',
    max: 'Maximum',
};

type Props = {
    models: Model[];
    model: string;
    effort: string;
    onModel: (model: string) => void;
    onEffort: (effort: string) => void;
};

/** Return the readable name of a model id, such as the one that answered. */
export function modelName(models: Model[], id: string): string {
    const plain = id.replace(/\[.*\]$/, '');
    const named = models.filter(({ value }) => value !== '');

    return (
        named.find(({ value, resolved }) => value === id || resolved === plain)
            ?.name ?? plain
    );
}

function Choice({ name, description, value }: Model) {
    return (
        <DropdownMenuRadioItem value={value}>
            <span>
                <span className="block">{name}</span>
                <span className="block text-xs text-muted-foreground">
                    {description}
                </span>
            </span>
        </DropdownMenuRadioItem>
    );
}

export default function ModelMenu({
    models,
    model,
    effort,
    onModel,
    onEffort,
}: Props) {
    const current = models.find(({ value }) => value === model);
    const older = models.filter((one) => one.older);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    size="sm"
                    variant="ghost"
                    className="min-w-0 shrink"
                    disabled={!current}
                    aria-label="Model and effort"
                >
                    <Cpu />
                    <span className="truncate">
                        {current
                            ? modelName(models, current.resolved)
                            : 'Loading models'}
                        {effort && ` · ${efforts[effort]}`}
                    </span>
                    <ChevronDown className="text-muted-foreground" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>Model</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={model} onValueChange={onModel}>
                    {models
                        .filter((one) => !one.older)
                        .map((one) => (
                            <Choice key={one.value} {...one} />
                        ))}
                </DropdownMenuRadioGroup>
                {older.length > 0 && (
                    <DropdownMenuSub>
                        <DropdownMenuSubTrigger inset>
                            Older models
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="max-h-80 w-64 overflow-y-auto">
                            <DropdownMenuRadioGroup
                                value={model}
                                onValueChange={onModel}
                            >
                                {older.map((one) => (
                                    <Choice key={one.value} {...one} />
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuSubContent>
                    </DropdownMenuSub>
                )}
                {current && current.efforts.length > 0 && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuSub>
                            <DropdownMenuSubTrigger inset>
                                Effort: {efforts[effort] ?? 'Default'}
                            </DropdownMenuSubTrigger>
                            <DropdownMenuSubContent>
                                <DropdownMenuRadioGroup
                                    value={effort}
                                    onValueChange={onEffort}
                                >
                                    {['', ...current.efforts].map((level) => (
                                        <DropdownMenuRadioItem
                                            key={level}
                                            value={level}
                                        >
                                            {efforts[level] ?? 'Default'}
                                        </DropdownMenuRadioItem>
                                    ))}
                                </DropdownMenuRadioGroup>
                            </DropdownMenuSubContent>
                        </DropdownMenuSub>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
