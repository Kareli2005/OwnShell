import { Link } from '@inertiajs/react';
import TerminalPanel from '@/components/terminal/terminal-panel';
import { Button } from '@/components/ui/button';
import BasePage from '@/layouts/page/base-page';
import { settings } from '@/routes';
import { index } from '@/routes/projects';

type Props = {
    name: string;
    path: string;
    terminalEnabled: boolean;
};

export default function Project({ name, path, terminalEnabled }: Props) {
    return (
        <BasePage
            title={name}
            description={path}
            actions={
                <Button variant="outline" size="sm" asChild>
                    <Link href={index()}>All projects</Link>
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

Project.layout = {
    breadcrumbs: [{ title: 'Projects', href: index() }],
};
