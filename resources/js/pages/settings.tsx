import {
    Folder,
    Palette,
    SquareTerminal,
    ToggleRight,
    UserRound,
} from 'lucide-react';
import AppearanceTabs from '@/components/appearance-tabs';
import Account from '@/components/settings/account';
import type { AccountProps } from '@/components/settings/account';
import Features from '@/components/settings/features';
import type { Feature } from '@/components/settings/features';
import ProjectsFolder from '@/components/settings/projects-folder';
import type { FolderProps } from '@/components/settings/projects-folder';
import TerminalSettings from '@/components/settings/terminal';
import type { TerminalProps } from '@/components/settings/terminal';
import TabbedPage from '@/layouts/page/tabbed-page';
import { settings } from '@/routes';

type Props = {
    account: AccountProps;
    folder: FolderProps;
    features: Feature[];
    terminal: TerminalProps;
};

export default function Settings({
    account,
    folder,
    features,
    terminal,
}: Props) {
    return (
        <TabbedPage
            title="Settings"
            description="Everything about your workspace in one place"
            tabs={[
                {
                    id: 'projects',
                    title: 'Projects folder',
                    description: 'The folder that holds your projects',
                    icon: Folder,
                    content: <ProjectsFolder {...folder} />,
                },
                {
                    id: 'terminal',
                    title: 'Terminal',
                    description: 'Where your project shells run',
                    icon: SquareTerminal,
                    content: <TerminalSettings {...terminal} />,
                },
                {
                    id: 'features',
                    title: 'Features',
                    description: 'Turn parts of OwnShell on or off',
                    icon: ToggleRight,
                    content: <Features features={features} />,
                },
                {
                    id: 'account',
                    title: 'Account',
                    description: 'Your name, username and password',
                    icon: UserRound,
                    content: <Account {...account} />,
                },
                {
                    id: 'appearance',
                    title: 'Appearance',
                    description: 'How OwnShell looks in this browser',
                    icon: Palette,
                    content: <AppearanceTabs />,
                },
            ]}
        />
    );
}

Settings.layout = {
    breadcrumbs: [{ title: 'Settings', href: settings() }],
};
