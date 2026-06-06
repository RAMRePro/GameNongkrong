"use client";

export interface Toast {
  id: number;
  text: string;
  kind: "info" | "error";
}

interface Props {
  toasts: Toast[];
}

export default function Toasts({ toasts }: Props) {
  return (
    <div className="pointer-events-none fixed left-1/2 top-16 z-50 flex -translate-x-1/2 flex-col items-center gap-1.5">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`animate-pop rounded-full px-4 py-1.5 text-sm font-semibold text-white shadow-lg ${
            t.kind === "error" ? "bg-brand-dark" : "bg-ink/90"
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
