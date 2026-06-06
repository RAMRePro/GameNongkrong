"use client";

import { EMOTES } from "../lib/constants";

interface Props {
  onEmote: (id: string) => void;
}

export default function EmoteBar({ onEmote }: Props) {
  return (
    <div className="panel pointer-events-auto flex items-center gap-1 rounded-2xl px-2 py-1.5">
      {EMOTES.map((e) => (
        <button
          key={e.id}
          onClick={() => onEmote(e.id)}
          title={e.label}
          className="btn-pop grid h-9 w-9 place-items-center rounded-xl text-lg hover:bg-cream-2"
        >
          {e.emoji}
        </button>
      ))}
    </div>
  );
}
