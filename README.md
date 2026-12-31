# Interactive Birthday Web Experience (6 Babak Sinematik)

Aplikasi web ucapan ulang tahun satu halaman (single-page experience) yang responsif, halus, dan tanpa perlu build step—cukup buka `index.html` langsung di browser.

## Cara Menjalankan
1. Buka file `index.html` di browser modern (Chrome, Edge, Safari, Firefox).
2. Untuk analisis musik real-time penuh (AnalyserNode), jalankan lewat server lokal: `python3 -m http.server 8000` lalu buka `http://localhost:8000`. Jika `index.html` dibuka langsung (file://), browser memblokir AnalyserNode, jadi otomatis dipakai profil energi lagu (`finale-envelope.js`); musik tetap berbunyi dan rotasi tetap mengikuti dinamika.
3. Untuk hasil terbaik (font, GSAP, dan Three.js 3D), pastikan tersambung ke internet saat pertama kali dibuka. Bila offline, animasi CSS & fallback Canvas 2D tetap berjalan otomatis.

## Cara Kustomisasi (Cukup Edit `config.js`)
Seluruh konten dipusatkan di file **`config.js`**:
- **Teks ucapan & tombol**: ubah `texts` dan `recipientName` / `senderName`.
- **Foto (bagian 4)**: dipilih sendiri oleh penerima, disimpan hanya di browser perangkatnya (`photos.js`), tidak dikirim ke mana pun. Teks privasi: `upload.privacyNote`.
- **Lagu**: isi `music.audioUrl`. Jika kosong, dipakai melodi kotak musik.
- **Video motion graphic (bagian 3)**: taruh file di `assets/`, lalu isi `motionVideo.src`.
- **Surat Ucapan (Babak 5)**: ubah `letter.salutation`, `letter.paragraphs`, `letter.closing`, dan `letter.signature`.
- **Teks Galaksi 3D (Babak 6)**: ubah daftar string di `galaxyTexts`.

## Babak 6 — Musik, Konstelasi & Foto
- **Lagu**: `config.js → finale.audioUrl` (default `assets/finale-space.mp3`). Mulai otomatis dengan fade-in saat tombol di Babak 5 diklik. Atur `volume`, `fadeInSeconds`, `loop`.
- **Rotasi mengikuti musik**: `finale.rotation` (`min` saat piano pelan, `max` saat orkestra, `smoothing` = kehalusan). `finale.glow` mengatur kilau bintang & denyut nebula.
- **Lubang hitam**: pengganti kue di pusat galaksi (cakram akresi berputar, cincin cahaya, halo). Jumlah partikel cakram: `performance.desktopDiskParticles` / `mobileDiskParticles`. Putarannya ikut dinamika musik.
- **Kamera**: seret = putar 360° & miring (±86°); tombol ⟲ ⟳ memutar 90°; tombol mata = pandangan dari atas; cubit/gulir = zoom.
- **Konstelasi (satu rasi gabungan: Capricorn + "18" + "CBA")**: `finale.constellation` — `revealAt`, `fadeSeconds`, `angle`/`radius`/`height`/`scale`, `ageText`, `initialsText`. Di HP tersusun bertumpuk, di layar lebar mendatar. Tombol "Konstelasi" memfokuskan kamera.
- **Bintang berkelip & meteor**: otomatis (kilau acak, kilat 4 sudut pada bintang besar).

## Fitur Interaktif Lain
- **Efek sentuhan**: `fx` (jejak kilau, debu emas, getar). Kode di `ambient.js`.
- **Balon (Babak 3)**: ketuk untuk memecahkan; pesan di `balloonMessages`.
- **Tiup lilin & harapan (Babak 3)**: teks di `wish`. Harapan tersimpan di browser (localStorage) dan menjadi bintang di galaksi Babak 6.
- Penanda urutan babak (titik-titik) dihapus agar penerima tidak tahu jumlah babak.
- **Foto di finale**: kubus/polaroid mengorbit dan tombol 📷 Fotomu.
- Jika lagu diganti: `finale-envelope.js` (profil energi cadangan) boleh dihapus.

## Efek tambahan
- `flowers-burst.js`: ledakan ratusan bunga (atur di `config.js → flowerBurst`).
- `warp.js`: transisi kecepatan cahaya menuju bagian terakhir.
- `deepspace.js`: bintang halus, sabuk bebatuan, komet bergerak.
- Video bagian 3: `assets/video-ucapan.mp4`; isi tulisan di bawahnya pada `motionVideo.caption`.
- Tiup lilin menerbangkan lampion (`celebrate.js`).
