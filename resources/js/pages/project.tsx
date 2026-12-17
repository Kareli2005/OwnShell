import { Link, setLayoutProps } from '@inertiajs/react';
import { ArrowLeft, Code, Sparkles } from 'lucide-react';
import TerminalPanel from '@/components/terminal/terminal-panel';
import { Button } from '@/components/ui/button';
import BasePage from '@/layouts/page/base-page';
import { agent, ide, settings } from '@/routes';
import { index, show } from '@/routes/projects';

type Props = {
    projectName: string;
    environment: { id: number; name: string };
    path: string;
    terminalEnabled: boolean;
    agentReady: boolean;
};

export default function Project({
    projectName: name,
    environment,
    path,
    terminalEnabled,
    agentReady,
}: Props) {
    setLayoutProps({
        breadcrumbs: [
            { title: 'Projects', href: index() },
            { title: name, href: show([environment.id, name]) },
        ],
    });

    return (
        <BasePage
            title={`Projects / ${name}`}
            description={`${environment.name} · ${path}`}
            actions={
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild>
                        <Link href={index()}>
                            <ArrowLeft />
                            Back
                        </Link>
                    </Button>
                    {agentReady && (
                        <Button size="sm" asChild>
                            <a
                                href={agent([environment.id, name]).url}
                                target="_blank"
                                rel="noopener"
                            >
                                <Sparkles />
                                Agent mode
                            </a>
                        </Button>
                    )}
                    <Button size="sm" asChild>
                        <a
                            href={ide([environment.id, name]).url}
                            target="_blank"
                            rel="noopener"
                        >
                            <Code />
                            IDE mode
                        </a>
                    </Button>
                </div>
            }
        >
            {terminalEnabled ? (
                <TerminalPanel environment={environment.id} project={name} />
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
