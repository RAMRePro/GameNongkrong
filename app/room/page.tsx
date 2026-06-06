"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useLocalIdentity } from "../../hooks/useLocalIdentity";
import { useRoom } from "../../hooks/useRoom";
import { normalizeRoomCode } from "../../lib/ids";
import { audio } from "../../lib/audio";
import { MUSIC_TRACKS, emoteById } from "../../lib/constants";
import { getDeck } from "../../lib/decks";
import {
  activePlayerId,
  getPlayer,
  turnNumber,
  totalTurns,
  type Avatar,
  type Player,
} from "../../lib/state";
import type { InteractableKind } from "../../lib/map";
import type { ClientMessage } from "../../lib/protocol";

import GameCanvas, { type GameEngineApi } from "../../game/GameCanvas";
import NameAvatarSetup from "../../components/NameAvatarSetup";
import TopBar from "../../components/TopBar";
import PlayerList from "../../components/PlayerList";
import LobbyPanel from "../../components/LobbyPanel";
import HostSettings from "../../components/HostSettings";
import TurnBanner from "../../components/TurnBanner";
import DeckPicker from "../../components/DeckPicker";
import CardModal from "../../components/CardModal";
import EmoteBar from "../../components/EmoteBar";
import ReactionStream, { type Reaction } from "../../components/ReactionStream";
import ResultsScreen from "../../components/ResultsScreen";
import Toasts, { type Toast } from "../../components/Toasts";
import Chat, { type ChatMessage } from "../../components/Chat";
import { HelpModal, AboutModal, DecksModal } from "../../components/InfoModals";

type ModalKind = "settings" | "help" | "about" | "decks" | null;

const KONAMI = [
  "arrowup",
  "arrowup",
  "arrowdown",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowleft",
  "arrowright",
  "b",
  "a",
];

function RoomInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomId = normalizeRoomCode(searchParams.get("id") ?? "");

  const { token, identity, saveIdentity, ready } = useLocalIdentity();

  // ---- ephemeral UI state ----
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [modal, setModal] = useState<ModalKind>(null);
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [kicked, setKicked] = useState(false);

  const engineApiRef = useRef<GameEngineApi | null>(null);
  const seq = useRef(1);
  const selfIdRef = useRef("");
  const playersRef = useRef<Player[]>([]);
  const chatOpenRef = useRef(false);
  const musicIndexRef = useRef(0);

  const addToast = useCallback((text: string, kind: Toast["kind"] = "info") => {
    const id = seq.current++;
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  const addReaction = useCallback((name: string, emoteId: string) => {
    const emoji = emoteById(emoteId)?.emoji;
    if (!emoji) return;
    const id = seq.current++;
    setReactions((r) => [...r, { id, name, emoji }]);
    setTimeout(() => setReactions((r) => r.filter((x) => x.id !== id)), 1500);
  }, []);

  const addChat = useCallback((name: string, text: string, self: boolean) => {
    const id = seq.current++;
    setChat((c) => [...c.slice(-60), { id, name, text, self }]);
    if (!self && !chatOpenRef.current) setUnread((u) => u + 1);
  }, []);

  // ---- room connection events (read live values via refs; stable enough) ----
  const events = {
    onMoved: (pid: string, x: number, y: number, facing: Player["facing"]) =>
      engineApiRef.current?.setTarget(pid, x, y, facing),
    onEmote: (pid: string, emote: string) => {
      engineApiRef.current?.pushEmote(pid, emote);
      audio.sfx("emote");
      const name = playersRef.current.find((p) => p.id === pid)?.name ?? "?";
      addReaction(name, emote);
    },
    onChat: (pid: string, name: string, text: string) =>
      addChat(name, text, pid === selfIdRef.current),
    onAnnounce: (text: string) => addToast(text, "info"),
    onError: (_code: string, message: string) => {
      addToast(message, "error");
      audio.sfx("error");
    },
    onKicked: () => setKicked(true),
    onCardDrawn: () => audio.sfx("draw"),
    onGameStarted: () => {
      audio.sfx("start");
      addToast("Urutan giliran udah diacak! 🔀", "info");
    },
  };

  const { state, selfId, status, send } = useRoom(
    roomId,
    token,
    identity?.name,
    identity?.avatar,
    events,
  );

  // keep refs in sync for the network event handlers (read off render path)
  useEffect(() => {
    selfIdRef.current = selfId;
  }, [selfId]);
  useEffect(() => {
    playersRef.current = state?.players ?? [];
  }, [state]);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);

  // ---- derived ----
  const me = state ? getPlayer(state, selfId) : undefined;
  const isHost = !!state && state.hostId === selfId;
  const activeId = state ? activePlayerId(state) : null;
  const active = state && activeId ? getPlayer(state, activeId) : undefined;
  const isMyTurn = !!activeId && activeId === selfId;
  const settings = state?.settings;
  const currentCard = state?.currentCard ?? null;

  // ---- SFX on turn change + game end ----
  const prevActive = useRef<string | null>(null);
  const prevPhase = useRef<string>("lobby");
  useEffect(() => {
    if (state?.phase === "playing") {
      if (activeId && activeId !== prevActive.current) {
        if (prevActive.current !== null) audio.sfx("turn");
        prevActive.current = activeId;
      }
    } else {
      prevActive.current = null;
    }
    if (state && state.phase !== prevPhase.current) {
      if (state.phase === "ended") audio.sfx("win");
      prevPhase.current = state.phase;
    }
  }, [state, activeId]);

  // ---- konami easter egg ----
  const konami = useRef<string[]>([]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      konami.current.push(e.key.toLowerCase());
      if (konami.current.length > KONAMI.length) konami.current.shift();
      if (KONAMI.every((k, i) => konami.current[i] === k)) {
        konami.current = [];
        engineApiRef.current?.party();
        audio.sfx("win");
        addToast("🎉 MODE PARTY! Semua loncat!", "info");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addToast]);

  // returning users skip the setup screen (which unlocks audio), so unlock on the
  // first real gesture instead, otherwise network-driven SFX stay silent on load
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // ---- actions ----
  const sendMsg = useCallback((m: ClientMessage) => send(m), [send]);

  const onEnter = useCallback(
    (name: string, avatar: Avatar) => {
      audio.unlock();
      saveIdentity(name, avatar);
    },
    [saveIdentity],
  );

  const onMove = useCallback(
    (x: number, y: number, facing: Player["facing"]) => sendMsg({ type: "move", x, y, facing }),
    [sendMsg],
  );

  const onInteract = useCallback(
    (kind: InteractableKind) => {
      audio.sfx("click");
      switch (kind) {
        case "table":
          if (state?.phase === "lobby") {
            if (isHost) setModal("settings");
            else sendMsg({ type: "setReady", ready: !me?.ready });
          }
          break;
        case "jukebox": {
          musicIndexRef.current = (musicIndexRef.current + 1) % MUSIC_TRACKS.length;
          const track = MUSIC_TRACKS[musicIndexRef.current];
          audio.startMusic(track.id);
          setMusicOn(track.id !== "off");
          addToast(`🎵 ${track.label}`, "info");
          break;
        }
        case "counter":
          addToast("Nyemil dulu 🍿", "info");
          sendMsg({ type: "emote", emote: "love" });
          break;
        case "bookshelf":
          setModal("about");
          break;
        case "board":
          setModal("help");
          break;
        case "photowall":
          setModal("decks");
          break;
      }
    },
    [state?.phase, isHost, me?.ready, sendMsg, addToast],
  );

  const onEmoteClick = useCallback((id: string) => sendMsg({ type: "emote", emote: id }), [sendMsg]);
  const onSendChat = useCallback((text: string) => sendMsg({ type: "chat", text }), [sendMsg]);
  const toggleChat = useCallback(() => {
    setChatOpen((o) => {
      if (!o) setUnread(0);
      return !o;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      audio.setMuted(next);
      if (next) setMusicOn(false);
      else if (MUSIC_TRACKS[musicIndexRef.current].id !== "off") setMusicOn(true);
      return next;
    });
  }, []);

  // ---- render gates ----
  if (!ready) {
    return <Center>Memuat...</Center>;
  }

  if (!roomId) {
    return (
      <Center>
        <p className="mb-3">Kode ruangan tidak valid.</p>
        <button onClick={() => router.push("/")} className="btn-pop rounded-xl bg-brand px-4 py-2 font-bold text-white">
          Balik ke depan
        </button>
      </Center>
    );
  }

  if (kicked) {
    return (
      <Center>
        <div className="text-4xl">👋</div>
        <p className="my-3 font-bold">Kamu dikeluarkan dari ruangan ini.</p>
        <button onClick={() => router.push("/")} className="btn-pop rounded-xl bg-brand px-4 py-2 font-bold text-white">
          Balik ke depan
        </button>
      </Center>
    );
  }

  if (!identity) {
    return (
      <main className="flex min-h-full items-center justify-center p-4">
        <NameAvatarSetup roomId={roomId} onEnter={onEnter} submitLabel="Masuk Ruangan" />
      </main>
    );
  }

  const showScores =
    !!settings && settings.scoringMode === "poin" && state?.phase !== "lobby";

  return (
    <main className="fixed inset-0 overflow-hidden">
      {/* game world */}
      <div className="absolute inset-0">
        <GameCanvas
          players={state?.players ?? []}
          selfId={selfId}
          activeId={activeId}
          musicOn={musicOn}
          onMove={onMove}
          onInteract={onInteract}
          apiRef={engineApiRef}
        />
      </div>

      {/* connecting veil */}
      {!state && (
        <div className="absolute inset-0 grid place-items-center bg-ink/30">
          <div className="panel animate-pop rounded-2xl px-5 py-3 font-bold text-ink">
            Nyambung ke ruangan {roomId}...
          </div>
        </div>
      )}

      {/* HUD */}
      <div className="pointer-events-none absolute inset-0 p-3">
        <div className="flex items-start justify-between gap-2">
          <TopBar
            roomId={roomId}
            status={status}
            isHost={isHost}
            canOpenSettings={state?.phase === "lobby"}
            muted={muted}
            onToggleMute={toggleMute}
            onOpenSettings={() => setModal("settings")}
            onOpenHelp={() => setModal("help")}
            onLeave={() => router.push("/")}
          />
          {state && (
            <PlayerList
              players={state.players}
              hostId={state.hostId}
              selfId={selfId}
              activeId={activeId}
              showReady={state.phase === "lobby"}
              showScores={showScores}
              isHost={isHost}
              onKick={(pid) => sendMsg({ type: "kick", playerId: pid })}
            />
          )}
        </div>

        {/* top-center: turn banner while playing */}
        {state?.phase === "playing" && (
          <div className="mt-2 flex justify-center">
            <TurnBanner
              active={active}
              isMyTurn={isMyTurn}
              round={state.round}
              totalRounds={state.settings.totalRounds}
              turnNumber={turnNumber(state)}
              totalTurns={totalTurns(state)}
            />
          </div>
        )}

        {/* bottom row */}
        <div className="absolute inset-x-0 bottom-0 p-3">
          <div className="mb-2 flex justify-center">
            <ReactionStream reactions={reactions} />
          </div>

          {/* lobby panel */}
          {state?.phase === "lobby" && settings && (
            <div className="mb-2 flex justify-center">
              <LobbyPanel
                isHost={isHost}
                ready={!!me?.ready}
                connectedCount={state.players.filter((p) => p.connected).length}
                enabledDeckCount={settings.enabledDeckIds.length}
                totalRounds={settings.totalRounds}
                scoringMode={settings.scoringMode}
                onToggleReady={() => sendMsg({ type: "setReady", ready: !me?.ready })}
                onStart={() => sendMsg({ type: "startGame" })}
                onOpenSettings={() => setModal("settings")}
              />
            </div>
          )}

          <div className="flex items-end justify-between gap-2">
            <EmoteBar onEmote={onEmoteClick} />
            <Chat
              messages={chat}
              unread={unread}
              open={chatOpen}
              onToggle={toggleChat}
              onSend={onSendChat}
            />
          </div>
        </div>
      </div>

      {/* deck picker for the active player */}
      {state?.phase === "playing" && isMyTurn && !currentCard && settings && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-4">
          <div className="pointer-events-auto">
            <DeckPicker
              enabledDeckIds={settings.enabledDeckIds}
              deckPick={settings.deckPick}
              onDraw={(deckId) => sendMsg({ type: "drawCard", deckId })}
            />
          </div>
        </div>
      )}

      {/* card modal */}
      {state?.phase === "playing" && currentCard && settings && (
        <CardModal
          card={currentCard}
          deck={getDeck(currentCard.deckId)}
          drawnBy={getPlayer(state, currentCard.drawnByPlayerId)}
          isMyTurn={isMyTurn}
          scoringMode={settings.scoringMode}
          myVote={state.currentVotes[selfId]}
          votesCount={Object.keys(state.currentVotes).length}
          onReveal={() => sendMsg({ type: "revealAnswer" })}
          onEndTurn={() => sendMsg({ type: "endTurn" })}
          onVote={(value) => sendMsg({ type: "vote", value })}
        />
      )}

      {/* results */}
      {state?.phase === "ended" && settings && (
        <ResultsScreen
          players={state.players}
          scoringMode={settings.scoringMode}
          stats={state.stats}
          isHost={isHost}
          onPlayAgain={() => sendMsg({ type: "playAgain" })}
          onChangeSettings={() => {
            sendMsg({ type: "playAgain" });
            setTimeout(() => setModal("settings"), 150);
          }}
        />
      )}

      {/* modals */}
      {modal === "settings" && isHost && settings && (
        <HostSettings
          settings={settings}
          canStart={!!state && state.players.filter((p) => p.connected).length >= 2}
          onPatch={(patch) => sendMsg({ type: "updateSettings", settings: patch })}
          onStart={() => {
            sendMsg({ type: "startGame" });
            setModal(null);
          }}
          onAddCustomCard={(deckId, text) =>
            sendMsg({
              type: "addCustomCard",
              deckId,
              card: { id: "", type: "question", text },
            })
          }
          onClose={() => setModal(null)}
        />
      )}
      {modal === "help" && <HelpModal onClose={() => setModal(null)} />}
      {modal === "about" && <AboutModal onClose={() => setModal(null)} />}
      {modal === "decks" && settings && (
        <DecksModal enabledDeckIds={settings.enabledDeckIds} onClose={() => setModal(null)} />
      )}

      <Toasts toasts={toasts} />
    </main>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-full items-center justify-center p-4">
      <div className="panel rounded-2xl px-6 py-5 text-center text-ink">{children}</div>
    </main>
  );
}

// useSearchParams must live under a Suspense boundary for static export.
export default function RoomPage() {
  return (
    <Suspense fallback={<Center>Memuat...</Center>}>
      <RoomInner />
    </Suspense>
  );
}
