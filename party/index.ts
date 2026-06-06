// PartyKit server: one instance per room, the authoritative source of truth.
// Holds RoomState in memory (rooms are ephemeral; they die when empty).
// Relative imports only (PartyKit's bundler does not read tsconfig path aliases).
import type * as Party from "partykit/server";

import type { ClientMessage, ServerMessage } from "../lib/protocol";
import { parseClientMessage } from "../lib/protocol";
import type { RoomState, Avatar, Facing } from "../lib/state";
import { activePlayerId, getPlayer } from "../lib/state";
import {
  createInitialState,
  makePlayer,
  startGame,
  advanceTurn,
  foldVotesIntoScore,
  pickNewHost,
  ensureInTurnOrder,
  sanitizeSettings,
  canStartGame,
} from "../lib/room-logic";
import type { Card } from "../lib/decks";
import { drawCard, getDeck, ALL_DECKS } from "../lib/decks";
import {
  GRACE_MS,
  EMOTE_COOLDOWN_MS,
  CHAT_COOLDOWN_MS,
  EMOTE_IDS,
  NAME_MAX,
  CHAT_MAX,
  CUSTOM_CARD_MAX,
  RECENT_CARDS_MEMORY,
} from "../lib/constants";
import { isValidSprite, isValidTint, DEFAULT_SPRITE, DEFAULT_TINT } from "../lib/avatars";
import { resolveMove, canStand } from "../lib/map";

const ALL_DECK_IDS: string[] = ALL_DECKS.map((d) => d.id);

export default class NongkrongServer implements Party.Server {
  state: RoomState;
  // session-only side data (kept out of RoomState to keep snapshots small)
  recentCardIds: string[] = [];
  customCardsByDeck: Record<string, Card[]> = {};
  kickedTokens = new Set<string>();
  // score/joinedAt kept across a full grace removal so a long reconnect is not penalized
  archivedPlayers = new Map<string, { score: number; joinedAt: number }>();
  // connection / identity bookkeeping
  connToken = new Map<string, string>(); // connectionId -> player token
  graceTimers = new Map<string, ReturnType<typeof setTimeout>>(); // token -> timer
  lastEmoteAt = new Map<string, number>();
  lastChatAt = new Map<string, number>();
  seq = 1; // logical clock for joinedAt ordering
  customCounter = 1;

  constructor(readonly room: Party.Room) {
    this.state = createInitialState(room.id);
  }

  // ---------- connection lifecycle ----------
  onConnect(conn: Party.Connection, ctx: Party.ConnectionContext) {
    let token = conn.id;
    try {
      const url = new URL(ctx.request.url);
      token = url.searchParams.get("token") || conn.id;
    } catch {
      token = conn.id;
    }
    this.connToken.set(conn.id, token);
    this.send(conn, { type: "welcome", selfId: token });

    const existing = getPlayer(this.state, token);
    if (existing) {
      // reconnect within grace: restore the seat immediately
      this.cancelGrace(token);
      existing.connected = true;
      this.broadcastState();
    } else {
      // not joined yet; let them see the room while they pick a name
      this.send(conn, { type: "roomState", state: this.state });
    }
  }

  onMessage(raw: string, sender: Party.Connection) {
    const token = this.connToken.get(sender.id);
    if (!token) return;
    const msg = parseClientMessage(raw);
    if (!msg) return;
    this.handle(token, sender, msg);
  }

  onClose(conn: Party.Connection) {
    this.handleDisconnect(conn);
  }

  onError(conn: Party.Connection) {
    this.handleDisconnect(conn);
  }

