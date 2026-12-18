import ManageTwoFactor from '@/components/manage-two-factor';
import type { TwoFactorProps } from '@/components/manage-two-factor';
import Access from '@/components/settings/access';
import type { AccessProps } from '@/components/settings/access';

export type AuthenticationProps = {
    twoFactor: TwoFactorProps;
    access: AccessProps | null;
};

export default function Authentication({
    twoFactor,
    access,
}: AuthenticationProps) {
    return (
        <>
            <ManageTwoFactor {...twoFactor} />
            {access && <Access {...access} />}
        </>
    );
}
