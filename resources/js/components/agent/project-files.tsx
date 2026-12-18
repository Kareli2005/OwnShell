import { useState } from 'react';
import { FilePreview } from '@/components/agent/files-panel';
import FileTree from '@/components/ide/file-tree';

type Props = {
    project: [number, string];
    revision: number;
    marks: Map<string, string>;
    onRefresh: () => void;
};

/** Browse the files of the project as they are on the current branch. */
export default function ProjectFiles({
    project,
    revision,
    marks,
    onRefresh,
}: Props) {
    const [picked, setPicked] = useState<string>();

    return (
        <div className="flex h-full min-h-0 flex-col gap-3">
            <div className="max-h-72 min-h-32 shrink-0 overflow-hidden rounded-lg border">
                <FileTree
                    project={project}
                    active={picked}
                    revision={revision}
                    marks={marks}
                    readOnly
                    onOpen={setPicked}
                    onChange={onRefresh}
                    onGone={() => {}}
                    canRename={() => false}
                />
            </div>
            {picked ? (
                <FilePreview
                    project={project}
                    path={picked}
                    version={String(revision)}
                />
            ) : (
                <p className="text-sm text-muted-foreground">
                    Pick a file to see what it contains.
                </p>
            )}
        </div>
    );
}
