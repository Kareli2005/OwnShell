export type Changed = {
    path: string;
    action: 'added' | 'edited' | 'deleted';
    version: string;
};
