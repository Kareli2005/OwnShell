export type Environment = {
    id: number;
    name: string;
    folder: string;
    agent: string | null;
    projects: string[];
    sharesFolder: boolean;
};
