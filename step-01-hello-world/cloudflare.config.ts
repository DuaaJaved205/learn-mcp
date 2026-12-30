import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-01",
		// Today's date in UTC. A date ahead of UTC is rejected when you deploy.
		compatibilityDate: "2026-12-30",
		entrypoint,
		// Keep the Worker's logs, so we can see what went wrong if a call fails.
		observability: { enabled: true },
	},
});
