import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { raw } from '@/routes/ide/files';

const kind = (path: string) => {
    const extension = path.split('.').pop()?.toLowerCase() ?? '';

    if (
        [
            'png',
            'jpg',
            'jpeg',
            'gif',
            'webp',
            'avif',
            'bmp',
            'ico',
            'svg',
        ].includes(extension)
    ) {
        return 'image';
    }

    if (['mp4', 'webm'].includes(extension)) {
        return 'video';
    }

    if (['mp3', 'wav', 'ogg'].includes(extension)) {
        return 'audio';
    }

    return extension === 'pdf' ? 'pdf' : 'other';
};

/** Shows an image, video, audio file or PDF, or offers a download for other files. */
export default function FileViewer({
    project,
    path,
    preview,
}: {
    project: [number, string];
    path: string;
    preview: boolean;
}) {
    const url = raw(project, { query: { path } }).url;
    const download = raw(project, { query: { path, download: 1 } }).url;
    const type = preview ? kind(path) : 'other';

    return (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-auto bg-background p-4">
            {type === 'image' && (
                <img
                    key={path}
                    src={url}
                    alt={path}
                    className="max-h-full max-w-full object-contain"
                />
            )}
            {type === 'video' && (
                <video
                    key={path}
                    src={url}
                    controls
                    className="max-h-full max-w-full"
                />
            )}
            {type === 'audio' && <audio key={path} src={url} controls />}
            {type === 'pdf' && (
                <iframe
                    key={path}
                    src={url}
                    title={path}
                    className="size-full border-0"
                />
            )}
            {type === 'other' && (
                <p className="text-sm text-muted-foreground">
                    This file can not be shown as text.
                </p>
            )}
            <Button asChild size="sm" variant="outline">
                <a href={download} download>
                    <Download /> Download
                </a>
            </Button>
        </div>
    );
}
