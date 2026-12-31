/**
 * ============================================================================
 *  CONFIG.JS — Pusat Kustomisasi Konten Ucapan Ulang Tahun
 * ============================================================================
 *  Ubah semua teks, tautan lagu, dan video langsung di file ini tanpa
 *  menyentuh logika animasi.
 * ============================================================================
 */

window.BIRTHDAY_CONFIG = {
  // Identitas & Teks Utama
  recipientName: "Some1",
  senderName: "Dari Seseorang",
  dateLabel: "31 Desember 2026",

  texts: {
    scene1Hint: "Ketuk amplop untuk membuka kejutan",
    scene2Prompt: "Tap the gift box for a surprise",
    scene2Sub: "Ada sesuatu yang menarik di dalam",
    scene3Title: "Happy Birthday!",
    scene3Subtitle: "Callista  Bintang Apsari",
    scene3Button: "Lanjut",
    scene4Title: "Abadikan Momenmu",
    scene4Hint: "Kirim foto favoritmu, nanti ada kejutan untuknya ✨",
    scene4Button: "Buka Surat Spesial",
    scene5Hint: "Ketuk segel hati untuk membaca surat",
    scene5Button: "Menuju Bintang Bintang",
    scene6Title: "Across the Stars, With You",
    scene6Subtitle: "Seret untuk memutar 360°, cubit atau gulir untuk zoom",
  },

  // BAGIAN 4 — foto dipilih sendiri oleh penerima; tidak dikirim ke mana pun.
  upload: {
    privacyNote:
      "🔒 Foto ini hanya bisa dilihat olehmu sendiri. Foto tidak dikirim ke siapa pun (termasuk pembuat web ini), hanya tersimpan di browser perangkat ini, dan bisa kamu hapus kapan saja.",
    maxPhotos: 8,
  },

  // Widget Musik (isi `audioUrl` dengan file .mp3 lokal atau link langsung;
  // jika kosong, otomatis memutar melodi kotak musik lembut buatan Web Audio API)
  music: {
    title: "Golden Birthday Serenade",
    artist: "Music Box Edition",
    audioUrl: "",
    durationLabel: "01:45",
  },

  // Video motion graphic (Bagian 3). Simpan file di folder assets/ lalu isi src,
  // mis. "assets/video-ucapan.mp4" (file .html animasi juga bisa). Kosong = kartu disembunyikan.
  motionVideo: {
    label: "▶ Tonton Videonya",
    src: "assets/video-ucapan.mp4",
    caption: "Maaf pake suara AI karena audioku kurang jelas.", // tulisan di bawah video; kosong = tidak tampil
  },

  // Isi Surat Ucapan (Babak 5)
  letter: {
    salutation: "Untuk Callista Bintang Apsari,",
    paragraphs: [
      "Selamat ulang tahun! Selamat bertambah usia dan menjadi lebih dewasa, kamu sungguh hebat sudah melewati banyak hal. Maaf ya, aku hanya bisa membantumu dan mendoakan dalam diam.",
      "Terima kasih sudah hadir dihidupku. Mungkin ini hal sederhana yang bisa ku berikan untukmu, maaf aku tak pandai merangkai kata dan mengungkap rasa.",
      "I will always support you! Tidak perlu bersedih tentang IPK yang kamu peroleh, kamu sudah berusaha sebaik mungkin. Semoga tidurmu teratur, semoga nasimu selalu hangat dan tidak ada yang meminjam embermu tanpa dikembalikan. Di antara butiran debu angkasa, aku bersyukur bisa bertemu Callista.",
    ],
    closing: "Happy 18th Birthday,",
    signature: "Some1",
  },

  // Teks Tipografi Bercahaya yang Mengorbit di Galaksi (Babak 6)
  galaxyTexts: [
    "Happy Birthday",
    "18th",
    "Callista",
    "Bintang",
    "01.01.2027",
  ],

  // Kado berlapis (Bagian 2): teks untuk tiap lapisan
  giftLayers: [
    { prompt: "Tap the gift box for a surprise", sub: "Ada sesuatu yang menarik di dalam" },
    { prompt: "Eh, masih ada kado!", sub: "Coba buka lagi" },
    { prompt: "Satu lagi…", sub: "Yang ini isinya kejutan" },
  ],

  // Ledakan bunga Babak 1
  flowerBurst: {
    mobileSize: 108,      // ukuran bunga di HP (px); makin kecil = makin banyak bunganya
    desktopSize: 176,     // ukuran bunga di laptop/PC
    spread: 3.4,          // detik sampai bunga memenuhi layar
    hold: 1.3,            // jeda menikmati bunga sebelum pindah
  },

  // Efek kilau emas yang mengikuti jari/kursor + debu cahaya melayang (Babak 1–5)
  fx: { sparkleTrail: true, dust: true, vibrate: true },

  // Pesan acak saat balon di Babak 3 dipecahkan
  balloonMessages: [
    "Selamat ulang tahun! 🎉",
    "Sehat selalu ☀️",
    "Semoga panjang umur ✨",
    "Wish u all the best 💛",
    "Have fun! 🌻",
    "Terima kasih sudah hadir 🤍",
  ],

  // Tiup lilin & tulis harapan (jadi bintang di galaksi Babak 6)
  wish: {
    button: "🕯 Tiup Lilin & Buat Harapan",
    title: "Buat satu harapan",
    sub: "Tulis harapanmu — nanti ia jadi bintang di galaksi.",
    placeholder: "Harapanku tahun ini…",
    save: "Jadikan bintang ✨",
    skip: "Lewati",
    toast: "Harapanmu kini menjadi bintang di galaksi ✨",
    starLabel: "Harapanmu",
  },

  // ==========================================================================
  //  BABAK 6 — FINALE LUAR ANGKASA (musik, rotasi, konstelasi)
  // ==========================================================================
  finale: {
    // Lagu instrumen latar. Ganti path ini kalau ingin lagu lain.
    audioUrl: "assets/finale-space.mp3",
    volume: 0.85,          // 0..1, volume akhir setelah fade-in
    fadeInSeconds: 4,      // fade-in halus saat masuk Babak 6
    fadeOutSeconds: 1.2,   // fade-out saat meninggalkan Babak 6
    loop: false,           // false = lagu berhenti di akhir, galaksi kembali tenang

    // Referensi kekerasan lagu (RMS) = "energi 100%". Untuk lagu lain boleh dibiarkan
    // atau disesuaikan; lagu yang lebih pelan → angka lebih kecil.
    energyReference: 0.235,

    // Kecepatan putar galaksi (radian/detik). Piano pelan → min, orkestra penuh → max.
    rotation: {
      min: 0.03,
      max: 0.17,
      smoothing: 1.4,      // detik; makin besar makin mulus / lambat bereaksi
    },

    // Seberapa kuat bintang & nebula berkilau mengikuti musik (0 = mati)
    glow: { stars: 1, nebula: 1 },

    // SATU konstelasi gabungan: Capricorn + angka "18" + huruf "CBA", langsung tampil bersama.
    // Di layar lebar tersusun mendatar, di HP tersusun menumpuk. revealAt = detik ke-berapa di lagu
    // mulai muncul (fade-in selama fadeSeconds). angle/radius/height = posisi di sekitar black hole.
    constellation: {
      label: "Konstelasi",
      ageText: "18",
      initialsText: "CBA",
      revealAt: 2,
      fadeSeconds: 8,
      angle: -90,
      radius: 15,
      height: 5.5,
      scale: 1.15,
    },
  },

  // Opsi Performa Partikel (otomatis menyesuaikan layar ponsel)
  performance: {
    desktopStars: 2600,
    mobileStars: 1200,
    desktopGalaxyParticles: 3400,
    mobileGalaxyParticles: 1600,
    desktopDiskParticles: 9000,   // cakram akresi black hole
    mobileDiskParticles: 4200,
  },
};
