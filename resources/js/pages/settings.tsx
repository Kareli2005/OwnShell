import {
    Globe,
    Palette,
    ShieldCheck,
    ToggleRight,
    UserRound,
} from 'lucide-react';
import AppearanceTabs from '@/components/appearance-tabs';
import Section from '@/components/section';
import Account from '@/components/settings/account';
import type { AccountProps } from '@/components/settings/account';
import Authentication from '@/components/settings/authentication';
import type { AuthenticationProps } from '@/components/settings/authentication';
import Features from '@/components/settings/features';
import Network from '@/components/settings/network';
import type { Feature } from '@/components/settings/features';
import TabbedPage from '@/layouts/page/tabbed-page';
import { settings } from '@/routes';

type Props = {
    account: AccountProps;
    features: Feature[];
} & AuthenticationProps;

export default function Settings({
    account,
    features,
    twoFactor,
    access,
}: Props) {
    return (
        <TabbedPage
            title="Settings"
            description="Everything about your workspace in one place"
            tabs={[
                {
                    id: 'authentication',
                    title: 'Authentication',
                    icon: ShieldCheck,
                    content: (
                        <Authentication twoFactor={twoFactor} access={access} />
                    ),
                },
                {
                    id: 'network',
                    title: 'Network',
                    icon: Globe,
                    content: <Network />,
                },
                {
                    id: 'features',
                    title: 'Features',
                    icon: ToggleRight,
                    content: <Features features={features} />,
                },
                {
                    id: 'account',
                    title: 'Account',
                    icon: UserRound,
                    content: <Account {...account} />,
                },
                {
                    id: 'appearance',
                    title: 'Appearance',
                    icon: Palette,
                    content: (
                        <Section
                            title="Theme"
                            description="Applies to this browser only"
                            action={<AppearanceTabs />}
                        />
                    ),
                },
            ]}
        />
    );
}

Settings.layout = {
    breadcrumbs: [{ title: 'Settings', href: settings() }],
};
