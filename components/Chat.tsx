"use client";

import { useEffect, useRef, useState } from "react";
import { CHAT_MAX } from "../lib/constants";

export interface ChatMessage {
  id: number;
  name: string;
  text: string;
  self: boolean;
}

interface Props {
  messages: ChatMessage[];
  unread: number;
  open: boolean;
  onToggle: () => void;
  onSend: (text: string) => void;
}

export default function Chat({ messages, unread, open, onToggle, onSend }: Props) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, open]);

  function send() {
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText("");
  }

  if (!open) {
    return (
      <button
        onClick={onToggle}
        className="btn-pop pointer-events-auto relative grid h-11 w-11 place-items-center rounded-2xl border-2 border-cream-2 bg-cream/95 text-xl shadow"
        title="Chat"
      >
        💬
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="panel pointer-events-auto flex h-72 w-72 flex-col rounded-2xl">
      <div className="flex items-center justify-between border-b-2 border-cream-2 px-3 py-2">
        <span className="text-sm font-extrabold text-ink">💬 Chat</span>
        <button onClick={onToggle} className="text-ink-soft hover:text-ink" title="Tutup">
          ✕
        </button>
      </div>
      <div ref={listRef} className="scroll-soft flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
        {messages.length === 0 && (
          <p className="mt-6 text-center text-xs text-ink-soft">Belum ada chat. Sapa dong 👋</p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`text-sm ${m.self ? "text-right" : "text-left"}`}>
            <span className="text-[10px] font-bold text-ink-soft">{m.self ? "kamu" : m.name}</span>
            <div
              className={`inline-block max-w-[85%] rounded-xl px-2.5 py-1 ${
                m.self ? "bg-brand text-white" : "bg-cream-2 text-ink"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 border-t-2 border-cream-2 p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          maxLength={CHAT_MAX}
          placeholder="Ketik pesan..."
          className="min-w-0 flex-1 rounded-lg border-2 border-cream-2 bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
        />
        <button
          onClick={send}
          className="btn-pop shrink-0 rounded-lg bg-brand px-3 py-1.5 text-sm font-bold text-white"
        >
          Kirim
        </button>
      </div>
    </div>
  );
}
