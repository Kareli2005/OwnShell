import { useState } from 'react';
import { kindOf, text } from '@/components/agent/describe';
import Markdown from '@/components/agent/markdown';
import ToolDetails from '@/components/agent/tool-details';
import type { Answer, Item } from '@/components/agent/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Question = {
    question: string;
    multiSelect?: boolean;
    options: { label: string; description?: string }[];
};

type Props = {
    item: Item;
    root: string;
    onAnswer: (answer: Answer) => void;
};

const card =
    'space-y-4 rounded-xl border border-primary/40 bg-card p-4 text-sm shadow-sm';

/** Lets the agent's own questions be answered. */
function Questions({ item, onAnswer }: Omit<Props, 'root'>) {
    const questions = item.input!.questions as Question[];
    const [chosen, setChosen] = useState<Record<string, string[]>>({});
    const [typed, setTyped] = useState<Record<string, string>>({});
    const answers = Object.fromEntries(
        questions.map(({ question }) => [
            question,
            typed[question]?.trim() || (chosen[question] ?? []).join(', '),
        ]),
    );

    return (
        <div className={card}>
            {questions.map(({ question, options, multiSelect }) => (
                <div key={question} className="space-y-2">
                    <p className="font-medium">{question}</p>
                    <div className="flex flex-wrap gap-2">
                        {options.map(({ label, description }) => {
                            const picked = chosen[question] ?? [];
                            const active = picked.includes(label);

                            return (
                                <Button
                                    key={label}
                                    size="sm"
                                    variant={active ? 'default' : 'outline'}
                                    title={description}
                                    className="h-auto min-h-8 py-1.5 whitespace-normal pointer-coarse:min-h-11"
                                    onClick={() =>
                                        setChosen({
                                            ...chosen,
                                            [question]: !multiSelect
                                                ? [label]
                                                : active
                                                  ? picked.filter(
                                                        (one) => one !== label,
                                                    )
                                                  : [...picked, label],
                                        })
                                    }
                                >
                                    {label}
                                </Button>
                            );
                        })}
                    </div>
                    <Input
                        placeholder="Or type your own answer"
                        value={typed[question] ?? ''}
                        onChange={(event) =>
                            setTyped({
                                ...typed,
                                [question]: event.target.value,
                            })
                        }
                    />
                </div>
            ))}
            <div className="flex gap-2">
                <Button
                    size="sm"
                    className="pointer-coarse:h-11"
                    disabled={Object.values(answers).some((answer) => !answer)}
                    onClick={() => onAnswer({ allow: true, answers })}
                >
                    Answer
                </Button>
                <Button
                    size="sm"
                    className="pointer-coarse:h-11"
                    variant="ghost"
                    onClick={() => onAnswer({ allow: false })}
                >
                    Skip
                </Button>
            </div>
        </div>
    );
}

export default function PermissionCard({ item, root, onAnswer }: Props) {
    if (item.name === 'AskUserQuestion') {
        return <Questions item={item} onAnswer={onAnswer} />;
    }

    const plan = item.name === 'ExitPlanMode';
    const { icon: Icon, ask } = kindOf(item);

    return (
        <div className={card}>
            <p className="flex items-center gap-2 text-base font-medium">
                {!plan && <Icon className="size-4 shrink-0" />}
                {plan ? 'Start working on this plan?' : ask}
            </p>
            {plan ? (
                <div className="max-h-96 overflow-auto">
                    <Markdown text={text(item.input?.plan)} />
                </div>
            ) : (
                <ToolDetails item={item} root={root} />
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    size="sm"
                    className="pointer-coarse:h-11"
                    onClick={() => onAnswer({ allow: true })}
                >
                    {plan ? 'Start' : 'Allow'}
                </Button>
                {item.canAlways && !plan && (
                    <Button
                        size="sm"
                        variant="outline"
                        className="pointer-coarse:h-11"
                        onClick={() => onAnswer({ allow: true, always: true })}
                    >
                        Allow for this chat
                    </Button>
                )}
                <Button
                    size="sm"
                    className="pointer-coarse:h-11"
                    variant="ghost"
                    onClick={() => onAnswer({ allow: false })}
                >
                    {plan ? 'Keep planning' : 'Deny'}
                </Button>
            </div>
        </div>
    );
}
