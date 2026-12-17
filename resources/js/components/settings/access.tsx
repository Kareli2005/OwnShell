import { Form, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Field from '@/components/field';
import InputError from '@/components/input-error';
import Section from '@/components/section';
import Switch from '@/components/switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { currentPosition } from '@/lib/geolocation';
import type { Position } from '@/lib/geolocation';
import { ips as updateIps, location as updateLocation } from '@/routes/access';

export type AccessProps = {
    ips: string[];
    currentIp: string;
    location: { latitude: number; longitude: number; radius: number } | null;
};

function IpRules({ ips, currentIp }: Omit<AccessProps, 'location'>) {
    const [text, setText] = useState(ips.join('\n'));

    return (
        <Form {...updateIps.form()} options={{ preserveScroll: true }}>
            {({ processing, errors }) => (
                <Section
                    title="IP addresses"
                    description="Only these addresses can open OwnShell"
                    footer={
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    setText(
                                        `${text.trim()}\n${currentIp}`.trim(),
                                    )
                                }
                            >
                                Add mine
                            </Button>
                            <Button disabled={processing}>Save</Button>
                        </>
                    }
                >
                    <Field
                        id="ips"
                        label="Allowed addresses"
                        error={errors.ips}
                    >
                        <textarea
                            id="ips"
                            name="ips"
                            rows={4}
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                            placeholder="Empty means every address is allowed"
                            className="rounded-md border border-input bg-transparent px-3 py-2 font-mono text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        />
                        <p className="text-xs text-muted-foreground">
                            One address or range per line, such as
                            203.0.113.0/24. Your address is {currentIp}.
                        </p>
                    </Field>
                </Section>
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

    const locate = async (use: (position: Position) => void) => {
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
        <Section
            title="Location"
            description="Check the browser's location after each login"
            action={
                <Switch
                    checked={enabled}
                    label="Check location"
                    onChange={setEnabled}
                />
            }
            footer={
                (enabled || location) && (
                    <>
                        {enabled && (
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                    locate((position) => {
                                        setLatitude(String(position.latitude));
                                        setLongitude(
                                            String(position.longitude),
                                        );
                                    })
                                }
                            >
                                Use my location
                            </Button>
                        )}
                        <Button onClick={save} disabled={busy}>
                            Save
                        </Button>
                    </>
                )
            }
        >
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
                    <p className="text-xs text-muted-foreground">
                        A browser location can be faked, so use this together
                        with two-factor login. Computers without GPS can be off
                        by several kilometres.
                    </p>
                    <InputError
                        message={
                            problem ??
                            errors.latitude ??
                            errors.longitude ??
                            errors.radius
                        }
                    />
                </>
            )}
        </Section>
    );
}

export default function Access({ ips, currentIp, location }: AccessProps) {
    return (
        <>
            <IpRules ips={ips} currentIp={currentIp} />
            <LocationRule location={location} />
        </>
    );
}
