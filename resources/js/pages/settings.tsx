import {
    MapPinCheck,
    Palette,
    ShieldCheck,
    ToggleRight,
    UserRound,
} from 'lucide-react';
import AppearanceTabs from '@/components/appearance-tabs';
import ManageTwoFactor from '@/components/manage-two-factor';
import type { TwoFactorProps } from '@/components/manage-two-factor';
import Access from '@/components/settings/access';
import type { AccessProps } from '@/components/settings/access';
import Account from '@/components/settings/account';
import type { AccountProps } from '@/components/settings/account';
import Features from '@/components/settings/features';
import type { Feature } from '@/components/settings/features';
import TabbedPage from '@/layouts/page/tabbed-page';
import { settings } from '@/routes';

type Props = {
    account: AccountProps;
    features: Feature[];
    twoFactor: TwoFactorProps;
    access: AccessProps;
};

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
                    id: 'security',
                    title: 'Two-factor login',
                    description: 'Google Authenticator codes at login',
                    icon: ShieldCheck,
                    content: <ManageTwoFactor {...twoFactor} />,
                },
                {
                    id: 'access',
                    title: 'Access',
                    description: 'Which addresses and places may be used',
                    icon: MapPinCheck,
                    content: <Access {...access} />,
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
