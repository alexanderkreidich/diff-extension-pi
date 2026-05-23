import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { DIFF_USAGE, parseDiffCommandArgs } from "./src/args";
import { createDiffMessage, createReviewPrompt } from "./src/diff-message";
import { renderDiffMessage } from "./src/render";
import { resolveDiffInput } from "./src/source";

export default function piDiffViewerExtension(pi: ExtensionAPI) {
	pi.registerMessageRenderer("pi-diff-viewer", renderDiffMessage);

	pi.registerCommand("diff", {
		description: "Open a terminal diff viewer (usage: /diff [--staged] [path] | /diff git <args>)",
		getArgumentCompletions: (prefix) => {
			const items = [
				{ value: "--staged", label: "--staged", description: "Show staged changes" },
				{ value: "--ask", label: "--ask", description: "Ask the agent to review after rendering" },
				{ value: "--max-lines", label: "--max-lines", description: "Maximum stored diff lines" },
				{ value: "git", label: "git", description: "Pass following args to git diff" },
				{ value: "--help", label: "--help", description: "Show usage" },
			];
			const filtered = items.filter((item) => item.value.startsWith(prefix));
			return filtered.length > 0 ? filtered : null;
		},
		handler: async (args, ctx) => {
			const parsed = parseDiffCommandArgs(args);
			if (!parsed.ok) {
				ctx.ui.notify(parsed.error, "warning");
				return;
			}

			if (parsed.options.help) {
				showHelp(pi);
				return;
			}

			const resolved = await resolveDiffInput(pi, ctx, parsed.options);
			if (!resolved.ok) {
				ctx.ui.notify(`Could not resolve diff: ${resolved.error}`, "error");
				return;
			}

			if (!resolved.value.diff.trim()) {
				ctx.ui.notify(`No diff found for ${resolved.value.sourceLabel}`, "info");
				return;
			}

			const message = createDiffMessage(resolved.value, parsed.options);
			pi.sendMessage({
				customType: "pi-diff-viewer",
				content: message.content,
				display: true,
				details: message.details,
			});

			if (parsed.options.ask) {
				const prompt = createReviewPrompt(resolved.value);
				sendUserPrompt(pi, ctx, prompt);
			}
		},
	});

	pi.registerCommand("review-diff", {
		description: "Render a diff and ask the agent to review it",
		getArgumentCompletions: (prefix) => {
			const items = [
				{ value: "--staged", label: "--staged", description: "Review staged changes" },
				{ value: "git", label: "git", description: "Pass following args to git diff" },
				{ value: "--help", label: "--help", description: "Show usage" },
			];
			const filtered = items.filter((item) => item.value.startsWith(prefix));
			return filtered.length > 0 ? filtered : null;
		},
		handler: async (args, ctx) => {
			const parsed = parseDiffCommandArgs(args, { ask: true });
			if (!parsed.ok) {
				ctx.ui.notify(parsed.error, "warning");
				return;
			}

			if (parsed.options.help) {
				showHelp(pi);
				return;
			}

			const resolved = await resolveDiffInput(pi, ctx, parsed.options);
			if (!resolved.ok) {
				ctx.ui.notify(`Could not resolve diff: ${resolved.error}`, "error");
				return;
			}

			if (!resolved.value.diff.trim()) {
				ctx.ui.notify(`No diff found for ${resolved.value.sourceLabel}`, "info");
				return;
			}

			const message = createDiffMessage(resolved.value, parsed.options);
			pi.sendMessage({
				customType: "pi-diff-viewer",
				content: message.content,
				display: true,
				details: message.details,
			});

			sendUserPrompt(pi, ctx, createReviewPrompt(resolved.value));
		},
	});
}

function showHelp(pi: ExtensionAPI) {
	pi.sendMessage({
		customType: "pi-diff-viewer",
		content: "/diff usage",
		display: true,
		details: { kind: "help", help: DIFF_USAGE },
	});
}

function sendUserPrompt(pi: ExtensionAPI, ctx: { isIdle(): boolean; ui: { notify(message: string, level: "info" | "warning" | "error"): void } }, prompt: string) {
	if (ctx.isIdle()) {
		pi.sendUserMessage(prompt);
		return;
	}

	pi.sendUserMessage(prompt, { deliverAs: "followUp" });
	ctx.ui.notify("Diff review queued as a follow-up message", "info");
}
