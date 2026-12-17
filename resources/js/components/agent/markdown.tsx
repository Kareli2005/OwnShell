import { useRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CopyButton from '@/components/agent/copy-button';

function CodeBlock({ children }: { children?: ReactNode }) {
    const box = useRef<HTMLPreElement>(null);
    const code = children as ReactElement<{ className?: string }> | undefined;
    const language = code?.props?.className?.match(/language-(\S+)/)?.[1];

    return (
        <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b py-1 pr-1 pl-3 text-xs text-muted-foreground">
                {language ?? 'text'}
                <CopyButton text={() => box.current?.textContent ?? ''} />
            </div>
            <pre ref={box}>{children}</pre>
        </div>
    );
}

/** Shows the agent's reply; images become links so nothing is fetched by itself. */
export default function Markdown({ text }: { text: string }) {
    return (
        <div className="markdown">
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                    pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
                    a: ({ href, children }) => (
                        <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {children}
                        </a>
                    ),
                    img: ({ src, alt }) => (
                        <a
                            href={String(src)}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {alt || String(src)}
                        </a>
                    ),
                }}
            >
                {text}
            </ReactMarkdown>
        </div>
    );
}
