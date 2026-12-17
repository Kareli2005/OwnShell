import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useEffect, useRef, useState } from 'react';
import { useDark } from '@/hooks/use-dark';
import { token as tokenRoute } from '@/routes/terminal';

export type Status = 'connecting' | 'connected' | 'exited' | 'error';

type Message = {
    event: string;
    payload: { data?: string; message?: string; status?: string };
};

const RETRY_DELAY = 2000;

const themes = {
    dark: { background: '#0a0a0a' },
    light: {
        background: '#ffffff',
        foreground: '#171717',
        cursor: '#171717',
        cursorAccent: '#ffffff',
        selectionBackground: '#bfdbfe',
    },
};

async function fetchToken(
    environment: number,
    project: string,
): Promise<string> {
    const cookie = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1];
    const response = await fetch(tokenRoute().url, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(cookie ?? ''),
        },
        body: JSON.stringify({ environment, project }),
    });
    const body = (await response.json()) as {
        token?: string;
        message?: string;
    };

    if (!response.ok || !body.token) {
        throw new Error(body.message ?? 'Could not get a terminal token.');
    }

    return body.token;
}

/** Connects an xterm.js screen to the shell of a project, reconnecting when needed. */
export function useTerminal(environment: number, project: string) {
    const container = useRef<HTMLDivElement>(null);
    const [status, setStatus] = useState<Status>('connecting');
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const screen = useRef<Terminal>(null);
    const dark = useDark();

    useEffect(() => {
        const terminal = new Terminal({
            cursorBlink: true,
            fontSize: 14,
            minimumContrastRatio: 4.5,
        });
        const fit = new FitAddon();
        let socket: WebSocket | undefined;
        let retry: number | undefined;
        let finished = false;

        screen.current = terminal;
        terminal.loadAddon(fit);
        terminal.open(container.current!);
        fit.fit();

        const send = (event: string, payload: object = {}) => {
            if (socket?.readyState === WebSocket.OPEN) {
                socket.send(
                    JSON.stringify({
                        event,
                        payload: { sessionId: 'main', ...payload },
                    }),
                );
            }
        };
        const size = () => ({ cols: terminal.cols, rows: terminal.rows });

        const fail = (message: string) => {
            finished = true;
            setError(message);
            setStatus('error');
        };

        const connect = async () => {
            setStatus('connecting');

            let token: string;

            try {
                token = await fetchToken(environment, project);
            } catch (reason) {
                if (finished) {
                    return;
                }

                if (reason instanceof TypeError) {
                    retry = window.setTimeout(
                        () => void connect(),
                        RETRY_DELAY,
                    );
                } else {
                    fail((reason as Error).message);
                }

                return;
            }

            if (finished) {
                return;
            }

            const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
            socket = new WebSocket(
                `${scheme}://${window.location.host}/terminal/ws?token=${token}`,
            );

            socket.onopen = () => {
                terminal.reset();
                send('terminal:attach', size());
                send('terminal:resize', size());
                terminal.focus();
            };

            socket.onmessage = ({ data }) => {
                const { event, payload } = JSON.parse(String(data)) as Message;

                if (event === 'terminal:output') {
                    terminal.write(payload.data ?? '');
                } else if (event === 'terminal:error') {
                    fail(payload.message ?? 'The terminal failed.');
                } else if (payload.status === 'exited') {
                    finished = true;
                    setStatus('exited');
                } else {
                    setError(null);
                    setStatus('connected');
                }
            };

            socket.onclose = () => {
                if (!finished) {
                    setStatus('connecting');
                    retry = window.setTimeout(
                        () => void connect(),
                        RETRY_DELAY,
                    );
                }
            };
        };

        const input = terminal.onData((data) =>
            send('terminal:input', { data }),
        );
        const resize = terminal.onResize(() => send('terminal:resize', size()));
        const observer = new ResizeObserver(() => fit.fit());

        observer.observe(container.current!);
        void connect();

        return () => {
            finished = true;
            window.clearTimeout(retry);
            observer.disconnect();
            input.dispose();
            resize.dispose();
            socket?.close();
            terminal.dispose();
        };
    }, [environment, project, attempt]);

    useEffect(() => {
        if (screen.current) {
            screen.current.options.theme = themes[dark ? 'dark' : 'light'];
        }
    }, [dark, environment, project, attempt]);

    const restart = () => {
        setError(null);
        setAttempt((value) => value + 1);
    };

    return { container, status, error, restart };
}
