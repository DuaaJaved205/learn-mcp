import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

// Sends one tools/call request, the way Claude or ChatGPT would.
function callTool(name: string, args: Record<string, unknown>): Promise<Response> {
	return exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
			"MCP-Protocol-Version": "2026-07-28",
			"Mcp-Method": "tools/call",
			"Mcp-Name": name,
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id: 1,
			method: "tools/call",
			params: {
				name,
				arguments: args,
				// There is no handshake, so every request says who is calling.
				_meta: {
					"io.modelcontextprotocol/protocolVersion": "2026-07-28",
					"io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		}),
	});
}

it("answers only at /mcp", async () => {
	const elsewhere = await exports.default.fetch("https://example.com/");
	expect(elsewhere.status).toBe(404);
});

it("greets a person by name", async () => {
	const response = await callTool("greet", { name: "Duaa" });
	expect(response.status).toBe(200);
	expect(await response.json()).toMatchObject({
		result: { structuredContent: { greeting: "Hello, Duaa! Welcome to Stockroom." } },
	});
});

it("refuses an empty name", async () => {
	const response = await callTool("greet", { name: "" });
	// The model gets a clear error it can act on, not a crash.
	expect(await response.json()).toMatchObject({ result: { isError: true } });
});

it("uses UTC when no timezone is given", async () => {
	const response = await callTool("get_time", {});
	expect(await response.json()).toMatchObject({
		result: { structuredContent: { timezone: "UTC" } },
	});
});

it("gives the time in the timezone asked for", async () => {
	const response = await callTool("get_time", { timezone: "Asia/Karachi" });
	const { result } = (await response.json()) as {
		result: { structuredContent: { localTime: string; utcTime: string } };
	};
	const { localTime, utcTime } = result.structuredContent;
	// Karachi is 5 hours ahead of UTC all year.
	const karachi = new Date(Date.parse(utcTime) + 5 * 60 * 60 * 1000);
	expect(localTime).toContain(karachi.toISOString().slice(11, 19));
});

it("explains how to fix an unknown timezone", async () => {
	const response = await callTool("get_time", { timezone: "Asia/Karachee" });
	expect(await response.json()).toMatchObject({
		result: {
			isError: true,
			content: [{ text: expect.stringContaining("Asia/Karachi") }],
		},
	});
});

it("keeps 20 calls at once separate", async () => {
	const names = Array.from({ length: 20 }, (_, i) => `Person ${i + 1}`);
	// Promise.all starts every call before waiting for any reply.
	const greetings = await Promise.all(
		names.map(async (name) => {
			const response = await callTool("greet", { name });
			const { result } = (await response.json()) as {
				result: { structuredContent: { greeting: string } };
			};
			return result.structuredContent.greeting;
		}),
	);
	// Reply 1 must greet Person 1, reply 2 Person 2, and so on.
	expect(greetings).toEqual(names.map((name) => `Hello, ${name}! Welcome to Stockroom.`));
});
