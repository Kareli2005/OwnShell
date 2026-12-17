import { Link, setLayoutProps } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import TerminalPanel from '@/components/terminal/terminal-panel';
import { Button } from '@/components/ui/button';
import BasePage from '@/layouts/page/base-page';
import { settings } from '@/routes';
import { index, show } from '@/routes/projects';

type Props = {
    name: string;
    path: string;
    terminalEnabled: boolean;
};

export default function Project({ name, path, terminalEnabled }: Props) {
    setLayoutProps({
        breadcrumbs: [
            { title: 'Projects', href: index() },
            { title: name, href: show(name) },
        ],
    });

    return (
        <BasePage
            title={`Projects / ${name}`}
            description={path}
            actions={
                <Button variant="outline" size="sm" asChild>
                    <Link href={index()}>
                        <ArrowLeft />
                        Back
                    </Link>
                </Button>
            }
        >
            {terminalEnabled ? (
                <TerminalPanel
                    key={path}
                    project={name}
                    sessionId={`${path}:main`}
                />
            ) : (
                <p className="text-sm text-muted-foreground">
                    The terminal is turned off.{' '}
                    <Link
                        href={`${settings().url}#features`}
                        className="underline"
                    >
                        Turn it on in Settings
                    </Link>
                    .
                </p>
            )}
        </BasePage>
    );
}
