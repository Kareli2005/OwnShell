import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { currentPosition } from '@/lib/geolocation';
import { logout } from '@/routes';
import { store } from '@/routes/location';

export default function Location() {
    const { errors } = usePage().props;
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<string>();

    const check = async () => {
        setBusy(true);
        setProblem(undefined);

        try {
            router.post(store().url, await currentPosition(), {
                onFinish: () => setBusy(false),
            });
        } catch (error) {
            setProblem((error as Error).message);
            setBusy(false);
        }
    };

    return (
        <>
            <Head title="Confirm location" />
            <div className="grid gap-4">
                <Button onClick={check} disabled={busy}>
                    {busy && <Spinner />}
                    Share my location
                </Button>
                <InputError message={problem ?? errors.latitude} />
                <Button variant="ghost" asChild>
                    <Link href={logout()} as="button">
                        Log out
                    </Link>
                </Button>
            </div>
        </>
    );
}

Location.layout = {
    title: 'Confirm your location',
    description: 'OwnShell can only be used from an allowed area',
};
