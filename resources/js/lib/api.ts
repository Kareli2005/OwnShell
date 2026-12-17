/** Call a JSON endpoint of OwnShell and return its result. */
export async function api<T>(
    route: { url: string; method: string },
    body?: object,
): Promise<T> {
    const cookie = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1];
    const response = await fetch(route.url, {
        method: route.method.toUpperCase(),
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(cookie ?? ''),
        },
        body: body && JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as {
        result?: T;
        message?: string;
    };

    if (!response.ok) {
        throw new Error(data.message ?? 'The request failed.');
    }

    return data.result as T;
}
