export type Environment = {
    id: number;
    name: string;
    type: 'server' | 'docker';
    image: string | null;
    folder: string;
    state: string;
    detail: string;
    projects: string[];
    sharesFolder: boolean;
};
