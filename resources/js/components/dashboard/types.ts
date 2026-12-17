export type Stats = {
    hostname: string;
    uptime: number;
    load: number[];
    cores: number[];
    memory: {
        total: number;
        used: number;
        swapTotal: number;
        swapUsed: number;
    };
    disk: { total: number; used: number; free: number };
    history: {
        time: number;
        cpu: number;
        memory: number;
        received: number;
        sent: number;
    }[];
};

export type ProjectSize = {
    name: string;
    environment: string;
    bytes: number;
};
