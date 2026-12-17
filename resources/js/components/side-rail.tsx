import type { LucideIcon } from 'lucide-react';
import SlidePanel from '@/components/slide-panel';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

type Action = {
    icon: LucideIcon;
    label: string;
    /** Shown beside the label, such as a shortcut. */
    hint?: string;
    onClick: () => void;
};

/** The narrow bar that stands in for a closed sidebar, lined up with the logo above it. */
export default function SideRail({
    open,
    actions,
}: {
    open: boolean;
    actions: Action[];
}) {
    return (
        <SlidePanel open={open} side="left" size="3.5rem">
            <div className="flex h-full flex-col items-center gap-2 border-r bg-sidebar py-3">
                {actions.map(({ icon: Icon, label, hint, onClick }) => (
                    <Tooltip key={label}>
                        <TooltipTrigger asChild>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8 text-muted-foreground hover:text-foreground"
                                aria-label={label}
                                onClick={onClick}
                            >
                                <Icon />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                            {label}
                            {hint && ` (${hint})`}
                        </TooltipContent>
                    </Tooltip>
                ))}
            </div>
        </SlidePanel>
    );
}
