import type { WebSocket } from 'ws';
import type { AgentManager, Chat, ChatListener, Mode } from './agent.ts';
import type { TokenClaims } from './tokenValidator.ts';

/** Serves one browser connection to the conversations of a project. */
export function handleAgent(socket: WebSocket, claims: TokenClaims, manager: AgentManager): void {
    const attached = new Map<string, { chat: Chat; listener: ChatListener }>();
    const send = (event: string, payload: object) => socket.send(JSON.stringify({ event, payload }));
    const heartbeat = setInterval(() => socket.ping(), 30_000);
    const keyOf = (chatId: string) => JSON.stringify([claims.sub, claims.container ?? null, claims.cwd, chatId]);

    socket.on('message', (raw) => {
        let chatId = '';

        const report = (error: unknown) => send('agent:error', { chatId, message: (error as Error).message });

        try {
            const { event, payload } = JSON.parse(raw.toString());
            chatId = String(payload.chatId);
            const key = keyOf(chatId);
            const chat = attached.get(key)?.chat;

            if (event === 'agent:attach' && !chat) {
                const id = chatId;
                const listener: ChatListener = (update) => send('agent:event', { chatId: id, ...update });
                const joined = manager.attach(key, id, claims, listener);

                attached.set(key, { chat: joined, listener });
                joined.ready.then(() => send('agent:snapshot', { chatId: id, ...joined.snapshot() })).catch(report);
            } else if (!chat) {
                return;
            } else if (event === 'agent:send') {
                chat.send(String(payload.text), Array.isArray(payload.files) ? payload.files.map(String) : []).catch(report);
            } else if (event === 'agent:interrupt') {
                chat.interrupt().catch(report);
            } else if (event === 'agent:mode') {
                chat.setMode(payload.mode as Mode).catch(report);
            } else if (event === 'agent:model') {
                chat.setModel(String(payload.model)).catch(report);
            } else if (event === 'agent:effort') {
                chat.setEffort(String(payload.effort)).catch(report);
            } else if (event === 'agent:answer') {
                chat.answer(String(payload.requestId), {
                    allow: payload.allow === true,
                    always: payload.always === true,
                    answers: payload.answers,
                });
            } else if (event === 'agent:detach') {
                manager.detach(key, attached.get(key)!.listener);
                attached.delete(key);
            }
        } catch (error) {
            report(error);
        }
    });

    socket.on('close', () => {
        clearInterval(heartbeat);
        attached.forEach(({ listener }, key) => manager.detach(key, listener));
    });
}
