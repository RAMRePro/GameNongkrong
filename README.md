# 🛋️ NONGKRONG

**Nongkrong bareng temen, tapi di browser.** Ruangan pixel ala Gather Town disilang party game kartu obrolan. Buka link, jalan-jalan jadi karakter pixel, kumpul di meja tengah, terus main kartu receh bareng. Tanpa akun, tanpa install, cukup share link.

> Dibikin buat seru-seruan. Gratis 0 rupiah, semua jalan di tier gratis.

![status](https://img.shields.io/badge/build-passing-2ea44f) ![cost](https://img.shields.io/badge/biaya-Rp0-2ea44f) ![akun](https://img.shields.io/badge/akun-nggak%20perlu-d9603b)

---

## ✨ Fitur

- **Masuk dalam 30 detik.** Buat ruangan, dapat kode lucu (cth: `INDOMIE-4821`), share linknya. Temen tinggal buka, ketik nama, pilih karakter, gas.
- **Ruangan pixel yang bisa dijelajah.** Gerak pakai WASD / panah, nabrak tembok sama furniture, jalan tembus temen biar gak saling ngeblok.
- **Objek interaktif.** Deketin objek lalu pencet **E**: meja (mulai game), jukebox (ganti musik), papan (cara main), rak buku (tentang), dinding foto (deck aktif), meja cemilan (nyemil 🍿).
- **Game kartu giliran tanpa dadu.** Urutan diacak sekali di awal, lalu muter sampai jumlah ronde habis. Pemain aktif tarik kartu, baca, jawab dengan suara, pencet Selesai.
- **10 deck, 100+ kartu (Bahasa Indonesia).** Dari ngobrol dalam sampai brainrot mode. Host bisa nyalain/matiin deck dan nambah kartu sendiri.
- **7 tipe kartu.** Pertanyaan, lebih pilih mana, pernah gak pernah, tebak-tebakan (ada reveal jawaban), hot take, pilih satu, tantangan.
- **Emote meme + chat.** 😂 💀 🔥 ❤️ 😱 👏 🗿 🤡 nyembur di atas kepala. Plus chat ringan.
- **Dua mode skor.** Santai (tanpa menang-menangan) atau Poin (voting + papan skor + pemenang).
- **Anti freeze.** Reconnect pas refresh (balik ke kursi semula), host pindah otomatis kalau host keluar, giliran auto-skip kalau pemain aktif ngilang.
- **Bumbu meme.** Kode ruangan receh, tombol nama acak kocak, easter egg rahasia di dalam ruangan 👀

## 🧱 Teknologi

| Lapisan | Pilihan |
|---|---|
| Web | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 |
| Render game | Canvas 2D buatan sendiri (lihat catatan di bawah) |
| Realtime | PartyKit (1 ruangan = 1 server stateful, authoritative) |
| Audio | Web Audio API (SFX + musik disintesis, tanpa file) |
| Art | Sprite + ruangan digambar prosedural lewat kode |
| Font | Press Start 2P + Nunito (OFL, via `next/font`) |

**Catatan render:** dokumen desain awalnya nyaranin PixiJS, tapi karena semua art digambar prosedural, dipakai **Canvas 2D** buatan sendiri. Hasilnya pixel tetap tajam (integer scaling + `imageSmoothingEnabled=false`) tapi tanpa risiko SSR/WebGL/bundle, jadi build lebih aman buat deploy. Logika render tetap di folder `game/` seperti rencana awal.

## 💸 Kenapa Rp0

- **Web + realtime** di-host bareng oleh **PartyKit** (platform fee gratis) di atas **Cloudflare Workers + Durable Objects** yang punya **free tier** (100k request/hari, DO gratis). Web-nya di-export jadi statis dan disajikan PartyKit, server room-nya jalan di Worker yang sama. Ruangan efemeral, tanpa storage persisten, jadi jauh di bawah batas gratis. (Vercel Hobby tetap bisa dipakai buat web kalau mau, juga gratis.)
- **Art** digambar kode (nol aset berbayar), **audio** disintesis (nol lisensi), **font** OSS.

Tidak ada satu pun layanan berbayar yang dibutuhkan.

## 🚀 Jalanin di lokal

```bash
npm install

# jalanin web + server realtime sekaligus
npm run dev:all
# atau dua terminal terpisah:
#   npm run dev         (Next.js  -> http://localhost:3000)
#   npm run party:dev   (PartyKit -> http://localhost:1999)
```

Buka `http://localhost:3000`. Mau tes multiplayer? Buka link ruangan yang sama di beberapa tab / device.

> Di lokal, kalau `NEXT_PUBLIC_PARTYKIT_HOST` belum diset, client otomatis nyambung ke `127.0.0.1:1999`.

## 🌐 Deploy (1 perintah, semua gratis)

Web DAN realtime di-host sekaligus oleh PartyKit (web di-export jadi statis ke `out/`,
lalu disajikan PartyKit bareng server room-nya). Jadi cukup satu deploy, tanpa Vercel:

```bash
npm run deploy        # = next build (hasil ke out/) lalu partykit deploy
```

Pertama kali bakal minta login GitHub (gratis, buat PartyKit/Cloudflare). Setelah sukses,
buka URL yang dikasih, contoh `https://nongkrong.<username>.partykit.dev/`. Selesai,
bagikan linknya, nongkrong. Tiap mau update, jalanin `npm run deploy` lagi.

> Karena web dan party satu domain, client otomatis nyambung ke origin yang sama,
> jadi `NEXT_PUBLIC_PARTYKIT_HOST` tidak perlu diset.

**Alternatif (kalau mau web di Vercel):** set `output: "export"` boleh dimatikan,
deploy web ke Vercel (`vercel` CLI atau import repo), lalu set env
`NEXT_PUBLIC_PARTYKIT_HOST = nongkrong.<username>.partykit.dev` di Vercel, dan tetap
`npx partykit deploy` buat realtime-nya.

## 🎮 Kontrol

| Aksi | Tombol |
|---|---|
| Jalan | `W A S D` atau tombol panah |
| Interaksi objek | `E` (pas deket objek) |
| Chat | tombol 💬 (Enter buat kirim) |
| Emote | bar emote kiri bawah |
| Tutup modal | `Esc` |

## 🗂️ Struktur

```
app/                 # halaman Next.js (landing + ruangan)
components/          # overlay UI (lobby, kartu, daftar pemain, dll)
game/                # engine Canvas 2D + sprite prosedural
hooks/               # useRoom (koneksi+state), useLocalIdentity
lib/                 # SUMBER KEBENARAN bersama (state, protocol, logika ruangan,
                     #   decks, transport, map, audio) dipakai client DAN server
party/               # server PartyKit (authoritative)
data/decks.json      # konten kartu (gampang ditambah)
docs/                # dokumen desain
```

`lib/` diimpor oleh aplikasi Next dan server PartyKit, jadi bentuk state dan protokol pesan tidak pernah beda antara client dan server.

## 🃏 Nambah kartu

Edit `data/decks.json`. Tiap kartu punya `type` (`question`, `would_you_rather`, `never_have_i_ever`, `trivia`, `hot_take`, `this_or_that`, `dare`). Host juga bisa nambah kartu langsung dari dalam ruangan (berlaku untuk sesi itu saja).

## 📜 Skrip

```bash
npm run dev          # Next.js dev
npm run party:dev    # PartyKit dev (realtime lokal)
npm run dev:all      # dua-duanya sekaligus
npm run build        # build produksi
npm run start        # serve hasil build
npm run lint         # eslint
npm run typecheck    # tsc --noEmit
npm run party:deploy # deploy server realtime
```

## 🙏 Kredit

Semua aset digambar/disintesis di dalam proyek. Lihat [ATTRIBUTIONS.md](ATTRIBUTIONS.md). Font lewat Google Fonts (OFL).

## 📄 Lisensi

[MIT](LICENSE). Pakai, ubah, sebarin sesukamu.
