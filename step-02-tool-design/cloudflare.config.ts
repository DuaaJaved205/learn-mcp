import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		// The newest date the installed local runtime supports (it lags a little behind today).
		compatibilityDate: "2026-12-31",
		entrypoint,
		// Keep the Worker's logs, so we can see what went wrong if a call fails.
		observability: { enabled: true },
	},
});
