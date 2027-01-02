import { env } from "cloudflare:workers";

// What a note can be about. A fixed list stops the model inventing new words
// such as "phone call" and "called" for the same thing.
export const NOTE_KINDS = ["call", "visit", "email", "other"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export type Note = {
	id: string;
	customer: string;
	kind: NoteKind;
	text: string;
	createdAt: string;
};

// The short version that list_notes shows: the start of the text, not all of it.
export type NoteSummary = Omit<Note, "text"> & { preview: string };

const PREFIX = "note:";
const PREVIEW_LENGTH = 80;

// KV sorts its keys from small to large. Counting down from a big number gives
// newer notes smaller IDs, so a list starts with the newest note.
function newId(now: number): string {
	const countdown = String(9_999_999_999_999 - now).padStart(13, "0");
	// The random part keeps two notes from the same moment apart.
	return `${countdown}-${crypto.randomUUID().slice(0, 8)}`;
}

export async function createNote(input: Pick<Note, "customer" | "kind" | "text">): Promise<Note> {
	const now = Date.now();
	const note: Note = { id: newId(now), ...input, createdAt: new Date(now).toISOString() };
	const { text, ...rest } = note;
	const summary: NoteSummary = { ...rest, preview: [...text].slice(0, PREVIEW_LENGTH).join("") };
	// KV returns metadata with the key list, so listing never has to open each note.
	await env.NOTES.put(PREFIX + note.id, JSON.stringify(note), { metadata: summary });
	return note;
}

export function getNote(id: string): Promise<Note | null> {
	return env.NOTES.get<Note>(PREFIX + id, "json");
}

export async function listNotes(limit: number, cursor?: string) {
	const page = await env.NOTES.list<NoteSummary>({ prefix: PREFIX, limit, cursor });
	return {
		notes: page.keys.flatMap((key) => (key.metadata ? [key.metadata] : [])),
		// There is a cursor only when more notes are waiting.
		nextCursor: page.list_complete ? undefined : page.cursor,
	};
}

// Returns false when there was no such note, because KV's own delete never says.
export async function deleteNote(id: string): Promise<boolean> {
	if ((await getNote(id)) === null) return false;
	await env.NOTES.delete(PREFIX + id);
	return true;
}
