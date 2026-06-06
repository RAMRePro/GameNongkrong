"use client";

import Modal from "./Modal";
import { deckInfos } from "../lib/decks";

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Cara Main" emoji="📖" onClose={onClose}>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          Gerak pakai <b>WASD</b> atau <b>tombol panah</b>. Karaktermu jalan keliling ruangan.
        </li>
        <li>
          Deketin objek (meja, jukebox, papan) lalu pencet <b>E</b> buat interaksi.
        </li>
        <li>
          Kumpul di <b>meja tengah</b>. Host pencet <b>Mulai</b> kalau semua udah siap.
        </li>
        <li>
          Tiap giliran: pemain aktif <b>tarik kartu</b>, baca, lalu <b>jawab dengan suara</b> ke
          temen-temen. Kelar, pencet <b>Selesai</b>.
        </li>
        <li>
          Yang lain bebas <b>kasih emote</b> biar makin rame. Ada juga chat.
        </li>
        <li>
          Mode <b>Santai</b>: gak ada menang-menangan. Mode <b>Poin</b>: temen voting tiap
          jawaban, ada papan skor.
        </li>
      </ul>
      <p className="mt-3 rounded-xl bg-cream-2 px-3 py-2 text-xs">
        Psst: coba ketik kode rahasia panah-panah ala game jadul di dalam ruangan 👀
      </p>
    </Modal>
  );
}

export function AboutModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Tentang" emoji="📚" onClose={onClose}>
      <p>
        <b>NONGKRONG</b> itu ruangan nongkrong pixel buat main bareng temen lewat browser.
        Terinspirasi Gather Town disilang party game kartu obrolan.
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-xs">
        <li>Semua art digambar prosedural lewat kode (nol aset berbayar).</li>
        <li>Suara disintesis pakai Web Audio (nol file audio).</li>
        <li>Realtime pakai PartyKit, web di Vercel. Semuanya tier gratis.</li>
        <li>Tanpa akun, tanpa email. Identitas cuma nama plus karakter.</li>
      </ul>
      <p className="mt-3 text-xs text-ink-soft">
        Dibikin buat seru-seruan. Selamat nongkrong! 🛋️
      </p>
    </Modal>
  );
}

export function DecksModal({
  enabledDeckIds,
  onClose,
}: {
  enabledDeckIds: string[];
  onClose: () => void;
}) {
  const decks = deckInfos();
  return (
    <Modal title="Deck di Ruangan" emoji="🖼️" onClose={onClose}>
      <p className="mb-3 text-xs">Yang menyala lagi aktif di ruangan ini:</p>
      <div className="grid grid-cols-1 gap-1.5">
        {decks.map((d) => {
          const on = enabledDeckIds.includes(d.id);
          return (
            <div
              key={d.id}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 ${
                on ? "text-white" : "bg-white/50 text-ink-soft opacity-70"
              }`}
              style={on ? { background: d.color } : undefined}
            >
              <span className="text-lg">{d.emoji}</span>
              <div className="flex-1">
                <div className="text-sm font-bold">{d.name}</div>
                <div className="text-[10px] opacity-90">{d.description}</div>
              </div>
              <span className="text-xs font-bold">{on ? "ON" : "off"}</span>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
