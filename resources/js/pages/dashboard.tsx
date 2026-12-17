import { usePoll } from '@inertiajs/react';
import { Cpu, HardDrive, MemoryStick, Timer } from 'lucide-react';
import Donut from '@/components/charts/donut';
import LineChart from '@/components/charts/line-chart';
import Meter from '@/components/charts/meter';
import ProjectUsage from '@/components/dashboard/project-usage';
import Stat from '@/components/dashboard/stat';
import type { ProjectSize, Stats } from '@/components/dashboard/types';
import Section from '@/components/section';
import BasePage from '@/layouts/page/base-page';
import { formatBytes, formatDuration } from '@/lib/format';
import { dashboard } from '@/routes';

const POLL_INTERVAL = 5000;

const percent = (value: number) => `${Math.round(value)}%`;
const speed = (value: number) => `${formatBytes(value)}/s`;

type Props = {
    system: { stats: Stats | null; error: string | null };
    projects?: ProjectSize[];
};

export default function Dashboard({ system, projects }: Props) {
    usePoll(POLL_INTERVAL, { only: ['system'] });

    const { stats, error } = system;

    if (!stats) {
        return (
            <BasePage title="Dashboard">
                <p className="text-sm text-destructive">{error}</p>
            </BasePage>
        );
    }

    const { memory, disk, history, cores, load } = stats;
    const times = history.map(({ time }) => time);
    const cpu = history.at(-1)?.cpu ?? 0;

    return (
        <BasePage
            title="Dashboard"
            description={`How ${stats.hostname} is doing`}
        >
            <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Stat
                        icon={Cpu}
                        label="CPU"
                        value={percent(cpu)}
                        detail={`${cores.length} cores, load ${load[0].toFixed(2)}`}
                    />
                    <Stat
                        icon={MemoryStick}
                        label="Memory"
                        value={percent((memory.used / memory.total) * 100)}
                        detail={`${formatBytes(memory.used)} of ${formatBytes(memory.total)}`}
                    />
                    <Stat
                        icon={HardDrive}
                        label="Disk"
                        value={percent((disk.used / disk.total) * 100)}
                        detail={`${formatBytes(disk.free)} free`}
                    />
                    <Stat
                        icon={Timer}
                        label="Uptime"
                        value={formatDuration(stats.uptime)}
                        detail={`Since ${new Date((times.at(-1) ?? 0) - stats.uptime * 1000).toLocaleDateString()}`}
                    />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Section
                        title="Disk space"
                        description={`${formatBytes(disk.total)} in total`}
                    >
                        <Donut
                            slices={[
                                {
                                    key: 'used',
                                    label: 'Used',
                                    value: disk.used,
                                    color: 'var(--viz-1)',
                                },
                                {
                                    key: 'free',
                                    label: 'Free',
                                    value: disk.free,
                                    color: 'var(--border)',
                                    empty: true,
                                },
                            ]}
                            format={formatBytes}
                            total={percent((disk.used / disk.total) * 100)}
                            caption="Used"
                        />
                    </Section>
                    <Section
                        title="Project sizes"
                        description="Disk space each project takes"
                    >
                        <ProjectUsage projects={projects} />
                    </Section>
                    <Section title="CPU" description="The last ten minutes">
                        <LineChart
                            times={times}
                            max={100}
                            format={percent}
                            series={[
                                {
                                    key: 'cpu',
                                    label: 'Usage',
                                    color: 'var(--viz-1)',
                                    values: history.map((s) => s.cpu),
                                },
                            ]}
                        />
                    </Section>
                    <Section title="Memory" description="The last ten minutes">
                        <LineChart
                            times={times}
                            max={100}
                            format={percent}
                            series={[
                                {
                                    key: 'memory',
                                    label: 'Usage',
                                    color: 'var(--viz-1)',
                                    values: history.map((s) => s.memory),
                                },
                            ]}
                        />
                    </Section>
                    <Section title="Network" description="Traffic per second">
                        <LineChart
                            times={times}
                            format={speed}
                            series={[
                                {
                                    key: 'received',
                                    label: 'Received',
                                    color: 'var(--viz-1)',
                                    values: history.map((s) => s.received),
                                },
                                {
                                    key: 'sent',
                                    label: 'Sent',
                                    color: 'var(--viz-2)',
                                    values: history.map((s) => s.sent),
                                },
                            ]}
                        />
                    </Section>
                    <Section title="Cores" description="Usage right now">
                        <div className="space-y-2">
                            {cores.map((value, index) => (
                                <Meter
                                    key={index}
                                    label={`Core ${index + 1}`}
                                    percent={value}
                                    value={percent(value)}
                                />
                            ))}
                            <Meter
                                label="Swap"
                                percent={
                                    (memory.swapUsed /
                                        (memory.swapTotal || 1)) *
                                    100
                                }
                                value={
                                    memory.swapTotal
                                        ? formatBytes(memory.swapUsed)
                                        : 'none'
                                }
                            />
                        </div>
                    </Section>
                </div>
            </div>
        </BasePage>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
