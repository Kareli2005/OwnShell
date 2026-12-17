import { router } from '@inertiajs/react';
import Section from '@/components/section';
import Switch from '@/components/switch';
import { features as update } from '@/routes/settings';

export type Feature = {
    key: string;
    name: string;
    description: string;
    enabled: boolean;
};

export default function Features({ features }: { features: Feature[] }) {
    return features.map((feature) => (
        <Section
            key={feature.key}
            title={feature.name}
            description={feature.description}
            action={
                <Switch
                    checked={feature.enabled}
                    label={feature.name}
                    onChange={(enabled) =>
                        router.put(
                            update(feature.key).url,
                            { enabled },
                            { preserveScroll: true },
                        )
                    }
                />
            }
        />
    ));
}
