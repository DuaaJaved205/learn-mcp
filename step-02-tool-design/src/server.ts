import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// Builds a fresh MCP server. The handler in index.ts calls this for every
// request, so nothing about one user's request can leak into another's.
export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-02",
		version: "1.0.0",
	});

	server.registerTool(
		"greet",
		{
			title: "Greet someone",
			// The model reads this to decide when to call the tool.
			description:
				"Return a friendly greeting for one person. Use it when the user asks to greet, welcome or say hello to someone by name.",
			inputSchema: z.object({
				name: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.describe("The name of the person to greet, for example Ayesha"),
			}),
			outputSchema: z.object({ greeting: z.string() }),
			// The tool changes nothing and contacts no outside service.
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				openWorldHint: false,
			},
		},
		async ({ name }) => {
			const greeting = `Hello, ${name}! Welcome to Stockroom.`;
			return {
				// Text for people to read, and the same answer as data for programs.
				content: [{ type: "text", text: greeting }],
				structuredContent: { greeting },
			};
		},
	);

	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Return the current date and time in one timezone. Use it when the user asks what time or date it is now, in a city or in general. For a city, pass its IANA timezone.",
			inputSchema: z.object({
				timezone: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.optional()
					.describe(
						"IANA timezone name, for example Asia/Karachi or Europe/London. Leave it out for UTC.",
					),
			}),
			outputSchema: z.object({
				timezone: z.string(),
				localTime: z.string(),
				utcTime: z.string(),
			}),
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				openWorldHint: false,
			},
		},
		async ({ timezone = "UTC" }) => {
			const now = new Date();
			let localTime: string;
			try {
				localTime = new Intl.DateTimeFormat("en-GB", {
					dateStyle: "full",
					timeStyle: "medium",
					timeZone: timezone,
				}).format(now);
			} catch {
				// An unknown timezone throws. Say how to fix it, so the model can retry.
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `Unknown timezone "${timezone}". Use an IANA name such as Asia/Karachi or Europe/London.`,
						},
					],
				};
			}
			return {
				content: [{ type: "text", text: `It is ${localTime} (${timezone}).` }],
				structuredContent: { timezone, localTime, utcTime: now.toISOString() },
			};
		},
	);

	return server;
}
