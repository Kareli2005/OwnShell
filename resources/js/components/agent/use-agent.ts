import { useCallback, useEffect, useRef, useState } from 'react';
import type {
    Answer,
    Item,
    Mode,
    Model,
    Usage,
} from '@/components/agent/types';
import { api } from '@/lib/api';
import { token as tokenRoute } from '@/routes/agent';

type State = {
    running: boolean;
    mode: Mode;
    model: string;
    effort: string;
    answering: string | null;
    models: Model[];
};

type Message = {
    event: string;
    payload: State & {
        chatId: string;
        type?: 'item' | 'delta' | 'state' | 'usage';
        usage?: Usage;
        item?: Item;
        items?: Item[];
        id?: string;
        text?: string;
        message?: string;
    };
};

const RETRY_DELAY = 2000;
const INITIAL: State = {
    running: false,
    mode: 'default',
    model: '',
    effort: '',
    answering: null,
    models: [],
};

const STORAGE_KEY = 'ownshell.agent.choices';
const MODES: Mode[] = ['default', 'acceptEdits', 'plan', 'auto'];

type Choices = { mode: Mode; model: string; effort: string };

/** Read the mode, model and effort chosen before, on this browser. */
function remembered(): Choices {
    try {
        const saved = JSON.parse(
            window.localStorage.getItem(STORAGE_KEY) ?? '{}',
        ) as Partial<Choices>;

        return {
            mode: MODES.includes(saved.mode as Mode)
                ? (saved.mode as Mode)
                : INITIAL.mode,
            model: typeof saved.model === 'string' ? saved.model : '',
            effort: typeof saved.effort === 'string' ? saved.effort : '',
        };
    } catch {
        return { mode: INITIAL.mode, model: '', effort: '' };
    }
}

const remember = (choices: Choices) => {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choices));
    } catch {
        // Private browsing can refuse storage; the choices then last for the page only.
    }
};

const upsert = (items: Item[], item: Item) =>
    items.some(({ id }) => id === item.id)
        ? items.map((other) => (other.id === item.id ? item : other))
        : [...items, item];

/** Follows one conversation over the socket, reconnecting when needed. */
export function useAgent(project: [number, string], chatId: string) {
    const [environment, name] = project;
    const [items, setItems] = useState<Item[]>([]);
    const [state, setState] = useState<State>(INITIAL);
    const [usage, setUsage] = useState<Usage | null>(null);
    const [ready, setReady] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const socket = useRef<WebSocket>(null);
    const queuedMode = useRef<Mode>(null);
    const wanted = useRef<Choices>(null as unknown as Choices);

    if (wanted.current === null) {
        wanted.current = remembered();
    }

    const send = useCallback(
        (event: string, payload: object = {}) => {
            if (socket.current?.readyState === WebSocket.OPEN) {
                socket.current.send(
                    JSON.stringify({ event, payload: { chatId, ...payload } }),
                );
            }
        },
        [chatId],
    );

    useEffect(() => {
        let retry: number | undefined;
        let finished = false;

        const connect = async () => {
            let token: string;

            try {
                token = await api<string>(tokenRoute([environment, name]));
            } catch (reason) {
                if (!finished) {
                    setError((reason as Error).message);
                    retry = window.setTimeout(
                        () => void connect(),
                        RETRY_DELAY * 5,
                    );
                }

                return;
            }

            if (finished) {
                return;
            }

            const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
            const connection = new WebSocket(
                `${scheme}://${window.location.host}/terminal/ws?token=${token}`,
            );
            socket.current = connection;
            connection.onopen = () => send('agent:attach');

            let fresh = false;
            let applied = false;

            const restore = (current: State) => {
                if (!fresh || applied) {
                    return;
                }

                const choices = wanted.current;

                if (choices.model === '' && choices.effort === '') {
                    applied = true;

                    return;
                }

                if (current.models.length === 0) {
                    return;
                }

                applied = true;

                const known = current.models.find(
                    ({ value }) => value === choices.model,
                );
                const active = current.models.find(
                    ({ value, resolved }) =>
                        value === current.model || resolved === current.model,
                );

                if (
                    choices.model !== current.model &&
                    (choices.model === '' || known)
                ) {
                    send('agent:model', { model: choices.model });
                }

                if (
                    choices.effort !== current.effort &&
                    (choices.effort === '' ||
                        (known ?? active)?.efforts.includes(choices.effort))
                ) {
                    send('agent:effort', { effort: choices.effort });
                }
            };

            connection.onmessage = ({ data }) => {
                const { event, payload } = JSON.parse(String(data)) as Message;

                if (finished || payload.chatId !== chatId) {
                    return;
                }

                const { running, mode, model, effort, answering, models } =
                    payload;
                const next = {
                    running,
                    mode,
                    model,
                    effort: effort ?? '',
                    answering: answering ?? null,
                    models: models ?? [],
                };

                if (event === 'agent:snapshot') {
                    const wantedMode =
                        payload.items!.length === 0
                            ? wanted.current.mode
                            : (queuedMode.current ?? mode);

                    queuedMode.current = null;
                    setItems(payload.items!);
                    setState({ ...next, mode: wantedMode });
                    setUsage(payload.usage ?? null);
                    setError(null);
                    setReady(true);

                    if (wantedMode !== mode) {
                        send('agent:mode', { mode: wantedMode });
                    }

                    fresh = payload.items!.length === 0;
                    applied = false;
                    restore(next);
                } else if (event === 'agent:error') {
                    setError(payload.message ?? 'The agent failed.');
                } else if (payload.type === 'item') {
                    setItems((list) => upsert(list, payload.item!));
                } else if (payload.type === 'delta') {
                    setItems((list) =>
                        list.map((item) =>
                            item.id === payload.id
                                ? { ...item, text: item.text + payload.text! }
                                : item,
                        ),
                    );
                } else if (payload.type === 'usage') {
                    setUsage(payload.usage!);
                } else {
                    setState(next);
                    restore(next);
                }
            };

            connection.onclose = () => {
                if (!finished) {
                    setReady(false);
                    retry = window.setTimeout(
                        () => void connect(),
                        RETRY_DELAY,
                    );
                }
            };
        };

        queuedMode.current = null;
        setItems([]);
        setReady(false);
        setError(null);
        setState((current) => ({
            ...current,
            running: false,
            answering: null,
        }));
        setUsage((current) => current && { ...current, context: null });
        void connect();

        return () => {
            finished = true;
            window.clearTimeout(retry);
            socket.current?.close();
        };
    }, [environment, name, chatId, send]);

    return {
        items,
        ...state,
        usage,
        ready,
        error,
        submit: (text: string, files: string[]) =>
            send('agent:send', { text, files }),
        stop: () => send('agent:interrupt'),
        setMode: (mode: Mode) => {
            wanted.current.mode = mode;
            remember(wanted.current);
            queuedMode.current = ready ? null : mode;
            setError(null);
            setState((current) => ({ ...current, mode }));
            send('agent:mode', { mode });
        },
        setModel: (model: string) => {
            wanted.current.model = model;
            remember(wanted.current);
            send('agent:model', { model });
        },
        setEffort: (effort: string) => {
            wanted.current.effort = effort;
            remember(wanted.current);
            send('agent:effort', { effort });
        },
        answer: (requestId: string, answer: Answer) =>
            send('agent:answer', { requestId, ...answer }),
    };
}
