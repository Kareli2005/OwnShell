import type { PropsWithChildren } from "react";
import Section from "@/components/section";

type Props = PropsWithChildren<{ title: string; description?: string }>;

/** A documentation card with readable spacing for text and lists. */
export function Doc({ title, description, children }: Props) {
    return (
        <Section title={title} description={description}>
            <div className="space-y-3 text-sm leading-relaxed [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_ul]:space-y-1.5">
                {children}
            </div>
        </Section>
    );
}

export function Code({ children }: { children: string }) {
    return (
        <pre className="overflow-x-auto rounded-md border bg-muted/50 p-3 font-mono text-xs">
            {children}
        </pre>
    );
}
