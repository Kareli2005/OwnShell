import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { useEffect, useRef, useState } from 'react';
import { token as tokenRoute } from '@/routes/terminal';

export type Status = 'connecting' | 'connected' | 'exited' | 'error';

type Message = {
    event: string;
    payload: { data?: string; message?: string; status?: string };
};

const RETRY_DELAY = 2000;

async function fetchToken(
    project: string,
): Promise<{ token: string; path: string }> {
    const cookie = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1];
    const response = await fetch(tokenRoute().url, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(cookie ?? ''),
        },
        body: JSON.stringify({ project }),
    });
    const body = (await response.json()) as {
        token?: string;
        path?: string;
        message?: string;
    };

    if (!response.ok || !body.token || !body.path) {
        throw new Error(body.message ?? 'Could not get a terminal token.');
    }

    return { token: body.token, path: body.path };
}

/** Connects an xterm.js screen to the shell of a project, reconnecting when needed. */
export function useTerminal(project: string, sessionId: string) {
    const container = useRef<HTMLDivElement>(null);
    const [status, setStatus] = useState<Status>('connecting');
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const terminal = new Terminal({
            cursorBlink: true,
            fontSize: 14,
            theme: { background: '#0a0a0a' },
        });
        const fit = new FitAddon();
        let socket: WebSocket | undefined;
        let retry: number | undefined;
        let finished = false;

        terminal.loadAddon(fit);
        terminal.open(container.current!);
        fit.fit();

        const send = (event: string, payload: object = {}) => {
            if (socket?.readyState === WebSocket.OPEN) {
                socket.send(
                    JSON.stringify({
                        event,
                        payload: { sessionId, ...payload },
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

            let access: { token: string; path: string };

            try {
                access = await fetchToken(project);
            } catch (reason) {
                if (!finished) {
                    fail((reason as Error).message);
                }

                return;
            }

            if (finished) {
                return;
            }

            const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
            socket = new WebSocket(
                `${scheme}://${window.location.host}${access.path}?token=${access.token}`,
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
    }, [project, sessionId, attempt]);

    const restart = () => {
        setError(null);
        setAttempt((value) => value + 1);
    };

    return { container, status, error, restart };
}
