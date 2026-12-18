import { Camera, File, Image, Paperclip } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useMedia } from '@/hooks/use-media';

type Props = { onAttach: (files: File[]) => void };

type Source = {
    key: 'camera' | 'photos' | 'files';
    label: string;
    icon: LucideIcon;
    touchOnly?: boolean;
};

const sources: Source[] = [
    { key: 'camera', label: 'Take a photo', icon: Camera, touchOnly: true },
    { key: 'photos', label: 'Photos', icon: Image },
    { key: 'files', label: 'Files', icon: File },
];

/** Offers the camera, the photo library and the file browser to attach from. */
export default function AttachMenu({ onAttach }: Props) {
    const touch = useMedia('(pointer: coarse)');
    const [open, setOpen] = useState(false);
    const inputs = useRef<Partial<Record<Source['key'], HTMLInputElement>>>({});
    const options = sources.filter(({ touchOnly }) => touch || !touchOnly);

    const pick = (key: Source['key']) => {
        inputs.current[key]?.click();
        setOpen(false);
    };

    const trigger = (
        <Button
            size="icon"
            variant="ghost"
            className="size-8 shrink-0 pointer-coarse:size-11"
            aria-label="Attach"
            title="Attach"
            onClick={touch ? () => setOpen(true) : undefined}
        >
            <Paperclip />
        </Button>
    );

    return (
        <>
            {sources.map(({ key }) => (
                <input
                    key={key}
                    ref={(node) => {
                        if (node) {
                            inputs.current[key] = node;
                        }
                    }}
                    type="file"
                    hidden
                    multiple={key !== 'camera'}
                    accept={key === 'files' ? undefined : 'image/*'}
                    capture={key === 'camera' ? 'environment' : undefined}
                    onChange={({ target }) => {
                        onAttach([...(target.files ?? [])]);
                        target.value = '';
                    }}
                />
            ))}
            {touch ? (
                <>
                    {trigger}
                    <Sheet open={open} onOpenChange={setOpen}>
                        <SheetContent
                            side="bottom"
                            className="gap-0 rounded-t-2xl pb-4"
                            aria-describedby={undefined}
                        >
                            <SheetTitle className="p-4 pb-2">Attach</SheetTitle>
                            <div className="grid grid-cols-3 gap-3 px-4 pb-2">
                                {options.map(({ key, label, icon: Icon }) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => pick(key)}
                                        className="flex flex-col items-center gap-2 rounded-xl bg-muted py-4 text-sm active:bg-accent"
                                    >
                                        <Icon className="size-6" />
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </SheetContent>
                    </Sheet>
                </>
            ) : (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
                    <DropdownMenuContent side="top" align="start">
                        {options.map(({ key, label, icon: Icon }) => (
                            <DropdownMenuItem
                                key={key}
                                onSelect={() => inputs.current[key]?.click()}
                            >
                                <Icon />
                                {label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </>
    );
}
