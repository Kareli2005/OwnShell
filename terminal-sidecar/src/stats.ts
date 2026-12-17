import { execFile } from 'node:child_process';
import { readFile, statfs } from 'node:fs/promises';
import { cpus, hostname, loadavg, uptime } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { listProjects } from './folders.ts';

const run = promisify(execFile);
const INTERVAL = 5000;
const HISTORY = 120;
const USAGE_TTL = 60_000;

export type Sample = { time: number; cpu: number; memory: number; received: number; sent: number };
export type Usage = { folder: string; name: string; bytes: number };

/** Keeps the last ten minutes of CPU, memory and network use of the server. */
export class SystemStats {
    private history: Sample[] = [];
    private cores: number[] = [];
    private previous = { cores: cpus(), received: 0, sent: 0, time: 0 };
    private usageCache = new Map<string, { at: number; result: Promise<Usage[]> }>();

    constructor() {
        const tick = () => this.sample().catch(() => {});
        void tick();
        setInterval(tick, INTERVAL).unref();
    }

    async current() {
        if (this.history.length === 0) {
            await this.sample();
        }

        const memory = await this.memory();
        const disk = await statfs('/');

        return {
            hostname: hostname(),
            uptime: Math.floor(uptime()),
            load: loadavg(),
            cores: this.cores,
            memory,
            disk: {
                total: disk.blocks * disk.bsize,
                used: (disk.blocks - disk.bfree) * disk.bsize,
                free: disk.bavail * disk.bsize,
            },
            history: this.history,
        };
    }

    /** The disk space of every project in the given folders. */
    async usage(folders: string[]): Promise<Usage[]> {
        const results = await Promise.all(folders.map((folder) => {
            const cached = this.usageCache.get(folder);

            if (cached && Date.now() - cached.at < USAGE_TTL) {
                return cached.result;
            }

            const result = this.measure(folder);
            this.usageCache.set(folder, { at: Date.now(), result });

            return result;
        }));

        return results.flat();
    }

    private async measure(folder: string): Promise<Usage[]> {
        const names = (await listProjects(folder).catch(() => [])).map(({ name }) => name);

        if (names.length === 0) {
            return [];
        }

        // du exits with an error when some files can not be read, but still prints the totals.
        const { stdout } = await run('du', ['-sk', '--', ...names.map((name) => join(folder, name))], { timeout: 45_000 })
            .catch((error) => ({ stdout: String((error as { stdout?: string }).stdout ?? '') }));
        const sizes = new Map(stdout.split('\n').map((line) => {
            const [kilobytes, path] = line.split('\t');

            return [path, Number(kilobytes) * 1024];
        }));

        return names.map((name) => ({ folder, name, bytes: sizes.get(join(folder, name)) ?? 0 }));
    }

    private async memory() {
        const text = await readFile('/proc/meminfo', 'utf8');
        const value = (key: string) => Number(text.match(new RegExp(`^${key}:\\s+(\\d+)`, 'm'))?.[1] ?? 0) * 1024;

        return {
            total: value('MemTotal'),
            used: value('MemTotal') - value('MemAvailable'),
            swapTotal: value('SwapTotal'),
            swapUsed: value('SwapTotal') - value('SwapFree'),
        };
    }

    /** Bytes received and sent on real network cards, ignoring Docker's virtual ones. */
    private async traffic() {
        const text = await readFile('/proc/net/dev', 'utf8');
        let received = 0;
        let sent = 0;

        for (const line of text.split('\n').slice(2)) {
            const [name, values] = line.split(':');

            if (values && !/^\s*(lo|docker|veth|br-|virbr)/.test(name)) {
                const numbers = values.trim().split(/\s+/).map(Number);
                received += numbers[0];
                sent += numbers[8];
            }
        }

        return { received, sent };
    }

    private async sample(): Promise<void> {
        const cores = cpus();
        const traffic = await this.traffic();
        const memory = await this.memory();
        const time = Date.now();
        const { previous } = this;

        this.cores = cores.map(({ times }, index) => {
            const before = previous.cores[index]?.times ?? times;
            const total = Object.values(times).reduce((a, b) => a + b, 0) - Object.values(before).reduce((a, b) => a + b, 0);

            return total > 0 ? Math.round((1 - (times.idle - before.idle) / total) * 100) : 0;
        });

        const seconds = (time - previous.time) / 1000;
        const rate = (now: number, before: number) => (previous.time && seconds > 0 ? Math.max(0, Math.round((now - before) / seconds)) : 0);

        this.history.push({
            time,
            cpu: Math.round(this.cores.reduce((a, b) => a + b, 0) / this.cores.length),
            memory: Math.round((memory.used / memory.total) * 100),
            received: rate(traffic.received, previous.received),
            sent: rate(traffic.sent, previous.sent),
        });
        this.history.splice(0, this.history.length - HISTORY);
        this.previous = { cores, ...traffic, time };
    }
}
