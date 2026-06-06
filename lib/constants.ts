// Shared tunables, emote set, and meme flavor content. Relative imports only.
import type { GameSettings } from "./state";
import { DEFAULT_ENABLED_DECK_IDS } from "./decks";

// ---- Room / gameplay limits ----
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS_CAP = 8;
export const DEFAULT_MAX_PLAYERS = 8;
export const ROUNDS_MIN = 1;
export const ROUNDS_MAX = 6;
export const DEFAULT_ROUNDS = 3;

// ---- Networking / resilience tunables ----
export const GRACE_MS = 30_000; // disconnect grace before a player is removed
export const MOVE_THROTTLE_MS = 90; // client move-send throttle while walking
export const EMOTE_COOLDOWN_MS = 550; // rate limit (client + server)
export const CHAT_COOLDOWN_MS = 700;
export const RECENT_CARDS_MEMORY = 30; // avoid repeating recently drawn cards

// ---- Input limits ----
export const NAME_MIN = 1;
export const NAME_MAX = 16;
export const CHAT_MAX = 200;
export const CUSTOM_CARD_MAX = 200;

// ---- Player movement ----
export const PLAYER_SPEED = 70; // world px per second

// ---- Emotes (meme-heavy but friendly) ----
export interface EmoteDef {
  id: string;
  emoji: string;
  label: string;
}
export const EMOTES: EmoteDef[] = [
  { id: "ngakak", emoji: "😂", label: "Ngakak" },
  { id: "skull", emoji: "💀", label: "Mati" },
  { id: "fire", emoji: "🔥", label: "Gacor" },
  { id: "love", emoji: "❤️", label: "Love" },
  { id: "shock", emoji: "😱", label: "Kaget" },
  { id: "clap", emoji: "👏", label: "Tepuk" },
  { id: "moai", emoji: "🗿", label: "Moai" },
  { id: "clown", emoji: "🤡", label: "Badut" },
];
export const EMOTE_IDS = EMOTES.map((e) => e.id);
export function emoteById(id: string): EmoteDef | undefined {
  return EMOTES.find((e) => e.id === id);
}

// ---- Meme room-code words (Indonesian food + slang) ----
export const ROOM_CODE_WORDS = [
  "INDOMIE",
  "KOPI",
  "SAMBAL",
  "RENDANG",
  "BAKSO",
  "SEBLAK",
  "MARTABAK",
  "CIRENG",
  "BOBA",
  "MICIN",
  "GORENG",
  "GACOR",
  "MAGER",
  "SANTUY",
  "MENDOAN",
  "GEHU",
  "MIEKOCOK",
  "NGOPI",
];

// ---- Funny random display names (for the "Nama Acak" button) ----
export const FUNNY_NAMES = [
  "Si Paling Sibuk",
  "Bos Besar",
  "Juragan Micin",
  "Sultan Mendoan",
  "Anak Senja",
  "Crazy Rich Sawangan",
  "Mas Mas Kopi",
  "Ratu Drama",
  "Pak RT Gacor",
  "Kang Bakso",
  "Nona Boba",
  "Raja Rebahan",
  "Bu Tejo",
  "Mister Mager",
  "Putri Micin",
  "Komandan Receh",
];

// ---- Default game settings ----
export const DEFAULT_SETTINGS: GameSettings = {
  enabledDeckIds: [...DEFAULT_ENABLED_DECK_IDS],
  totalRounds: DEFAULT_ROUNDS,
  scoringMode: "santai",
  maxPlayers: DEFAULT_MAX_PLAYERS,
  deckPick: "active_choice",
};

// ---- Jukebox tracks (procedural, see lib/audio.ts) ----
export const MUSIC_TRACKS = [
  { id: "off", label: "Senyap" },
  { id: "lofi", label: "Lo-fi Santuy" },
  { id: "warm", label: "Sore Hangat" },
  { id: "bounce", label: "Receh Bounce" },
];
