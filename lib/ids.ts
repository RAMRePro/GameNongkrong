// Room code + client token generation. Relative imports only.
import { nanoid, customAlphabet } from "nanoid";
import { ROOM_CODE_WORDS } from "./constants";

const digits = customAlphabet("0123456789", 4);

/** A short, shareable, meme-flavored room code, e.g. "INDOMIE-4821". */
export function generateRoomCode(): string {
  const word = ROOM_CODE_WORDS[Math.floor(Math.random() * ROOM_CODE_WORDS.length)];
  return `${word}-${digits()}`;
}

/** A stable per-browser identity token (persisted in localStorage by the client). */
export function newClientToken(): string {
  return nanoid();
}

/** Normalize a code typed by a user into the canonical room id form. */
export function normalizeRoomCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Basic shape check for a room code (lenient on purpose). */
export function isValidRoomCode(code: string): boolean {
  const c = normalizeRoomCode(code);
  return c.length >= 3 && c.length <= 24;
}
