import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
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
                    <Button
                        variant={feature.enabled ? 'default' : 'outline'}
                        size="sm"
                        aria-pressed={feature.enabled}
                        onClick={() =>
                            router.put(
                                update(feature.key).url,
                                { enabled: !feature.enabled },
                                { preserveScroll: true },
                            )
                        }
                    >
                        {feature.enabled ? 'Enabled' : 'Disabled'}
                    </Button>
                </li>
            ))}
        </ul>
    );
}