  // ---------- message handling ----------
  private handle(token: string, sender: Party.Connection, msg: ClientMessage) {
    switch (msg.type) {
      case "join":
        return this.handleJoin(token, sender, msg.name, msg.avatar);
      case "rejoin":
        return this.handleRejoin(token, sender);
      case "move":
        return this.handleMove(token, sender, msg.x, msg.y, msg.facing);
      case "setReady":
        return this.handleSetReady(token, !!msg.ready);
      case "updateSettings":
        return this.handleUpdateSettings(token, msg.settings);
      case "startGame":
        return this.handleStartGame(token, sender);
      case "drawCard":
        return this.handleDrawCard(token, sender, msg.deckId);
      case "revealAnswer":
        return this.handleRevealAnswer(token);
      case "endTurn":
        return this.handleEndTurn(token, sender);
      case "vote":
        return this.handleVote(token, msg.value);
      case "emote":
        return this.handleEmote(token, msg.emote);
      case "chat":
        return this.handleChat(token, msg.text);
      case "skipTurn":
        return this.handleSkip(token, sender);
      case "kick":
        return this.handleKick(token, sender, msg.playerId);
      case "endGame":
        return this.handleEndGame(token, sender);
      case "playAgain":
        return this.handlePlayAgain(token, sender);
      case "addCustomCard":
        return this.handleAddCustomCard(token, sender, msg.deckId, msg.card);
      default:
        return;
    }
  }

  private handleJoin(token: string, sender: Party.Connection, name: string, avatar: Avatar) {
    if (this.kickedTokens.has(token)) {
      this.send(sender, { type: "kicked" });
      return this.error(sender, "kicked", "Kamu sudah dikeluarkan dari ruangan ini.");
    }
    const cleanName = sanitizeName(name);
    const cleanAvatar = sanitizeAvatar(avatar);

    const existing = getPlayer(this.state, token);
    if (existing) {
      this.cancelGrace(token);
      existing.connected = true;
      existing.name = cleanName;
      existing.avatar = cleanAvatar;
      ensureInTurnOrder(this.state, token);
      this.broadcastState();
      return;
    }

    // new player: enforce capacity against ALL occupied seats (incl. grace seats),
    // not just connected ones, so a room can never exceed maxPlayers.
    if (this.state.players.length >= this.state.settings.maxPlayers) {
      return this.error(sender, "room_full", "Ruangan penuh. Coba lagi nanti ya.");
    }

    // restore score/joinedAt if this token was removed after a long disconnect
    const archived = this.archivedPlayers.get(token);
    const spawnIndex = this.state.players.length;
    const player = makePlayer(
      token,
      cleanName,
      cleanAvatar,
      archived ? archived.joinedAt : this.seq++,
      spawnIndex,
    );
    if (archived) {
      if (this.state.phase === "playing") player.score = archived.score;
      this.archivedPlayers.delete(token);
    }
    if (this.state.players.length === 0 || this.state.hostId === "") {
      this.state.hostId = token;
    }
    this.state.players.push(player);
    ensureInTurnOrder(this.state, token);
    this.broadcast({ type: "announce", text: `${cleanName} gabung ke ruangan` });
    this.broadcastState();
  }

  private handleRejoin(token: string, sender: Party.Connection) {
    const existing = getPlayer(this.state, token);
    if (existing) {
      this.cancelGrace(token);
      existing.connected = true;
      this.broadcastState();
    } else {
      this.error(sender, "not_joined", "Belum masuk ruangan. Kirim join dulu.");
    }
  }

  private handleMove(
    token: string,
    sender: Party.Connection,
    x: number,
    y: number,
    facing: Facing,
  ) {
    const p = getPlayer(this.state, token);
    if (!p) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const f: Facing =
      facing === "up" || facing === "down" || facing === "left" || facing === "right"
        ? facing
        : p.facing;
    // authoritative clamp + collision (slide along walls)
    const target = canStand(x, y) ? { x, y } : resolveMove(p.x, p.y, x, y);
    p.x = target.x;
    p.y = target.y;
    p.facing = f;
    // relay to everyone except the sender (who predicts locally)
    this.broadcast({ type: "playerMoved", playerId: token, x: p.x, y: p.y, facing: f }, [
      sender.id,
    ]);
  }

  private handleSetReady(token: string, ready: boolean) {
    const p = getPlayer(this.state, token);
    if (!p) return;
    p.ready = ready;
    this.broadcastState();
  }

