/**
 * ============================================================================
 *  FINALE-AUDIO.JS — Musik Latar Babak 6 + Analisis Real-time (Web Audio API)
 * ============================================================================
 *  Alur:  <audio>  →  MediaElementSource  →  AnalyserNode  →  fadeGain  →  muteGain  →  speaker
 *
 *  - start()  : HARUS dipanggil langsung dari event klik (diatur di app.js → goToScene)
 *               agar tidak diblokir kebijakan autoplay browser. Musik mulai dari detik 0
 *               dengan fade-in halus.
 *  - update(dt): dipanggil tiap frame oleh space.js, mengembalikan level musik:
 *        energy : 0..1, lambat & halus → mengatur kecepatan rotasi (piano pelan → orkestra)
 *        pulse  : 0..1, cepat          → kilau bintang & denyut nebula
 *  - Mode cadangan otomatis:
 *        "envelope"  : jika AnalyserNode tidak bisa dipakai (mis. index.html dibuka via file://,
 *                      browser membisukan MediaElementSource) → memakai profil energi lagu
 *                      di finale-envelope.js, musik tetap terdengar normal.
 *        "synthetic" : jika file lagu tidak ditemukan → denyut lembut buatan.
 * ============================================================================
 */

window.FinaleAudio = (function () {
  let ctx = null;
  let audio = null;
  let analyser = null;
  let fadeGain = null;
  let muteGain = null;
  let timeBuf = null;
  let freqBuf = null;

  let mode = "idle"; // idle | analyser | envelope | synthetic
  let active = false; // Babak 6 sedang aktif
  let muted = false;
  let userPaused = false;
  let failed = false; // lagu gagal dimuat / autoplay ditolak
  let timeline = 0; // detik "alur musik" (dipakai untuk memunculkan konstelasi)
  let stopTimer = null;
  const listeners = [];

  // Fade manual dipakai bila tidak memakai GainNode (mode envelope)
  const manual = { v: 0, to: 0, rate: 0 };

  const lv = { energy: 0, pulse: 0, bass: 0 };
  let fastE = 0;
  let lastPlaying = false;

  const conf = () => (window.BIRTHDAY_CONFIG && window.BIRTHDAY_CONFIG.finale) || {};
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const emit = () => listeners.forEach((fn) => fn(getState()));

  function getState() {
    return { playing: isPlaying(), muted, mode, active };
  }

  function isPlaying() {
    if (audio && !failed) return !audio.paused && !audio.ended && audio.readyState >= 2;
    return active && !userPaused; // mode synthetic dianggap "berputar"
  }

  function referenceLevel() {
    const c = conf();
    if (c.energyReference) return c.energyReference;
    if (window.FINALE_ENVELOPE && window.FINALE_ENVELOPE.reference) return window.FINALE_ENVELOPE.reference;
    return 0.235;
  }

  function buildGraph() {
    const AC = window.AudioContext || window.webkitAudioContext;
    // file:// → browser membisukan MediaElementSource (origin dianggap lintas-asal)
    if (!AC || location.protocol === "file:") return false;
    try {
      ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      analyser.minDecibels = -90;
      analyser.maxDecibels = -20;
      fadeGain = ctx.createGain();
      muteGain = ctx.createGain();
      fadeGain.gain.value = 0;
      muteGain.gain.value = muted ? 0 : 1;
      src.connect(analyser);
      analyser.connect(fadeGain);
      fadeGain.connect(muteGain);
      muteGain.connect(ctx.destination);
      timeBuf = new Uint8Array(analyser.fftSize);
      freqBuf = new Uint8Array(analyser.frequencyBinCount);
      return true;
    } catch (err) {
      console.warn("AnalyserNode tidak tersedia, memakai profil energi cadangan:", err);
      ctx = null;
      analyser = null;
      return false;
    }
  }

  function createAudio(url) {
    audio = new Audio();
    audio.preload = "auto";
    audio.src = url;
    audio.addEventListener("error", () => {
      console.warn("Lagu Babak 6 tidak bisa dimuat:", url);
      failed = true;
      mode = "synthetic";
      emit();
    });
    audio.addEventListener("ended", emit);
    audio.addEventListener("play", emit);
    audio.addEventListener("pause", emit);

    if (buildGraph()) mode = "analyser";
    else mode = window.FINALE_ENVELOPE ? "envelope" : "synthetic";
  }

  function fadeTo(target, seconds) {
    if (fadeGain && ctx) {
      const g = fadeGain.gain;
      const now = ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(target, now + Math.max(0.01, seconds));
    } else if (audio) {
      manual.to = target;
      manual.rate = Math.abs(target - audio.volume) / Math.max(0.01, seconds);
      manual.v = audio.volume;
    }
  }

  /** Mulai musik Babak 6. Panggil langsung dari event klik. */
  function start() {
    const c = conf();
    clearTimeout(stopTimer);
    active = true;
    userPaused = false;
    failed = false;
    timeline = 0;
    fastE = 0;
    lv.energy = lv.pulse = lv.bass = 0;

    const url = (c.audioUrl || "").trim();
    if (!url) {
      mode = "synthetic";
      failed = true;
      emit();
      return;
    }

    if (!audio) createAudio(url);
    audio.loop = !!c.loop;
    audio.muted = muted && !fadeGain; // di mode GainNode, mute lewat muteGain
    try {
      audio.currentTime = 0;
    } catch (e) {
      /* abaikan */
    }

    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});

    const vol = c.volume != null ? c.volume : 0.85;
    const fadeIn = c.fadeInSeconds != null ? c.fadeInSeconds : 4;
    if (fadeGain) {
      fadeGain.gain.cancelScheduledValues(ctx.currentTime);
      fadeGain.gain.setValueAtTime(0, ctx.currentTime);
    } else {
      audio.volume = 0;
    }
    fadeTo(vol, fadeIn);

    const p = audio.play();
    if (p && p.catch) {
      p.catch((err) => {
        console.warn("Autoplay ditolak browser:", err);
        failed = true;
        mode = "synthetic";
        emit();
      });
    }
    emit();
  }

  /** Hentikan musik dengan fade-out (saat meninggalkan Babak 6). */
  function stop() {
    active = false;
    if (!audio) {
      emit();
      return;
    }
    const out = conf().fadeOutSeconds != null ? conf().fadeOutSeconds : 1.2;
    fadeTo(0, out);
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => {
      if (!active && audio) audio.pause();
      emit();
    }, out * 1000 + 80);
  }

  /** Play/Pause. Mengembalikan true bila sekarang sedang berputar. */
  function togglePlay() {
    if (!active) return false;
    if (audio && !failed) {
      if (audio.paused) {
        if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
        audio.play().catch(() => {});
        userPaused = false;
      } else {
        audio.pause();
        userPaused = true;
      }
    } else {
      userPaused = !userPaused;
    }
    emit();
    return !userPaused;
  }

  function setMuted(flag) {
    muted = !!flag;
    if (muteGain && ctx) {
      muteGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.04);
    } else if (audio) {
      audio.muted = muted;
    }
    emit();
  }

  // ---------------------------------------------------------------- analisis
  function readAnalyser() {
    analyser.getByteTimeDomainData(timeBuf);
    let sum = 0;
    for (let i = 0; i < timeBuf.length; i++) {
      const v = (timeBuf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / timeBuf.length);

    analyser.getByteFrequencyData(freqBuf);
    // ±20–250 Hz → bin 1..11 (lebar bin ≈ 21.5 Hz pada 44.1 kHz)
    const binHz = ctx.sampleRate / analyser.fftSize;
    const hi = Math.max(2, Math.round(250 / binHz));
    let b = 0;
    for (let i = 1; i <= hi; i++) b += freqBuf[i];
    b = b / hi / 255;
    return { energy: clamp01(rms / referenceLevel()), bass: clamp01((b - 0.4) / 0.45) };
  }

  function readEnvelope() {
    const env = window.FINALE_ENVELOPE;
    let t = timeline;
    if (audio && audio.loop && audio.duration) t = t % audio.duration;
    const x = t / env.step;
    const i = Math.floor(x);
    const a = env.values[i];
    const b = env.values[i + 1];
    if (a == null) return { energy: 0, bass: 0 };
    const e = b == null ? a : a + (b - a) * (x - i);
    return { energy: clamp01(e), bass: clamp01(e * 0.9) };
  }

  function readSynthetic() {
    const e = 0.2 + 0.25 * (0.5 + 0.5 * Math.sin(timeline * 0.12 - 1.2));
    return { energy: e, bass: e };
  }

  /** Dipanggil tiap frame. Mengembalikan {energy, pulse, bass} yang sudah dihaluskan. */
  function update(dt) {
    dt = Math.min(Math.max(dt, 0), 0.1);

    // Fade manual (mode tanpa GainNode)
    if (!fadeGain && audio && manual.rate > 0) {
      const dir = Math.sign(manual.to - audio.volume);
      let v = audio.volume + dir * manual.rate * dt;
      if ((dir > 0 && v >= manual.to) || (dir < 0 && v <= manual.to)) {
        v = manual.to;
        manual.rate = 0;
      }
      audio.volume = clamp01(v);
    }

    // Beri tahu UI (tombol play/pause) bila status berputar berubah
    const nowPlaying = isPlaying();
    if (nowPlaying !== lastPlaying) {
      lastPlaying = nowPlaying;
      emit();
    }

    // Alur waktu musik
    const audioOk = audio && !failed;
    if (!audioOk) {
      if (active && !userPaused) timeline += dt;
    } else if (!audio.paused && audio.readyState >= 3) {
      timeline = audio.currentTime;
    }

    // Baca level mentah
    let raw = { energy: 0, bass: 0 };
    if (active || (audio && !audio.paused)) {
      if (mode === "analyser" && audioOk && isPlaying()) raw = readAnalyser();
      else if (mode === "envelope" && audioOk && isPlaying()) raw = readEnvelope();
      else if (!audioOk && active && !userPaused) raw = readSynthetic();
    }

    // Halus: naik ±1.5 dtk, turun ±2.5 dtk → rotasi tidak tersentak
    const kUp = 1 - Math.exp(-dt / 1.5);
    const kDown = 1 - Math.exp(-dt / 2.5);
    lv.energy += (raw.energy - lv.energy) * (raw.energy > lv.energy ? kUp : kDown);

    // Denyut cepat untuk kilau & nebula
    const fUp = 1 - Math.exp(-dt / 0.07);
    const fDown = 1 - Math.exp(-dt / 0.45);
    fastE += (raw.energy - fastE) * (raw.energy > fastE ? fUp : fDown);
    lv.bass += (raw.bass - lv.bass) * (raw.bass > lv.bass ? fUp : fDown);
    lv.pulse = clamp01(0.62 * fastE + 0.38 * lv.bass);

    return lv;
  }

  return {
    start,
    stop,
    update,
    togglePlay,
    setMuted,
    isMuted: () => muted,
    isPlaying,
    getTimeline: () => timeline,
    /** Lompat ke detik tertentu (untuk pengujian / pratinjau). */
    seek: (sec) => {
      if (audio && !failed) audio.currentTime = sec;
      else timeline = sec;
    },
    getMode: () => mode,
    getLevels: () => lv,
    onChange: (fn) => listeners.push(fn),
  };
})();
