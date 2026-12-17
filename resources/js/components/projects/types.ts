export type Project = {
    name: string;
    isRepository: boolean;
    modifiedAt: number;
};

export type ProjectGroup = {
    id: number;
    name: string;
    folder: string;
    projects: Project[];
    error: string | null;
};
