import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** Shows the agent's reply; images become links so nothing is fetched by itself. */
export default function Markdown({ text }: { text: string }) {
    return (
        <div className="markdown">
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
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
