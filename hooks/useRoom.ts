"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createPartyKitTransport, isTransportConfigured, type Transport } from "../lib/transport";
import type { ClientMessage } from "../lib/protocol";
import type { RoomState, Facing, Avatar } from "../lib/state";

export type ConnStatus = "connecting" | "online" | "offline";

export interface RoomEvents {
  onMoved?: (pid: string, x: number, y: number, facing: Facing) => void;
  onEmote?: (pid: string, emote: string) => void;
  onChat?: (pid: string, name: string, text: string) => void;
  onAnnounce?: (text: string) => void;
  onError?: (code: string, message: string) => void;
  onKicked?: () => void;
  onCardDrawn?: () => void;
  onGameStarted?: (order: string[]) => void;
}

/**
 * Connects to the room and keeps a local RoomState. High-frequency movement is
 * applied to a ref and forwarded via events (to the engine) without re-rendering;
 * everything else replaces React state (low frequency).
 */
export function useRoom(
  roomId: string,
  token: string | null,
  name: string | undefined,
  avatar: Avatar | undefined,
  events: RoomEvents,
) {
  const [state, setState] = useState<RoomState | null>(null);
  const [selfId, setSelfId] = useState("");
  // initialize lazily so we never call setState synchronously inside the effect
  const [status, setStatus] = useState<ConnStatus>(() =>
    isTransportConfigured() ? "connecting" : "offline",
  );
  const stateRef = useRef<RoomState | null>(null);
  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);
  const transportRef = useRef<Transport | null>(null);

  const sprite = avatar?.sprite;
  const color = avatar?.color;

  useEffect(() => {
    if (!token || !name || !sprite || !color) return;
    if (!isTransportConfigured()) {
      // status was initialized to "offline"; just surface a hint (no setState here)
      eventsRef.current.onError?.(
        "no_host",
        "Server realtime belum diset (NEXT_PUBLIC_PARTYKIT_HOST). Jalankan `npm run party:dev` untuk lokal.",
      );
      return;
    }
    const joinAvatar: Avatar = { sprite, color };
    const t = createPartyKitTransport({ roomId, clientToken: token });
    transportRef.current = t;

    t.onOpen(() => {
      setStatus("online");
      t.send({ type: "join", name, avatar: joinAvatar });
    });
    t.onClose(() => setStatus("offline"));
    t.onMessage((msg) => {
      const ev = eventsRef.current;
      switch (msg.type) {
        case "welcome":
          setSelfId(msg.selfId);
          break;
        case "roomState":
          stateRef.current = msg.state;
          setState(msg.state);
          break;
        case "playerMoved": {
          const s = stateRef.current;
          if (s) {
            const p = s.players.find((pl) => pl.id === msg.playerId);
            if (p) {
              p.x = msg.x;
              p.y = msg.y;
              p.facing = msg.facing;
            }
          }
          ev.onMoved?.(msg.playerId, msg.x, msg.y, msg.facing);
          break;
        }
        case "emote":
          ev.onEmote?.(msg.playerId, msg.emote);
          break;
        case "chat":
          ev.onChat?.(msg.playerId, msg.name, msg.text);
          break;
        case "announce":
          ev.onAnnounce?.(msg.text);
          break;
        case "cardDrawn":
          ev.onCardDrawn?.();
          break;
        case "gameStarted":
          ev.onGameStarted?.(msg.turnOrder);
          break;
        case "kicked":
          ev.onKicked?.();
          break;
        case "error":
          ev.onError?.(msg.code, msg.message);
          break;
      }
    });

    // status starts at "connecting"; the socket's open/close callbacks update it.
    t.connect();
    return () => {
      t.disconnect();
      transportRef.current = null;
    };
  }, [roomId, token, name, sprite, color]);

  const send = useCallback((msg: ClientMessage) => {
    transportRef.current?.send(msg);
  }, []);

  return { state, selfId, status, send };
}
