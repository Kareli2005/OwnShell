import { useEffect, useRef } from 'react';
import { monaco } from '@/components/ide/monaco';
import { useDark } from '@/hooks/use-dark';

type Props = { path: string; content: string };

/** Shows a file in a Monaco editor that can be read and selected but not changed. */
export default function FileViewer({ path, content }: Props) {
    const container = useRef<HTMLDivElement>(null);
    const editor = useRef<monaco.editor.IStandaloneCodeEditor>(null);
    const dark = useDark();

    useEffect(() => {
        const instance = monaco.editor.create(container.current!, {
            model: null,
            readOnly: true,
            readOnlyMessage: { value: 'This file is read-only here.' },
            fixedOverflowWidgets: true,
            cursorBlinking: 'solid',
            cursorWidth: 2,
            domReadOnly: true,
            automaticLayout: true,
            fontSize: 13,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            renderLineHighlight: 'none',
            scrollbar: {
                verticalScrollbarSize: 10,
                horizontalScrollbarSize: 10,
                useShadows: false,
            },
        });

        editor.current = instance;

        return () => instance.dispose();
    }, []);

    useEffect(() => {
        const model = monaco.editor.createModel(
            content,
            undefined,
            monaco.Uri.file(`/viewer/${path}`),
        );

        editor.current?.setModel(model);

        return () => {
            editor.current?.setModel(null);
            model.dispose();
        };
    }, [path, content]);

    useEffect(() => {
        monaco.editor.setTheme(dark ? 'vs-dark' : 'vs');
    }, [dark]);

    return <div ref={container} className="size-full" />;
}
