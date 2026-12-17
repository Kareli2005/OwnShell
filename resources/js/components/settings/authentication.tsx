import ManageTwoFactor from '@/components/manage-two-factor';
import type { TwoFactorProps } from '@/components/manage-two-factor';
import Access from '@/components/settings/access';
import type { AccessProps } from '@/components/settings/access';
import Group from '@/components/settings/group';

export type AuthenticationProps = {
    twoFactor: TwoFactorProps;
    access: AccessProps;
};

export default function Authentication({
    twoFactor,
    access,
}: AuthenticationProps) {
    return (
        <div className="max-w-md space-y-12">
            <Group
                title="Two-factor login"
                description="Ask for a Google Authenticator code at every login"
            >
                <ManageTwoFactor {...twoFactor} />
            </Group>
            <Access {...access} />
        </div>
    );
}
