import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { agent, ide } from '@/routes';

export type ProjectGroup = { id: number; name: string; projects: string[] };

type Props = {
    className?: string;
    project: [number, string];
    groups?: ProjectGroup[];
    mode: 'ide' | 'agent';
};

/** Switch to another project while staying in the current mode. */
export default function ProjectSwitcher({
    project,
    groups,
    mode,
    className,
}: Props) {
    const [environment, name] = project;
    const route = mode === 'ide' ? ide : agent;
    const current = `${environment}/${name}`;

    function change(value: string) {
        const [id, ...rest] = value.split('/');

        window.location.href = route([Number(id), rest.join('/')]).url;
    }

    return (
        <Select value={current} onValueChange={change}>
            <SelectTrigger
                size="sm"
                aria-label="Switch project"
                className={cn(
                    'min-w-0 max-w-48 gap-1 pointer-coarse:h-10',
                    className,
                )}
            >
                <SelectValue>{name}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {(groups ?? []).map((group) => (
                    <SelectGroup key={group.id}>
                        <SelectLabel>{group.name}</SelectLabel>
                        {group.projects.map((item) => (
                            <SelectItem
                                key={item}
                                value={`${group.id}/${item}`}
                            >
                                {item}
                            </SelectItem>
                        ))}
                    </SelectGroup>
                ))}
                {!groups && <SelectItem value={current}>{name}</SelectItem>}
            </SelectContent>
        </Select>
    );
}
