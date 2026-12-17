const units = ['B', 'KB', 'MB', 'GB', 'TB'];

export function formatBytes(bytes: number): string {
    const power = bytes < 1 ? 0 : Math.floor(Math.log(bytes) / Math.log(1024));
    const unit = Math.min(power, units.length - 1);
    const value = bytes / 1024 ** unit;

    return `${value.toFixed(value < 10 && unit > 0 ? 1 : 0)} ${units[unit]}`;
}

export function formatDuration(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    return days > 0 ? `${days}d ${hours}h` : `${hours}h ${minutes}m`;
}
