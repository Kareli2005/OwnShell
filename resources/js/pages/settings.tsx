import { Palette, ToggleRight, UserRound } from 'lucide-react';
import AppearanceTabs from '@/components/appearance-tabs';
import Account from '@/components/settings/account';
import type { AccountProps } from '@/components/settings/account';
import Features from '@/components/settings/features';
import type { Feature } from '@/components/settings/features';
import TabbedPage from '@/layouts/page/tabbed-page';
import { settings } from '@/routes';

type Props = {
    account: AccountProps;
    features: Feature[];
};

export default function Settings({ account, features }: Props) {
    return (
        <TabbedPage
            title="Settings"
            description="Everything about your workspace in one place"
            tabs={[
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
