# Labirin Senja — Jalan Pulang

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/mocherfantri/labirin-senja/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/mocherfantri/labirin-senja/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

> Entri untuk bounty make.fun "Make the best maze game".

Game labirin 2D berbahasa Indonesia dari file statis murni
(HTML/CSS/JS, tanpa library, tanpa network). Senja turun di kampung
kopi: kamu pembawa lentera yang harus pulang melewati labirin bata.
Kumpulkan **kunci emas**, hindari **penjaga bayangan** yang mengejar,
dan capai **gerbang keluar bercahaya** sebelum lentera padam.
Peta di kanan terisi selangkah demi selangkah ke mana pun lenteramu
pernah menerangi — labirinnya terlihat, jalan keluarnya ditandai,
perjalanannya dihitung waktu dan langkahnya.

## Fitur

- **5 level** labirin prosedural yang makin besar (Gang Warung →
  Gerbang Fajar), masing-masing dengan kunci, penjaga, dan jam sendiri.
- **Peta yang terisi** seiring penjelajahan, lengkap dengan persen
  terjelajah, penanda gerbang, kunci, penjaga, dan posisimu.
- **Penjaga bayangan** yang berpatroli lalu mengejar lewat
  pathfinding BFS saat kamu dekat; kena = hilang nyawa.
- **Biji kopi** untuk skor, **hati** untuk nyawa, **lari cepat**
  (dash), dan **petunjuk** jejak cahaya berbayar skor.
- **3 tingkat kesulitan** (Santai / Normal / Sulit), skor terbaik
  tersimpan, jeda, ulang, dan suara prosedural WebAudio
  (pad senja + petik pentatonik ala gamelan, tanpa file audio).
- Labirin bisa diulang persis dengan `?seed=N`.

## Cara main

- **WASD / Panah** — berjalan
- **Klik / sentuh** — jalan otomatis ke titik itu (pathfinding)
- **SHIFT / SPASI** — lari cepat (dash)
- **H** — petunjuk jejak cahaya (-300 skor)
- **P** — jeda · **R** — ulang · **M** — suara · **1/2/3** — kesulitan

## Menjalankan

```sh
node serve.ts
# buka http://localhost:8080
```

Screenshot memakai preset `?shot=cover|play|chase|win&seed=20261212`.

## Menyerahkan

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` menyalin `game/` dan `screenshots/` ke direktori output dan
menulis `dossier.json` dengan pustaka `vendor/makefun-game.ts`.

## Struktur

- `game/index.html` — kanvas 1280×720
- `game/styles.css` — tata letak halaman
- `game/src/config.js` — level, kesulitan, skor, warna
- `game/src/random.js` — RNG ber-seed (mulberry32)
- `game/src/maze.js` — generator labirin (backtracker + braiding), BFS
- `game/src/audio.js` — semua suara disintesis WebAudio
- `game/src/input.js` — keyboard + mouse/sentuh
- `game/src/game.js` — aturan: kunci, gerbang, penjaga, peta, skor
- `game/src/render.js` — semua gambar: bata, lentera, peta, HUD
- `game/src/main.js` — loop frame + preset `?shot=`
- `main.ts` — program penyerahan
- `screenshots/` — 4 screenshot render asli dari game

## Lisensi

MIT — lihat `LICENSE`.
