// The wire protocol: every client<->server message is typed here.
// SHARED by client + PartyKit server so they can never drift. Relative imports.
import type { Avatar, Facing, GameSettings, RoomState, Player, CardInPlay } from "./state";
import type { Card } from "./decks";

// ---------- Client -> Server ----------
export type ClientMessage =
  | { type: "join"; name: string; avatar: Avatar } // first connect (also doubles as rejoin)
  | { type: "rejoin" } // reconnect with existing token (name/avatar already known server-side)
  | { type: "move"; x: number; y: number; facing: Facing }
  | { type: "setReady"; ready: boolean }
  | { type: "updateSettings"; settings: Partial<GameSettings> } // host only
  | { type: "startGame" } // host only
  | { type: "drawCard"; deckId: string } // active player only
  | { type: "revealAnswer" } // active player only (trivia)
  | { type: "endTurn" } // active player only
  | { type: "vote"; value: number } // others, poin mode
  | { type: "emote"; emote: string } // anyone
  | { type: "chat"; text: string } // anyone
  | { type: "skipTurn" } // host only
  | { type: "kick"; playerId: string } // host only
  | { type: "endGame" } // host only
  | { type: "playAgain" } // host only
  | { type: "addCustomCard"; deckId: string; card: Card }; // host only (session scoped)

// ---------- Server -> Client ----------
export type ServerMessage =
  | { type: "welcome"; selfId: string } // tells the client which player id is "me"
  | { type: "roomState"; state: RoomState } // full snapshot (join / phase change / most updates)
  | { type: "playerMoved"; playerId: string; x: number; y: number; facing: Facing }
  | { type: "emote"; playerId: string; emote: string }
  | { type: "chat"; playerId: string; name: string; text: string }
  | { type: "announce"; text: string } // ephemeral room announcement (host migration, kicks, etc.)
  | { type: "cardDrawn"; card: CardInPlay } // also reflected in roomState; kept for the draw SFX/animation
  | { type: "gameStarted"; turnOrder: string[] } // for the "urutan giliran" reveal animation
  | { type: "kicked" } // sent to the player being kicked, right before disconnect
  | { type: "error"; code: string; message: string };

export function parseClientMessage(raw: string): ClientMessage | null {
  try {
    const msg = JSON.parse(raw);
    if (msg && typeof msg.type === "string") return msg as ClientMessage;
  } catch {
    // ignore malformed input
  }
  return null;
}

export function parseServerMessage(raw: string): ServerMessage | null {
  try {
    const msg = JSON.parse(raw);
    if (msg && typeof msg.type === "string") return msg as ServerMessage;
  } catch {
    // ignore malformed input
  }
  return null;
}

// Re-export for convenience to consumers importing from protocol.
export type { Player };
