import { router } from '@inertiajs/react';
import Switch from '@/components/settings/switch';
import { features as update } from '@/routes/settings';

export type Feature = {
    key: string;
    name: string;
    description: string;
    enabled: boolean;
};

export default function Features({ features }: { features: Feature[] }) {
    return (
        <ul className="divide-y">
            {features.map((feature) => (
                <li
                    key={feature.key}
                    className="flex items-center justify-between gap-4 py-3"
                >
                    <div>
                        <p className="font-medium">{feature.name}</p>
                        <p className="text-sm text-muted-foreground">
                            {feature.description}
                        </p>
                    </div>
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
                </li>
            ))}
        </ul>
    );
}
