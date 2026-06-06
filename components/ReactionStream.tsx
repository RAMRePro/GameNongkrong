"use client";

export interface Reaction {
  id: number;
  name: string;
  emoji: string;
}

interface Props {
  reactions: Reaction[];
}

export default function ReactionStream({ reactions }: Props) {
  if (reactions.length === 0) return null;
  return (
    <div className="pointer-events-none flex flex-col items-center gap-1">
      {reactions.slice(-5).map((r) => (
        <div
          key={r.id}
          className="animate-float rounded-full bg-ink/80 px-3 py-1 text-sm font-semibold text-white shadow"
        >
          {r.emoji} <span className="text-xs opacity-90">{r.name}</span>
        </div>
      ))}
    </div>
  );
}
