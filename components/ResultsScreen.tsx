"use client";

import AvatarSprite from "./AvatarSprite";
import { getDeck } from "../lib/decks";
import type { Player, RoomStats } from "../lib/state";

interface Props {
  players: Player[];
  scoringMode: "santai" | "poin";
  stats: RoomStats;
  isHost: boolean;
  onPlayAgain: () => void;
  onChangeSettings: () => void;
}

export default function ResultsScreen({
  players,
  scoringMode,
  stats,
  isHost,
  onPlayAgain,
  onChangeSettings,
}: Props) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const winner = ranked[0];
  const topDeck = Object.entries(stats.deckCounts).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/55 p-4">
      <div className="panel animate-pop w-[min(94vw,540px)] rounded-3xl p-6 text-center">
        <div className="text-4xl">🎉</div>
        <h2 className="font-pixel text-lg text-brand">Selesai!</h2>

        {scoringMode === "poin" ? (
          <>
            {winner && (
              <p className="mt-2 text-sm font-bold text-ink">
                Pemenangnya <span className="text-brand">{winner.name}</span> dengan {winner.score} poin 🏆
              </p>
            )}
            <ol className="mt-4 flex flex-col gap-2 text-left">
              {ranked.map((p, i) => (
                <li
                  key={p.id}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                    i === 0 ? "bg-gold/30 ring-2 ring-gold" : "bg-white/50"
                  }`}
                >
                  <span className="w-6 text-center font-extrabold text-ink-soft">
                    {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                  </span>
                  <AvatarSprite sprite={p.avatar.sprite} color={p.avatar.color} scale={1} />
                  <span className="flex-1 truncate font-bold text-ink">{p.name}</span>
                  <span className="rounded-lg bg-cream-2 px-2 py-0.5 font-extrabold text-ink">
                    {p.score}
                  </span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat n={stats.cardsPlayed} label="kartu dimainin" />
            <Stat n={stats.emotesSent} label="emote nyebar" />
            <Stat n={players.length} label="orang nongkrong" />
          </div>
        )}

        {scoringMode === "santai" && (
          <p className="mt-4 text-sm text-ink-soft">
            {stats.cardsPlayed > 0
              ? "Banyak ketawa, banyak cerita. Nongkrong yang sukses 🫶"
              : "Lain kali tarik kartunya ya 😄"}
            {topDeck && getDeck(topDeck[0]) ? (
              <>
                {" "}
                Deck paling laku: <b>{getDeck(topDeck[0])!.name}</b>.
              </>
            ) : null}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {isHost ? (
            <>
              <button
                onClick={onPlayAgain}
                className="btn-pop rounded-xl bg-brand px-5 py-3 font-extrabold text-white"
              >
                Main lagi 🔁
              </button>
              <button
                onClick={onChangeSettings}
                className="btn-pop rounded-xl bg-grape px-5 py-3 font-bold text-white"
              >
                Ganti pengaturan ⚙️
              </button>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Nunggu host buat main lagi...</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl bg-white/50 p-3">
      <div className="font-pixel text-base text-brand">{n}</div>
      <div className="mt-1 text-[11px] text-ink-soft">{label}</div>
    </div>
  );
}
