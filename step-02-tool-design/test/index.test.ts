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

type ToolResult = { isError?: boolean; content: { text: string }[] };

async function resultOf(name: string, args: Record<string, unknown>): Promise<ToolResult> {
	const response = await callTool(name, args);
	return ((await response.json()) as { result: ToolResult }).result;
}

// Saves a note and returns the ID from the reply.
async function saveNote(text: string): Promise<string> {
	const result = await resultOf("create_note", { customer: "Karachi Foods", text });
	const id = result.content[0]?.text.match(/\d{13}-[0-9a-f]{8}/)?.[0];
	if (!id) throw new Error(`No note ID in: ${JSON.stringify(result)}`);
	return id;
}

it("saves a note and reads it back", async () => {
	const id = await saveNote("Called Ali, wants a price list on Friday");
	const result = await resultOf("get_note", { id });
	expect(JSON.parse(result.content[0]!.text)).toMatchObject({
		id,
		customer: "Karachi Foods",
		kind: "other",
		text: "Called Ali, wants a price list on Friday",
	});
});

it("lists the newest note first, with only the start of its text", async () => {
	const older = await saveNote("Older note");
	await new Promise((resolve) => setTimeout(resolve, 5));
	const newer = await saveNote("x".repeat(500));
	const result = await resultOf("list_notes", { limit: 2 });
	const { notes } = JSON.parse(result.content[0]!.text) as {
		notes: { id: string; preview: string }[];
	};
	expect(notes.map((note) => note.id)).toEqual([newer, older]);
	expect(notes[0]?.preview).toBe("x".repeat(80));
});

it("gives the rest of a long list through the cursor", async () => {
	const ids = [await saveNote("One"), await saveNote("Two"), await saveNote("Three")];
	const seen: string[] = [];
	let cursor: string | undefined;
	do {
		const result = await resultOf("list_notes", { limit: 1, ...(cursor && { cursor }) });
		const page = JSON.parse(result.content[0]!.text) as {
			notes: { id: string }[];
			nextCursor?: string;
		};
		seen.push(...page.notes.map((note) => note.id));
		cursor = page.nextCursor;
	} while (cursor);
	expect(seen).toEqual(expect.arrayContaining(ids));
	expect(new Set(seen).size).toBe(seen.length);
});

it("deletes only the note it was asked to delete", async () => {
	const keep = await saveNote("Keep me");
	const remove = await saveNote("Remove me");
	await resultOf("delete_note", { id: remove });
	expect((await resultOf("get_note", { id: remove })).content[0]?.text).toContain("not found");
	expect((await resultOf("get_note", { id: keep })).content[0]?.text).toContain("Keep me");
});

it.each([
	["create_note", { customer: "Karachi Foods" }],
	["create_note", { customer: "Karachi Foods", text: "x".repeat(2001) }],
	["create_note", { customer: "Karachi Foods", text: "Hi", kind: "phone call" }],
	["list_notes", { limit: 51 }],
	["get_note", { id: "the note about Ali" }],
])("refuses a bad call to %s: %j", async (name, args) => {
	expect((await resultOf(name, args)).isError).toBe(true);
});
