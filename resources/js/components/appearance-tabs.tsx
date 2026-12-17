import { Monitor, Moon, Sun } from 'lucide-react';
import SegmentedControl from '@/components/segmented-control';
import { useAppearance } from '@/hooks/use-appearance';

export default function AppearanceTabs() {
    const { appearance, updateAppearance } = useAppearance();

    return (
        <SegmentedControl
            value={appearance}
            onChange={updateAppearance}
            options={[
                { value: 'light', label: 'Light', icon: Sun },
                { value: 'dark', label: 'Dark', icon: Moon },
                { value: 'system', label: 'System', icon: Monitor },
            ]}
        />
    );
}