  private handleUpdateSettings(token: string, patch: Partial<RoomState["settings"]>) {
    if (!this.isHost(token)) return;
    if (this.state.phase !== "lobby") return;
    this.state.settings = sanitizeSettings(this.state.settings, patch, this.allDeckIds());
    this.broadcastState();
  }

  private handleStartGame(token: string, sender: Party.Connection) {
    if (!this.isHost(token)) return this.error(sender, "not_host", "Cuma host yang bisa mulai.");
    if (this.state.phase !== "lobby") return;
    if (!canStartGame(this.state)) {
      return this.error(sender, "too_few", "Minimal 2 pemain buat mulai.");
    }
    this.recentCardIds = [];
    this.archivedPlayers.clear();
    startGame(this.state);
    this.broadcast({ type: "gameStarted", turnOrder: [...this.state.turnOrder] });
    this.broadcastState();
  }

  private handleDrawCard(token: string, sender: Party.Connection, deckId: string) {
    if (this.state.phase !== "playing") return;
    if (activePlayerId(this.state) !== token) {
      return this.error(sender, "not_your_turn", "Belum giliran kamu.");
    }
    if (this.state.currentCard) return; // already drew this turn

    let enabledForDraw: string[];
    if (this.state.settings.deckPick === "random") {
      enabledForDraw = this.state.settings.enabledDeckIds;
    } else {
      if (!this.state.settings.enabledDeckIds.includes(deckId)) {
        return this.error(sender, "deck_disabled", "Deck itu tidak aktif.");
      }
      enabledForDraw = [deckId];
    }

    const result = drawCard(enabledForDraw, this.recentCardIds, this.customCardsByDeck);
    if (!result) return this.error(sender, "no_cards", "Tidak ada kartu di deck itu.");

    this.state.currentCard = {
      deckId: result.deckId,
      card: result.card,
      drawnByPlayerId: token,
      revealedAnswer: false,
    };
    this.recentCardIds.push(result.card.id);
    if (this.recentCardIds.length > RECENT_CARDS_MEMORY) this.recentCardIds.shift();
    this.state.stats.cardsPlayed++;
    this.state.stats.deckCounts[result.deckId] =
      (this.state.stats.deckCounts[result.deckId] ?? 0) + 1;

    this.broadcast({ type: "cardDrawn", card: this.state.currentCard });
    this.broadcastState();
  }

  private handleRevealAnswer(token: string) {
    if (this.state.phase !== "playing") return;
    if (activePlayerId(this.state) !== token) return;
    if (!this.state.currentCard) return;
    if (this.state.currentCard.card.type !== "trivia") return;
    this.state.currentCard.revealedAnswer = true;
    this.broadcastState();
  }

  private handleEndTurn(token: string, sender: Party.Connection) {
    if (this.state.phase !== "playing") return;
    if (activePlayerId(this.state) !== token) {
      return this.error(sender, "not_your_turn", "Belum giliran kamu.");
    }
    foldVotesIntoScore(this.state);
    const { ended } = advanceTurn(this.state);
    if (ended) {
      this.broadcast({ type: "announce", text: "Permainan selesai. Cek hasilnya!" });
    }
    this.broadcastState();
  }

  private handleVote(token: string, value: number) {
    if (this.state.phase !== "playing") return;
    if (this.state.settings.scoringMode !== "poin") return;
    if (!this.state.currentCard) return;
    if (activePlayerId(this.state) === token) return; // active player cannot vote for self
    if (!Number.isFinite(value)) return;
    const v = Math.max(0, Math.min(3, Math.round(value)));
    this.state.currentVotes[token] = v;
    this.broadcastState();
  }

  private handleEmote(token: string, emote: string) {
    if (!EMOTE_IDS.includes(emote)) return;
    const now = Date.now();
    const last = this.lastEmoteAt.get(token) ?? 0;
    if (now - last < EMOTE_COOLDOWN_MS) return;
    this.lastEmoteAt.set(token, now);
    this.state.stats.emotesSent++;
    this.broadcast({ type: "emote", playerId: token, emote });
  }

