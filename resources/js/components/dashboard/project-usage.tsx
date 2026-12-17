import Donut from '@/components/charts/donut';
import type { ProjectSize } from '@/components/dashboard/types';
import { formatBytes } from '@/lib/format';

const SHOWN = 5;

/** The disk space of the largest projects; the rest are added together. */
export default function ProjectUsage({
    projects,
}: {
    projects?: ProjectSize[];
}) {
    if (!projects) {
        return <div className="h-40 animate-pulse rounded-lg bg-muted" />;
    }

    if (projects.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">No projects yet.</p>
        );
    }

    const slices = projects.slice(0, SHOWN).map((project, index) => ({
        key: `${project.environment}/${project.name}`,
        label: project.name,
        value: project.bytes,
        color: `var(--viz-${index + 1})`,
    }));
    const rest = projects.slice(SHOWN);

    if (rest.length > 0) {
        slices.push({
            key: 'other',
            label: `${rest.length} more`,
            value: rest.reduce((all, { bytes }) => all + bytes, 0),
            color: 'var(--muted-foreground)',
        });
    }

    return (
        <Donut
            slices={slices}
            format={formatBytes}
            total={formatBytes(
                projects.reduce((all, { bytes }) => all + bytes, 0),
            )}
            caption="All projects"
        />
    );
}
