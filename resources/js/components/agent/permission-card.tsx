import { useState } from 'react';
import { details } from '@/components/agent/describe';
import type { Answer, Item } from '@/components/agent/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Question = {
    question: string;
    multiSelect?: boolean;
    options: { label: string; description?: string }[];
};

type Props = { item: Item; onAnswer: (answer: Answer) => void };

/** Lets the agent's own questions be answered. */
function Questions({ item, onAnswer }: Props) {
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
        <div className="space-y-4 rounded-xl border border-primary/40 p-4 text-sm">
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
                    disabled={Object.values(answers).some((answer) => !answer)}
                    onClick={() => onAnswer({ allow: true, answers })}
                >
                    Answer
                </Button>
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onAnswer({ allow: false })}
                >
                    Skip
                </Button>
            </div>
        </div>
    );
}

export default function PermissionCard({ item, onAnswer }: Props) {
    if (item.name === 'AskUserQuestion') {
        return <Questions item={item} onAnswer={onAnswer} />;
    }

    const plan = item.name === 'ExitPlanMode';

    return (
        <div className="space-y-3 rounded-xl border border-primary/40 p-4 text-sm">
            <p className="font-medium">
                {plan ? 'Start working on this plan?' : `Allow ${item.name}?`}
            </p>
            <pre className="max-h-72 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs break-words whitespace-pre-wrap">
                {details(item)}
            </pre>
            <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => onAnswer({ allow: true })}>
                    {plan ? 'Start' : 'Allow'}
                </Button>
                {item.canAlways && !plan && (
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onAnswer({ allow: true, always: true })}
                    >
                        Allow for this chat
                    </Button>
                )}
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onAnswer({ allow: false })}
                >
                    {plan ? 'Keep planning' : 'Deny'}
                </Button>
            </div>
        </div>
    );
}