  private handleChat(token: string, text: string) {
    const p = getPlayer(this.state, token);
    if (!p) return;
    const clean = text.trim().slice(0, CHAT_MAX);
    if (!clean) return;
    const now = Date.now();
    const last = this.lastChatAt.get(token) ?? 0;
    if (now - last < CHAT_COOLDOWN_MS) return;
    this.lastChatAt.set(token, now);
    this.broadcast({ type: "chat", playerId: token, name: p.name, text: clean });
  }

  private handleSkip(token: string, sender: Party.Connection) {
    if (!this.isHost(token)) return this.error(sender, "not_host", "Cuma host yang bisa skip.");
    if (this.state.phase !== "playing") return;
    const skipped = getPlayer(this.state, activePlayerId(this.state) ?? "");
    const { ended } = advanceTurn(this.state);
    if (skipped) this.broadcast({ type: "announce", text: `Giliran ${skipped.name} di-skip` });
    if (ended) this.broadcast({ type: "announce", text: "Permainan selesai. Cek hasilnya!" });
    this.broadcastState();
  }

  private handleKick(token: string, sender: Party.Connection, targetId: string) {
    if (!this.isHost(token)) return this.error(sender, "not_host", "Cuma host yang bisa kick.");
    const target = getPlayer(this.state, targetId);
    if (!target) return;
    this.kickedTokens.add(targetId);
    this.broadcast({ type: "announce", text: `${target.name} dikeluarkan oleh host` });
    // notify + close their sockets
    for (const c of this.room.getConnections()) {
      if (this.connToken.get(c.id) === targetId) {
        this.send(c, { type: "kicked" });
        try {
          c.close();
        } catch {
          // ignore
        }
        this.connToken.delete(c.id);
      }
    }
    this.removePlayer(targetId);
  }

  private handleEndGame(token: string, sender: Party.Connection) {
    if (!this.isHost(token)) return this.error(sender, "not_host", "Cuma host yang bisa akhiri.");
    if (this.state.phase !== "playing") return;
    this.state.phase = "ended";
    this.state.currentCard = null;
    this.broadcast({ type: "announce", text: "Host mengakhiri permainan." });
    this.broadcastState();
  }

  private handlePlayAgain(token: string, sender: Party.Connection) {
    if (!this.isHost(token)) return this.error(sender, "not_host", "Cuma host yang bisa ulang.");
    if (this.state.phase !== "ended") return;
    this.state.phase = "lobby";
    this.state.turnOrder = [];
    this.state.currentTurnIndex = 0;
    this.state.round = 1;
    this.state.currentCard = null;
    this.state.currentVotes = {};
    for (const p of this.state.players) {
      p.ready = false;
      p.score = 0;
    }
    this.recentCardIds = [];
    this.archivedPlayers.clear();
    this.broadcast({ type: "announce", text: "Main lagi! Balik ke lobby." });
    this.broadcastState();
  }

  private handleAddCustomCard(
    token: string,
    sender: Party.Connection,
    deckId: string,
    card: Card,
  ) {
    if (!this.isHost(token)) return;
    const deck = getDeck(deckId);
    if (!deck) return this.error(sender, "bad_deck", "Deck tidak ditemukan.");
    const text = (card?.text ?? "").toString().trim().slice(0, CUSTOM_CARD_MAX);
    if (!text) return;
    const newCard: Card = {
      id: `custom_${deckId}_${this.customCounter++}`,
      type: deck.cards[0]?.type ?? "question",
      text,
    };
    if (Array.isArray(card.options) && card.options.length >= 2) {
      newCard.type = "would_you_rather";
      newCard.options = card.options.slice(0, 2).map((o) => o.toString().slice(0, 80));
    }
    (this.customCardsByDeck[deckId] ??= []).push(newCard);
    this.broadcast({ type: "announce", text: `Kartu baru ditambahkan ke ${deck.name}` });
  }

