// Realtime transport behind a small interface so the provider (PartyKit today,
// Supabase/etc. tomorrow) is swappable without touching game logic.
// This module is CLIENT-ONLY (uses the browser WebSocket via partysocket).
import { PartySocket } from "partysocket";
import type { ClientMessage, ServerMessage } from "./protocol";
import { parseServerMessage } from "./protocol";

export interface Transport {
  connect(): void;
  send(msg: ClientMessage): void;
  onMessage(handler: (msg: ServerMessage) => void): void;
  onOpen(handler: () => void): void;
  onClose(handler: () => void): void;
  disconnect(): void;
}

/** Resolve the PartyKit host. Priority: explicit env var, then (in production)
 *  the same origin that served the page (works when PartyKit serves the web app
 *  itself), then the local dev server. */
export function partyKitHost(): string {
  const env = process.env.NEXT_PUBLIC_PARTYKIT_HOST;
  if (env && env.length > 0) return env;
  if (process.env.NODE_ENV !== "production") return "127.0.0.1:1999";
  // production: served from the PartyKit domain, so the party is same-origin
  if (typeof window !== "undefined" && window.location.host) return window.location.host;
  return "";
}

export function isTransportConfigured(): boolean {
  return partyKitHost().length > 0;
}

export interface PartyKitTransportOptions {
  roomId: string;
  clientToken: string;
  host?: string;
}

export function createPartyKitTransport(opts: PartyKitTransportOptions): Transport {
  const host = opts.host ?? partyKitHost();
  let socket: PartySocket | null = null;
  let messageHandler: ((msg: ServerMessage) => void) | null = null;
  let openHandler: (() => void) | null = null;
  let closeHandler: (() => void) | null = null;

  return {
    connect() {
      if (socket) return;
      socket = new PartySocket({
        host,
        room: opts.roomId,
        // The token rides as a query param; the server maps it to a stable player.
        query: { token: opts.clientToken },
      });
      socket.addEventListener("open", () => openHandler?.());
      socket.addEventListener("close", () => closeHandler?.());
      socket.addEventListener("message", (event: MessageEvent) => {
        const data = typeof event.data === "string" ? event.data : "";
        const msg = parseServerMessage(data);
        if (msg) messageHandler?.(msg);
      });
    },
    send(msg: ClientMessage) {
      // partysocket buffers/sends; guard against pre-connect calls.
      if (socket && socket.readyState === socket.OPEN) {
        socket.send(JSON.stringify(msg));
      }
    },
    onMessage(handler) {
      messageHandler = handler;
    },
    onOpen(handler) {
      openHandler = handler;
    },
    onClose(handler) {
      closeHandler = handler;
    },
    disconnect() {
      socket?.close();
      socket = null;
    },
  };
}
