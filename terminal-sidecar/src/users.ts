import { execFileSync } from 'node:child_process';

export type Identity = { name: string; uid: number; gid: number; home: string; shell: string };
export type SystemUser = Identity & { admin: boolean };

export const USERNAME = /^[a-z_][a-z0-9_.-]{0,31}$/;
export const ADMIN_GROUPS = ['sudo', 'admin', 'wheel'];
const NO_LOGIN = /(nologin|false|sync|shutdown|halt)$/;

const getent = (...args: string[]) => {
    try {
        return execFileSync('getent', args, { encoding: 'utf8', timeout: 5000 });
    } catch {
        return '';
    }
};

function parse(line: string): Identity | null {
    const [name, , uid, gid, , home, shell] = line.split(':');

    return name ? { name, uid: Number(uid), gid: Number(gid), home, shell } : null;
}

/** Whether an account is a person who may use OwnShell: not root, not a service account. */
export function canSignIn(user: Identity | null): user is Identity {
    return user !== null && USERNAME.test(user.name) && user.uid >= 1000 && user.uid < 60000 && !NO_LOGIN.test(user.shell);
}

/** Find one account of the server. */
export function lookupUser(name: string): Identity | null {
    return USERNAME.test(name) ? parse(getent('passwd', name).trim()) : null;
}

/** The members of the admin groups, and those groups' ids as `#gid`. A group that does not exist is skipped. */
export function adminMembers(read: (group: string) => string = (group) => getent('group', group)): Set<string> {
    const members = new Set<string>();

    for (const group of ADMIN_GROUPS) {
        const [, , gid, list = ''] = read(group).trim().split(':');

        if (gid) {
            members.add(`#${gid}`);
            list.split(',').filter(Boolean).forEach((name) => members.add(name));
        }
    }

    return members;
}

/** The people who have an account on the server. */
export function listUsers(): SystemUser[] {
    const admins = adminMembers();

    return getent('passwd')
        .split('\n')
        .map(parse)
        .filter(canSignIn)
        .map((user) => ({ ...user, admin: admins.has(user.name) || admins.has(`#${user.gid}`) }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

export type Account = { uid: number; gid: number; admin: boolean };

/** The account behind a username when it may use OwnShell, with its rights as they are on the server now. */
export function accountOf(name: string): (Account & Identity) | null {
    const user = lookupUser(name);

    return canSignIn(user) ? { ...user, admin: adminMembers().has(user.name) || adminMembers().has(`#${user.gid}`) } : null;
}
