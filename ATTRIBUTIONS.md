# Attributions

NONGKRONG sengaja dibikin tanpa aset pihak ketiga berbayar maupun gratis yang perlu atribusi khusus. Hampir semuanya digambar atau disintesis langsung di dalam kode.

## Art / grafis

- **Sprite karakter** (8 karakter, animasi jalan 4 arah, pewarnaan baju): digambar prosedural di `game/sprites.ts`. Tidak ada sprite sheet eksternal.
- **Ruangan, lantai, tembok, furniture** (meja, sofa, jukebox, rak buku, tanaman, dll): digambar prosedural di `game/engine.ts`.
- **Favicon**: SVG pixel buatan sendiri di `public/favicon.svg`.

Tidak ada aset dari game komersial (termasuk tileset Stardew Valley). Gambar referensi yang dipakai pemilik proyek hanya sebagai acuan gaya, bukan disalin.

## Audio

- **SFX dan musik latar**: disintesis sepenuhnya pakai Web Audio API di `lib/audio.ts`. Tidak ada file audio.

## Font

- **Press Start 2P** dan **Nunito**: dimuat lewat `next/font/google`. Keduanya berlisensi SIL Open Font License (OFL), bebas dipakai termasuk untuk web yang dideploy.

## Library

Lihat `package.json`. Semuanya open source (Next.js, React, Tailwind CSS, PartyKit, partysocket, nanoid).

## Konten kartu

Pertanyaan dan prompt di `data/decks.json` ditulis orisinal untuk proyek ini (Bahasa Indonesia).
