"use client";

import { useEffect } from "react";

interface Props {
  title: string;
  emoji?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

export default function Modal({ title, emoji, onClose, children, maxWidth = "max-w-md" }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/50 p-4"
      onClick={onClose}
    >
      <div
        className={`panel animate-pop w-full ${maxWidth} rounded-2xl p-5`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
            {emoji && <span>{emoji}</span>}
            {title}
          </h2>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="btn-pop grid h-8 w-8 place-items-center rounded-full bg-cream-2 text-ink-soft hover:text-ink"
          >
            ✕
          </button>
        </div>
        <div className="text-sm text-ink-soft">{children}</div>
      </div>
    </div>
  );
}
