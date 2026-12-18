import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { status } from "@/routes/ide/git";

export type Change = {
    path: string;
    status: string;
    additions: number;
    deletions: number;
};

export type GitStatus = {
    repository: boolean;
    branch: string | null;
    upstream: string | null;
    ahead: number;
    behind: number;
    staged: Change[];
    changes: Change[];
};

export type Marker = {
    type: "added" | "modified" | "deleted";
    from: number;
    to: number;
};

const REFRESH_EVERY = 10_000;

/** The git state of a project, kept fresh while the page is in use. */
export function useGit(project: [number, string]) {
    const [state, setState] = useState<GitStatus>();
    const [stamp, setStamp] = useState(0);
    const [error, setError] = useState<string>();
    const [environment, name] = project;
    const latest = useRef(0);

    const refresh = useCallback(async () => {
        const request = ++latest.current;

        try {
            const found = await api<GitStatus>(status([environment, name]));

            if (request === latest.current) {
                setState(found);
                setError(undefined);
                setStamp((value) => value + 1);
            }
        } catch (failure) {
            if (request === latest.current) {
                setError(failure instanceof Error ? failure.message : "Failed");
            }
        }
    }, [environment, name]);

    useEffect(() => {
        const visible = () => {
            if (document.visibilityState === "visible") {
                void refresh();
            }
        };

        visible();

        const timer = setInterval(visible, REFRESH_EVERY);
        document.addEventListener("visibilitychange", visible);
        window.addEventListener("focus", visible);

        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", visible);
            window.removeEventListener("focus", visible);
        };
    }, [refresh]);

    const marks = new Map<string, string>();

    state?.staged.forEach(({ path, status }) => marks.set(path, status));
    state?.changes.forEach(({ path, status }) => marks.set(path, status));

    return { state, stamp, marks, refresh, error };
}
