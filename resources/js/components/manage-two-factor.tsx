import { Form, Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import Section from '@/components/section';
import TwoFactorRecoveryCodes from '@/components/two-factor-recovery-codes';
import TwoFactorSetupModal from '@/components/two-factor-setup-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useTwoFactorAuth } from '@/hooks/use-two-factor-auth';
import { security } from '@/routes/settings';
import { disable, enable } from '@/routes/two-factor';

export type TwoFactorProps = {
    enabled: boolean;
    passwordConfirmed: boolean;
};

export default function ManageTwoFactor({
    enabled: twoFactorEnabled,
    passwordConfirmed,
}: TwoFactorProps) {
    const {
        qrCodeSvg,
        hasSetupData,
        manualSetupKey,
        clearSetupData,
        clearTwoFactorAuthData,
        fetchSetupData,
        recoveryCodesList,
        fetchRecoveryCodes,
        errors,
    } = useTwoFactorAuth();
    const [showSetupModal, setShowSetupModal] = useState<boolean>(false);
    const prevTwoFactorEnabled = useRef(twoFactorEnabled);

    useEffect(() => {
        if (prevTwoFactorEnabled.current && !twoFactorEnabled) {
            clearTwoFactorAuthData();
        }

        prevTwoFactorEnabled.current = twoFactorEnabled;
    }, [twoFactorEnabled, clearTwoFactorAuthData]);

    const primary = !passwordConfirmed ? (
        <Button asChild>
            <Link href={security()}>Confirm password to change</Link>
        </Button>
    ) : twoFactorEnabled ? (
        <Form {...disable.form()}>
            {({ processing }) => (
                <Button variant="destructive" disabled={processing}>
                    Turn off
                </Button>
            )}
        </Form>
    ) : hasSetupData ? (
        <Button onClick={() => setShowSetupModal(true)}>Continue setup</Button>
    ) : (
        <Form {...enable.form()} onSuccess={() => setShowSetupModal(true)}>
            {({ processing }) => <Button disabled={processing}>Turn on</Button>}
        </Form>
    );

    return (
        <>
            <Section
                title="Two-factor login"
                description="Ask for a Google Authenticator code at every login"
                action={
                    <Badge variant={twoFactorEnabled ? 'default' : 'secondary'}>
                        {twoFactorEnabled ? 'On' : 'Off'}
                    </Badge>
                }
                footer={primary}
            >
                {passwordConfirmed && twoFactorEnabled && (
                    <TwoFactorRecoveryCodes
                        recoveryCodesList={recoveryCodesList}
                        fetchRecoveryCodes={fetchRecoveryCodes}
                        errors={errors}
                    />
                )}
            </Section>

            <TwoFactorSetupModal
                isOpen={showSetupModal}
                onClose={() => setShowSetupModal(false)}
                requiresConfirmation
                twoFactorEnabled={twoFactorEnabled}
                qrCodeSvg={qrCodeSvg}
                manualSetupKey={manualSetupKey}
                clearSetupData={clearSetupData}
                fetchSetupData={fetchSetupData}
                errors={errors}
            />
        </>
    );
}
