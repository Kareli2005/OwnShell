import { relative, text } from "@/components/agent/describe";
import type { Item } from "@/components/agent/types";

export type Changed = {
    path: string;
    action: "added" | "edited";
    version: string;
};

const writers = ["Write", "Edit", "MultiEdit", "NotebookEdit"];

/** List the files the agent has written or edited, oldest change first. */
export function changedFiles(items: Item[], root: string): Changed[] {
    const found = new Map<string, Changed>();

    items.forEach(({ id, kind, name, input = {}, result, error }) => {
        const file = text(input.file_path) || text(input.notebook_path);

        if (
            kind !== "tool" ||
            !name ||
            !writers.includes(name) ||
            !file ||
            result === undefined ||
            error
        ) {
            return;
        }

        const path = relative(file, root);
        const before = found.get(path);

        found.set(path, {
            path,
            action: before?.action ?? (name === "Write" ? "added" : "edited"),
            version: id,
        });
    });

    return [...found.values()];
}
