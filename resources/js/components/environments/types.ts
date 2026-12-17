export type Environment = {
    id: number;
    name: string;
    type: 'server' | 'docker';
    image: string | null;
    folder: string;
    agent: string | null;
    state: string;
    detail: string;
    projects: string[];
    sharesFolder: boolean;
};
