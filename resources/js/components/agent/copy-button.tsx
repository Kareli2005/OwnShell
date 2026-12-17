import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/browser';
import { cn } from '@/lib/utils';

type Props = { text: () => string; className?: string };

export default function CopyButton({ text, className }: Props) {
    const [copied, setCopied] = useState(false);

    const copy = () =>
        void copyText(text()).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
        });

    return (
        <Button
            variant="ghost"
            size="icon"
            className={cn('size-7 text-muted-foreground', className)}
            aria-label={copied ? 'Copied' : 'Copy'}
            title="Copy"
            onClick={copy}
        >
            {copied ? <Check /> : <Copy />}
        </Button>
    );
}