  // ---------- disconnect / grace / removal ----------
  private handleDisconnect(conn: Party.Connection) {
    const token = this.connToken.get(conn.id);
    this.connToken.delete(conn.id);
    if (!token) return;
    // still connected through another tab?
    if (this.tokenHasLiveConn(token, conn.id)) return;
    const p = getPlayer(this.state, token);
    if (!p) return;
    p.connected = false;
    // Unfreeze the turn the moment the active player drops instead of waiting the
    // full grace window. The seat stays in turnOrder so a reconnect still restores it.
    if (this.state.phase === "playing" && activePlayerId(this.state) === token) {
      const { ended } = advanceTurn(this.state);
      if (ended) this.broadcast({ type: "announce", text: "Permainan selesai. Cek hasilnya!" });
    }
    // broadcastState also reclaims the host seat if this drop left it vacant
    this.broadcastState();
    this.cancelGrace(token);
    const timer = setTimeout(() => this.removePlayer(token), GRACE_MS);
    this.graceTimers.set(token, timer);
  }

  private tokenHasLiveConn(token: string, excludeId: string): boolean {
    for (const c of this.room.getConnections()) {
      if (c.id === excludeId) continue;
      if (this.connToken.get(c.id) === token) return true;
    }
    return false;
  }

  private cancelGrace(token: string) {
    const t = this.graceTimers.get(token);
    if (t) {
      clearTimeout(t);
      this.graceTimers.delete(token);
    }
  }

  private removePlayer(token: string) {
    this.cancelGrace(token);
    const leaving = getPlayer(this.state, token);
    if (!leaving) return;
    const wasHost = this.state.hostId === token;
    const wasActive = activePlayerId(this.state) === token;

    // remember score/seat so a later reconnect (past grace) is not penalized
    this.archivedPlayers.set(token, { score: leaving.score, joinedAt: leaving.joinedAt });

    this.state.players = this.state.players.filter((p) => p.id !== token);
    this.broadcast({ type: "announce", text: `${leaving.name} keluar` });

    // keep the stale id in turnOrder; advanceTurn skips missing/disconnected players
    if (this.state.phase === "playing" && wasActive) {
      const { ended } = advanceTurn(this.state);
      if (ended) this.broadcast({ type: "announce", text: "Permainan selesai. Cek hasilnya!" });
    }
    if (wasHost) {
      const next = pickNewHost(this.state);
      this.state.hostId = next ?? "";
      if (next) {
        const nh = getPlayer(this.state, next);
        if (nh) this.broadcast({ type: "announce", text: `${nh.name} sekarang jadi host` });
      }
    }
    this.broadcastState();
  }

  // ---------- helpers ----------
  private isHost(token: string): boolean {
    return this.state.hostId === token;
  }

  private allDeckIds(): string[] {
    return ALL_DECK_IDS;
  }

  private send(conn: Party.Connection, msg: ServerMessage) {
    conn.send(JSON.stringify(msg));
  }

  private broadcast(msg: ServerMessage, without?: string[]) {
    this.room.broadcast(JSON.stringify(msg), without);
  }

  private broadcastState() {
    // Recover a vacant host seat (e.g. the host was reaped while everyone else was
    // still in grace, leaving hostId empty) as soon as a connected player exists.
    if (this.state.hostId === "" || !getPlayer(this.state, this.state.hostId)) {
      const h = pickNewHost(this.state);
      if (h) this.state.hostId = h;
    }
    this.room.broadcast(JSON.stringify({ type: "roomState", state: this.state } satisfies ServerMessage));
  }

  private error(conn: Party.Connection, code: string, message: string) {
    this.send(conn, { type: "error", code, message });
  }
}

// ---------- module-scope helpers ----------
function sanitizeName(name: string): string {
  const n = (name ?? "").toString().trim().replace(/\s+/g, " ").slice(0, NAME_MAX);
  return n.length > 0 ? n : "Anon";
}

function sanitizeAvatar(avatar: Avatar): Avatar {
  const sprite = avatar && isValidSprite(avatar.sprite) ? avatar.sprite : DEFAULT_SPRITE;
  const color = avatar && isValidTint(avatar.color) ? avatar.color : DEFAULT_TINT;
  return { sprite, color };
}
