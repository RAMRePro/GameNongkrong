// Pure-ish game logic operating on a single mutable RoomState owned by the server.
// Kept here (not inline in party/) so the rules are isomorphic and easy to review.
// Relative imports only. No browser/Node APIs.
import {
  type RoomState,
  type Player,
  type Avatar,
  type GameSettings,
  activePlayerId,
  getPlayer,
  connectedPlayers,
} from "./state";
import { DEFAULT_SETTINGS, MIN_PLAYERS } from "./constants";
import { spawnPoint } from "./map";

export function createInitialState(roomId: string): RoomState {
  return {
    roomId,
    phase: "lobby",
    hostId: "",
    players: [],
    settings: { ...DEFAULT_SETTINGS, enabledDeckIds: [...DEFAULT_SETTINGS.enabledDeckIds] },
    turnOrder: [],
    currentTurnIndex: 0,
    round: 1,
    currentCard: null,
    currentVotes: {},
    stats: { cardsPlayed: 0, emotesSent: 0, deckCounts: {} },
  };
}

export function makePlayer(
  id: string,
  name: string,
  avatar: Avatar,
  joinedAt: number,
  spawnIndex: number,
): Player {
  const sp = spawnPoint(spawnIndex);
  return {
    id,
    name,
    avatar,
    x: sp.x,
    y: sp.y,
    facing: "up",
    ready: false,
    score: 0,
    connected: true,
    joinedAt,
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function canStartGame(state: RoomState): boolean {
  return connectedPlayers(state).length >= MIN_PLAYERS;
}

/** Begin a game: shuffle the connected players into a fixed turn order. */
export function startGame(state: RoomState, rng: () => number = Math.random): void {
  const ids = connectedPlayers(state)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id);
  state.turnOrder = shuffle(ids, rng);
  state.phase = "playing";
  state.round = 1;
  state.currentTurnIndex = 0;
  state.currentCard = null;
  state.currentVotes = {};
  for (const p of state.players) p.score = 0;
  state.stats = { cardsPlayed: 0, emotesSent: state.stats.emotesSent, deckCounts: {} };
}

/**
 * Advance to the next present + connected player, wrapping rounds and ending the
 * game after totalRounds. Skips players who left or are disconnected so the game
 * never freezes on a missing person.
 */
export function advanceTurn(state: RoomState): { ended: boolean } {
  state.currentCard = null;
  state.currentVotes = {};
  const n = state.turnOrder.length;
  if (n === 0) {
    state.phase = "ended";
    return { ended: true };
  }
  // Step forward until we land on a valid active player, at most a full extra lap.
  for (let steps = 0; steps <= n; steps++) {
    state.currentTurnIndex++;
    if (state.currentTurnIndex >= n) {
      state.currentTurnIndex = 0;
      state.round++;
      if (state.round > state.settings.totalRounds) {
        state.phase = "ended";
        return { ended: true };
      }
    }
    const pid = state.turnOrder[state.currentTurnIndex];
    const p = getPlayer(state, pid);
    if (p && p.connected) return { ended: false };
  }
  // Nobody connected to take a turn.
  state.phase = "ended";
  return { ended: true };
}

/** In poin mode, fold the current turn's votes into the active player's score. */
export function foldVotesIntoScore(state: RoomState): number {
  if (state.settings.scoringMode !== "poin") return 0;
  const activeId = activePlayerId(state);
  if (!activeId) return 0;
  let total = 0;
  for (const v of Object.values(state.currentVotes)) total += v;
  const p = getPlayer(state, activeId);
  if (p) p.score += total;
  return total;
}

/** Pick the next host: the connected player who has been here longest. */
export function pickNewHost(state: RoomState): string | null {
  const candidates = connectedPlayers(state).sort((a, b) => a.joinedAt - b.joinedAt);
  return candidates.length > 0 ? candidates[0].id : null;
}

/** A player joining mid-game is appended to the end of the turn order. */
export function ensureInTurnOrder(state: RoomState, playerId: string): void {
  if (state.phase === "playing" && !state.turnOrder.includes(playerId)) {
    state.turnOrder.push(playerId);
  }
}

/** Sanitize a partial settings update from the host into safe bounds. */
export function sanitizeSettings(
  current: GameSettings,
  patch: Partial<GameSettings>,
  validDeckIds: string[],
): GameSettings {
  const next: GameSettings = { ...current };
  if (Array.isArray(patch.enabledDeckIds)) {
    const valid = patch.enabledDeckIds.filter((id) => validDeckIds.includes(id));
    // never allow zero decks enabled
    next.enabledDeckIds = valid.length > 0 ? valid : current.enabledDeckIds;
  }
  if (typeof patch.totalRounds === "number") {
    next.totalRounds = Math.max(1, Math.min(6, Math.round(patch.totalRounds)));
  }
  if (patch.scoringMode === "santai" || patch.scoringMode === "poin") {
    next.scoringMode = patch.scoringMode;
  }
  if (typeof patch.maxPlayers === "number") {
    next.maxPlayers = Math.max(2, Math.min(8, Math.round(patch.maxPlayers)));
  }
  if (patch.deckPick === "active_choice" || patch.deckPick === "random") {
    next.deckPick = patch.deckPick;
  }
  return next;
}

export function finalScores(state: RoomState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of state.players) out[p.id] = p.score;
  return out;
}
