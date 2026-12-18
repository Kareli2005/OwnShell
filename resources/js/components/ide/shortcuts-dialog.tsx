import { Keyboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

const shortcuts = [
    ['Ctrl + S', 'Save the file'],
    ['Ctrl + P', 'Open a file by name'],
    ['Ctrl + B', 'Show or hide the files'],
    ['Alt + G', 'Show source control'],
    ['Ctrl + `', 'Show or hide the terminal'],
    ['Alt + N', 'New file'],
    ['Alt + W', 'Close the tab'],
    ['Alt + [  and  Alt + ]', 'Previous and next tab'],
    ['F2', 'Rename the file selected in the tree'],
    ['Delete', 'Delete the file selected in the tree'],
    ['F1', 'All editor commands'],
];

export default function ShortcutsDialog() {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    aria-label="Keyboard shortcuts"
                    title="Keyboard shortcuts"
                >
                    <Keyboard />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Keyboard shortcuts</DialogTitle>
                    <DialogDescription>
                        On a Mac, use Cmd instead of Ctrl. Inside the terminal,
                        only Ctrl + ` is taken from the shell.
                    </DialogDescription>
                </DialogHeader>
                <dl className="space-y-2 text-sm">
                    {shortcuts.map(([keys, action]) => (
                        <div key={keys} className="flex justify-between gap-4">
                            <dt className="text-muted-foreground">{action}</dt>
                            <dd className="font-mono text-xs whitespace-nowrap">
                                {keys}
                            </dd>
                        </div>
                    ))}
                </dl>
            </DialogContent>
        </Dialog>
    );
}
