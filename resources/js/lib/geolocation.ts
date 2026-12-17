export type Position = { latitude: number; longitude: number };

/** Ask the browser for the current position. */
export function currentPosition(): Promise<Position> {
    return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
            ({ coords }) =>
                resolve({
                    latitude: coords.latitude,
                    longitude: coords.longitude,
                }),
            () =>
                reject(
                    new Error(
                        'Your browser did not share your location. Allow it for this site and try again.',
                    ),
                ),
            { enableHighAccuracy: true, timeout: 15_000 },
        );
    });
}
