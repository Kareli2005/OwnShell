import {
    Globe,
    Palette,
    ShieldCheck,
    ToggleRight,
    UserRound,
    Users as UsersIcon,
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
import Users from '@/components/settings/users';
import TabbedPage from '@/layouts/page/tabbed-page';
import { settings } from '@/routes';

type Props = {
    account: AccountProps;
    admin: boolean;
    needsTwoFactor: boolean;
    features: Feature[];
} & AuthenticationProps;

export default function Settings({
    account,
    admin,
    needsTwoFactor,
    features,
    twoFactor,
    access,
}: Props) {
    const adminTabs = [
        {
            id: 'users',
            title: 'Users',
            icon: UsersIcon,
            content: <Users />,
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
    ];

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
                        <>
                            {needsTwoFactor && (
                                <p className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
                                    You are an admin, so two-factor login is
                                    required. Turn it on below to unlock the
                                    rest of OwnShell.
                                </p>
                            )}
                            <Authentication
                                twoFactor={twoFactor}
                                access={access}
                            />
                        </>
                    ),
                },
                ...(admin ? adminTabs : []),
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
