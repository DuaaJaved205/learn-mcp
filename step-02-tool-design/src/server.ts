import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createNote, deleteNote, getNote, listNotes, NOTE_KINDS } from "./notes.ts";

// get_note and delete_note take the same ID, so its rule is written once.
const noteId = z
	.string()
	.regex(/^\d{13}-[0-9a-f]{8}$/)
	.describe("The note's ID, exactly as list_notes or create_note returned it");

// A plain text reply. Data for programs is added in part 4 of this step.
function textResult(text: string) {
	return { content: [{ type: "text" as const, text }] };
}

// Builds a fresh MCP server. The handler in index.ts calls this for every
// request, so nothing about one user's request can leak into another's.
export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-02",
		version: "1.0.0",
	});

	server.registerTool(
		"list_notes",
		{
			title: "List notes",
			// The model reads this to decide when to call the tool.
			description:
				"List saved customer notes, newest first, with each note's ID, customer, kind, date and the first 80 characters. Use it to see recent notes or to find a note's ID. It does not return full texts (use get_note) and cannot search by word.",
			inputSchema: z.object({
				limit: z
					.number()
					.int()
					.min(1)
					.max(50)
					.default(20)
					.describe("How many notes to return, from 1 to 50"),
				cursor: z
					.string()
					.min(1)
					.max(1000)
					.optional()
					.describe("The nextCursor from the last list_notes call, to get the next page. Leave it out for the first page."),
			}),
		},
		async ({ limit, cursor }) => {
			const page = await listNotes(limit, cursor);
			if (page.notes.length === 0) return textResult("There are no notes to show.");
			return textResult(JSON.stringify(page, null, 2));
		},
	);

	server.registerTool(
		"get_note",
		{
			title: "Read one note",
			description:
				"Return the full text of one saved customer note. Use it when the user wants to read a note and you have its ID. If you don't have the ID, use list_notes to find it.",
			inputSchema: z.object({ id: noteId }),
		},
		async ({ id }) => {
			const note = await getNote(id);
			if (note === null) return textResult(`Note ${id} was not found.`);
			return textResult(JSON.stringify(note, null, 2));
		},
	);

	server.registerTool(
		"create_note",
		{
			title: "Save a note",
			description:
				"Save a new note about one customer and return its ID. Use it when the user asks to note, save, record or remember something about a customer. Each call adds a new note. It cannot change an old one.",
			inputSchema: z.object({
				customer: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.describe("The customer the note is about, for example Karachi Foods"),
				text: z
					.string()
					.trim()
					.min(1)
					.max(2000)
					.describe("What to remember, for example: Called Ali, wants a price list on Friday"),
				kind: z
					.enum(NOTE_KINDS)
					.default("other")
					.describe("How the contact happened. Use other when the user doesn't say."),
			}),
		},
		async (input) => {
			const note = await createNote(input);
			return textResult(`Saved note ${note.id} about ${note.customer}.`);
		},
	);

	server.registerTool(
		"delete_note",
		{
			title: "Delete a note",
			description:
				"Permanently delete one saved customer note. It cannot be undone. Use it only when the user asks to delete or remove a note. If you don't have the note's ID, use list_notes to find it.",
			inputSchema: z.object({ id: noteId }),
		},
		async ({ id }) => {
			const deleted = await deleteNote(id);
			return textResult(deleted ? `Deleted note ${id}.` : `Note ${id} was not found.`);
		},
	);

	return server;
}
