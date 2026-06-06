// Shared deck/card types + loading + draw logic.
// Imported by BOTH the Next app and the PartyKit server, so keep it isomorphic
// (no Node-only or browser-only APIs). Uses RELATIVE imports on purpose:
// PartyKit's bundler does not read tsconfig path aliases.
import decksData from "../data/decks.json";

export type CardType =
  | "question"
  | "would_you_rather"
  | "never_have_i_ever"
  | "trivia"
  | "hot_take"
  | "this_or_that"
  | "dare";

export interface Card {
  id: string;
  type: CardType;
  text: string;
  options?: string[]; // would_you_rather / this_or_that
  answer?: string; // trivia (hidden until revealed)
  note?: string; // optional small hint / instruction
}

export interface Deck {
  id: string;
  name: string;
  emoji: string;
  color: string; // hex, themes the card modal
  description?: string;
  cards: Card[];
}

export interface DeckFile {
  decks: Deck[];
}

// DECISION: cast the imported JSON. The `type` fields are plain strings in JSON
// and TS cannot narrow them to CardType automatically. We author this file, so a
// cast is safe; the server only ever serves cards that exist in here.
export const DECK_FILE = decksData as unknown as DeckFile;
export const ALL_DECKS: Deck[] = DECK_FILE.decks;

export function getDeck(deckId: string): Deck | undefined {
  return ALL_DECKS.find((d) => d.id === deckId);
}

/** Lightweight info for the lobby/host settings UI (no full card payload needed there). */
export interface DeckInfo {
  id: string;
  name: string;
  emoji: string;
  color: string;
  description?: string;
  count: number;
}

export function deckInfos(): DeckInfo[] {
  return ALL_DECKS.map((d) => ({
    id: d.id,
    name: d.name,
    emoji: d.emoji,
    color: d.color,
    description: d.description,
    count: d.cards.length,
  }));
}

export const DEFAULT_ENABLED_DECK_IDS: string[] = ALL_DECKS.map((d) => d.id);

export interface DrawResult {
  deckId: string;
  card: Card;
}

/**
 * Pick a random card from the enabled decks, avoiding cards in `recentIds`.
 * Session custom cards (added by the host) are merged into their deck's pool.
 * Returns null only if there are genuinely no cards in any enabled deck.
 */
export function drawCard(
  enabledDeckIds: string[],
  recentIds: string[],
  customCardsByDeck: Record<string, Card[]> = {},
  rng: () => number = Math.random,
): DrawResult | null {
  const enabled = new Set(enabledDeckIds);
  const pool: DrawResult[] = [];
  for (const deck of ALL_DECKS) {
    if (!enabled.has(deck.id)) continue;
    for (const card of deck.cards) pool.push({ deckId: deck.id, card });
    for (const card of customCardsByDeck[deck.id] ?? []) {
      pool.push({ deckId: deck.id, card });
    }
  }
  if (pool.length === 0) return null;

  const recent = new Set(recentIds);
  let candidates = pool.filter((p) => !recent.has(p.card.id));
  // Everything has been seen recently -> reset and use the whole pool again.
  if (candidates.length === 0) candidates = pool;

  const idx = Math.floor(rng() * candidates.length);
  return candidates[Math.min(idx, candidates.length - 1)];
}
