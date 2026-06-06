// Authoritative room state shapes. SHARED by client + PartyKit server.
// Relative imports only. No browser/Node APIs.
import type { Card } from "./decks";

export type Phase = "lobby" | "playing" | "ended";
export type Facing = "up" | "down" | "left" | "right";
export type ScoringMode = "santai" | "poin";
export type DeckPickMode = "active_choice" | "random";

export interface Avatar {
  sprite: string; // CharacterPreset id, e.g. "char_03"
  color: string; // shirt tint hex
}

export interface Player {
  id: string; // stable id tied to the client token
  name: string;
  avatar: Avatar;
  x: number; // world pixels
  y: number; // world pixels
  facing: Facing;
  ready: boolean;
  score: number;
  connected: boolean; // false during the disconnect grace period
  joinedAt: number; // for host migration ordering + turn insertion
}

export interface GameSettings {
  enabledDeckIds: string[];
  totalRounds: number;
  scoringMode: ScoringMode;
  maxPlayers: number;
  deckPick: DeckPickMode;
}

export interface CardInPlay {
  deckId: string;
  card: Card;
  drawnByPlayerId: string;
  revealedAnswer: boolean; // trivia
}

export interface RoomState {
  roomId: string;
  phase: Phase;
  hostId: string;
  players: Player[];
  settings: GameSettings;

  // turn loop (meaningful only while playing)
  turnOrder: string[]; // player ids, shuffled once at game start
  currentTurnIndex: number;
  round: number; // 1..totalRounds
  currentCard: CardInPlay | null;

  // scoring: votes for the current turn (poin mode), cleared each turn
  currentVotes: Record<string, number>; // voterId -> value

  // recap stats for the ended screen
  stats: RoomStats;
}

export interface RoomStats {
  cardsPlayed: number;
  emotesSent: number;
  deckCounts: Record<string, number>; // deckId -> times drawn this session
}

/** The id of the player whose turn it currently is (or null if not playing). */
export function activePlayerId(state: RoomState): string | null {
  if (state.phase !== "playing") return null;
  return state.turnOrder[state.currentTurnIndex] ?? null;
}

export function getPlayer(state: RoomState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

export function connectedPlayers(state: RoomState): Player[] {
  return state.players.filter((p) => p.connected);
}

/** Count turn-order slots whose player is still present and connected. */
function liveSlots(state: RoomState): number {
  return state.turnOrder.filter((id) => getPlayer(state, id)?.connected).length;
}

/**
 * Total turns in a full game = rounds * (live players in the turn order).
 * Uses live slots so removed/disconnected players (whose stale ids linger in
 * turnOrder) do not inflate the displayed denominator.
 */
export function totalTurns(state: RoomState): number {
  return state.settings.totalRounds * Math.max(1, liveSlots(state));
}

/** 1-based, contiguous index of the current turn across the whole game. */
export function turnNumber(state: RoomState): number {
  const live = liveSlots(state);
  if (live === 0) return 0;
  let pos = 0;
  for (let i = 0; i <= state.currentTurnIndex && i < state.turnOrder.length; i++) {
    if (getPlayer(state, state.turnOrder[i])?.connected) pos++;
  }
  return (state.round - 1) * live + Math.max(1, pos);
}
