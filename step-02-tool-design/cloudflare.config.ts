import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		// The newest date the installed local runtime supports (it lags a little behind today).
		compatibilityDate: "2026-12-31",
		entrypoint,
		// The shared store for the notes. The code reaches it as env.NOTES.
		env: { NOTES: bindings.kv({ id: "a8072644689842fb997d3947c322aaea" }) },
		// Keep the Worker's logs, so we can see what went wrong if a call fails.
		observability: { enabled: true },
	},
});
