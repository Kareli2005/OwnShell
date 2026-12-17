import { Form, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Field from '@/components/field';
import InputError from '@/components/input-error';
import Group from '@/components/settings/group';
import Switch from '@/components/switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { currentPosition } from '@/lib/geolocation';
import { ips as updateIps, location as updateLocation } from '@/routes/access';

export type AccessProps = {
    ips: string[];
    currentIp: string;
    location: { latitude: number; longitude: number; radius: number } | null;
};

function IpRules({ ips, currentIp }: Omit<AccessProps, 'location'>) {
    const [text, setText] = useState(ips.join('\n'));

    return (
        <Form
            {...updateIps.form()}
            options={{ preserveScroll: true }}
            className="space-y-4"
        >
            {({ processing, errors }) => (
                <>
                    <Field
                        id="ips"
                        label="Allowed IP addresses"
                        error={errors.ips}
                    >
                        <textarea
                            id="ips"
                            name="ips"
                            rows={4}
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                            placeholder="Empty means every address is allowed"
                            className="rounded-md border bg-transparent px-3 py-2 font-mono text-sm shadow-xs"
                        />
                    </Field>
                    <p className="text-sm text-muted-foreground">
                        One address or range per line, such as 203.0.113.0/24.
                        Your address is {currentIp}.
                    </p>
                    <div className="flex gap-2">
                        <Button disabled={processing}>Save addresses</Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                setText(`${text.trim()}\n${currentIp}`.trim())
                            }
                        >
                            Add mine
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}

function LocationRule({ location }: Pick<AccessProps, 'location'>) {
    const { errors } = usePage().props;
    const [enabled, setEnabled] = useState(location !== null);
    const [latitude, setLatitude] = useState(String(location?.latitude ?? ''));
    const [longitude, setLongitude] = useState(
        String(location?.longitude ?? ''),
    );
    const [radius, setRadius] = useState(String(location?.radius ?? ''));
    const [problem, setProblem] = useState<string>();
    const [busy, setBusy] = useState(false);

    const locate = async (use: (position: object) => void) => {
        setBusy(true);
        setProblem(undefined);

        try {
            use(await currentPosition());
        } catch (error) {
            setProblem((error as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const save = () => {
        const submit = (data: object) =>
            router.put(updateLocation().url, data as Record<string, never>, {
                preserveScroll: true,
            });

        if (!enabled) {
            submit({ enabled });

            return;
        }

        void locate((current) =>
            submit({ enabled, latitude, longitude, radius, current }),
        );
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <p className="font-medium">Check location</p>
                    <p className="text-sm text-muted-foreground">
                        Ask for the browser&apos;s location after each login.
                    </p>
                </div>
                <Switch
                    checked={enabled}
                    label="Check location"
                    onChange={setEnabled}
                />
            </div>

            {enabled && (
                <>
                    <Field id="latitude" label="Latitude">
                        <Input
                            id="latitude"
                            value={latitude}
                            onChange={(event) =>
                                setLatitude(event.target.value)
                            }
                        />
                    </Field>
                    <Field id="longitude" label="Longitude">
                        <Input
                            id="longitude"
                            value={longitude}
                            onChange={(event) =>
                                setLongitude(event.target.value)
                            }
                        />
                    </Field>
                    <Field id="radius" label="Allowed distance in metres">
                        <Input
                            id="radius"
                            type="number"
                            min={100}
                            placeholder="1000"
                            value={radius}
                            onChange={(event) => setRadius(event.target.value)}
                        />
                    </Field>
                    <p className="text-sm text-muted-foreground">
                        A browser location can be faked, so use this together
                        with two-factor login. Computers without GPS can be off
                        by several kilometres.
                    </p>
                </>
            )}

            <InputError
                message={
                    problem ??
                    errors.latitude ??
                    errors.longitude ??
                    errors.radius
                }
            />

            <div className="flex gap-2">
                <Button onClick={save} disabled={busy}>
                    Save location
                </Button>
                {enabled && (
                    <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                            locate((position) => {
                                const current = position as {
                                    latitude: number;
                                    longitude: number;
                                };
                                setLatitude(String(current.latitude));
                                setLongitude(String(current.longitude));
                            })
                        }
                    >
                        Use my location
                    </Button>
                )}
            </div>
        </div>
    );
}

export default function Access({ ips, currentIp, location }: AccessProps) {
    return (
        <>
            <Group
                title="IP addresses"
                description="Only these addresses can open OwnShell"
            >
                <IpRules ips={ips} currentIp={currentIp} />
            </Group>
            <Group
                title="Location"
                description="Only allow logins from one area"
            >
                <LocationRule location={location} />
            </Group>
        </>
    );
}
