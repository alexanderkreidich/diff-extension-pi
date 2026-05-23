import type { DiffCommandOptions } from "./args";
import type { ResolvedDiff } from "./source";

const MAX_PROMPT_CHARS = 60_000;
const MAX_STORED_CHARS = 500_000;

export interface DiffStats {
	files: number;
	additions: number;
	deletions: number;
}

export interface DiffMessageDetails {
	kind: "diff";
	sourceLabel: string;
	sourceKind: ResolvedDiff["sourceKind"];
	command?: string;
	stats: DiffStats;
	lineCount: number;
	storedLineCount: number;
	truncatedByBytes: boolean;
	truncatedByLines: boolean;
	lines: string[];
	generatedAt: number;
}

export interface HelpMessageDetails {
	kind: "help";
	help: string;
}

export function createDiffMessage(resolved: ResolvedDiff, options: DiffCommandOptions): {
	content: string;
	details: DiffMessageDetails;
} {
	const clipped = clipText(resolved.diff, MAX_STORED_CHARS);
	const allLines = splitLines(clipped.text);
	const renderedLines = allLines.slice(0, options.maxLines);
	const stats = summarizeDiff(resolved.diff);
	const lineCount = splitLines(resolved.diff).length;
	const truncatedByLines = allLines.length > renderedLines.length;

	const content = `${resolved.sourceLabel}: ${stats.files} file${stats.files === 1 ? "" : "s"}, +${stats.additions}/-${stats.deletions}`;

	return {
		content,
		details: {
			kind: "diff",
			sourceLabel: resolved.sourceLabel,
			sourceKind: resolved.sourceKind,
			command: resolved.command,
			stats,
			lineCount,
			storedLineCount: renderedLines.length,
			truncatedByBytes: clipped.truncated,
			truncatedByLines,
			lines: renderedLines,
			generatedAt: Date.now(),
		},
	};
}

export function createReviewPrompt(resolved: ResolvedDiff): string {
	const clipped = clipText(resolved.diff, MAX_PROMPT_CHARS);
	const suffix = clipped.truncated
		? "\n\n[Diff truncated before sending to the agent. Ask the user to narrow the diff if exact omitted lines matter.]"
		: "";

	return `Review this diff from ${resolved.sourceLabel}.

Focus on correctness bugs, regressions, missing tests, risky edge cases, and security issues. Be concise. Do not restate the whole patch.

\`\`\`diff
${clipped.text}
\`\`\`${suffix}`;
}

export function summarizeDiff(diffText: string): DiffStats {
	let additions = 0;
	let deletions = 0;
	let files = 0;
	const seenFiles = new Set<string>();

	for (const line of splitLines(diffText)) {
		if (line.startsWith("diff --git ")) {
			files++;
			continue;
		}

		if (line.startsWith("+++ ")) {
			const name = line.slice(4).trim();
			if (name !== "/dev/null") seenFiles.add(name.replace(/^b\//, ""));
			continue;
		}

		if (line.startsWith("--- ")) {
			const name = line.slice(4).trim();
			if (name !== "/dev/null") seenFiles.add(name.replace(/^a\//, ""));
			continue;
		}

		if (line.startsWith("+") && !line.startsWith("+++")) additions++;
		else if (line.startsWith("-") && !line.startsWith("---")) deletions++;
	}

	if (files === 0) files = seenFiles.size;
	if (files === 0 && diffText.trim().length > 0) files = 1;

	return { files, additions, deletions };
}

function splitLines(text: string): string[] {
	if (text.length === 0) return [];
	return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function clipText(text: string, maxChars: number): { text: string; truncated: boolean } {
	if (text.length <= maxChars) return { text, truncated: false };
	return { text: text.slice(0, maxChars), truncated: true };
}
