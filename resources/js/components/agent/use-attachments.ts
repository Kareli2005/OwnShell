import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { base64 } from '@/components/ide/upload';
import { uuid } from '@/lib/browser';
import { api } from '@/lib/api';
import { store } from '@/routes/agent/files';

export type Attachment = {
    id: string;
    chat: string;
    name: string;
    preview?: string;
    stored?: string;
};

const LIMIT = 30 * 1024 * 1024;
const MAX_FILES = 10;
const MAX_EDGE = 2000;
const MAX_IMAGE = 3.5 * 1024 * 1024;
const IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

/** Make a large image small enough for Claude to look at. */
async function fit(file: File): Promise<File> {
    const image = await createImageBitmap(file).catch(() => {
        throw new Error('this image can not be read.');
    });
    const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));

    if (scale === 1 && file.size <= MAX_IMAGE) {
        image.close();

        return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));

    const context = canvas.getContext('2d')!;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();

    const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );

    if (!blob) {
        throw new Error('this image can not be read.');
    }

    return new File([blob], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, {
        type: blob.type,
    });
}

/** The files waiting to be sent with the next message of a chat. */
export function useAttachments(project: [number, string], chat: string) {
    const [all, setAll] = useState<Attachment[]>([]);
    const count = useRef(new Map<string, number>());
    const attachments = all.filter((one) => one.chat === chat);

    const drop = (gone: Attachment[]) => {
        gone.forEach(({ preview }) => preview && URL.revokeObjectURL(preview));
        count.current.set(
            chat,
            Math.max(0, (count.current.get(chat) ?? 0) - gone.length),
        );
        setAll((list) =>
            list.filter(({ id }) => !gone.some((one) => one.id === id)),
        );
    };

    const addOne = async (original: File) => {
        const image = IMAGES.includes(original.type);
        const attachment: Attachment = {
            id: uuid(),
            chat,
            name: original.name,
            preview: image ? URL.createObjectURL(original) : undefined,
        };

        setAll((list) => [...list, attachment]);

        try {
            const file = image ? await fit(original) : original;

            if (file.size > LIMIT) {
                throw new Error('files over 30 MB can not be attached.');
            }

            const stored = await api<string>(store(project), {
                chat,
                name: file.name,
                data: await base64(file),
            });

            setAll((list) =>
                list.map((one) =>
                    one.id === attachment.id ? { ...one, stored } : one,
                ),
            );
        } catch (error) {
            toast.error(`${original.name}: ${(error as Error).message}`);
            drop([attachment]);
        }
    };

    return {
        attachments,
        add: (files: File[]) => {
            const used = count.current.get(chat) ?? 0;
            const accepted = files.slice(0, Math.max(0, MAX_FILES - used));

            if (accepted.length < files.length) {
                toast.error(`You can attach up to ${MAX_FILES} files.`);
            }

            count.current.set(chat, used + accepted.length);
            accepted.forEach((file) => void addOne(file));
        },
        remove: (attachment: Attachment) => drop([attachment]),
        clear: () => drop(attachments),
    };
}
