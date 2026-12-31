/**
 * ============================================================================
 *  APP.JS — Orkestrator 6 Babak, Transisi Sinematik & Interaksi Widget
 * ============================================================================
 */

(function () {
  const cfg = window.BIRTHDAY_CONFIG;
  const TOTAL_SCENES = 6;
  // Blur layar penuh berat di HP → dikecilkan agar transisi tetap mulus
  const IS_MOBILE = window.innerWidth < 768 || /Android|iPhone|iPad/i.test(navigator.userAgent);
  const bl = (n) => `blur(${IS_MOBILE ? Math.round(n * 0.3) : n}px)`;
  let currentScene = 1;
  let isTransitioning = false;
  let confettiRaf = null;
  let cakeTimer = null;
  let wishTimer = null;

  // Web Audio Music Box synthesizer placeholder (dipakai jika audioUrl kosong)
  let audioCtx = null;
  let musicPlaying = false;
  let musicTimer = null;
  let externalMusicAudio = null;
  let masterMuted = false;

  // Daftar DOM utama
  const scenes = Array.from({ length: TOTAL_SCENES }, (_, i) => document.getElementById(`scene-${i + 1}`));
  const dotsContainer = document.getElementById("progress-dots");
  const radialWipe = document.getElementById("radial-wipe");
  const soundToggle = document.getElementById("sound-toggle");
  const modalBackdrop = document.getElementById("photo-modal");
  const modalBody = document.getElementById("photo-modal-body");

  // ==================== AUDIO HELPERS ====================
  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playNote(freq, duration = 0.45, volume = 0.08) {
    if (masterMuted) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  // Melodi lembut "Happy Birthday" music-box
  const MELODY = [
    [261.63, 0.36], [261.63, 0.24], [293.66, 0.6], [261.63, 0.6], [349.23, 0.6], [329.63, 1.0],
    [261.63, 0.36], [261.63, 0.24], [293.66, 0.6], [261.63, 0.6], [392.0, 0.6], [349.23, 1.0],
    [261.63, 0.36], [261.63, 0.24], [523.25, 0.6], [440.0, 0.6], [349.23, 0.5], [329.63, 0.5], [293.66, 0.9],
    [466.16, 0.36], [466.16, 0.24], [440.0, 0.6], [349.23, 0.6], [392.0, 0.6], [349.23, 1.15],
  ];

  function startMusicBox() {
    const progressEl = document.getElementById("music-progress");
    let idx = 0;
    const step = () => {
      if (!musicPlaying) return;
      const [freq, dur] = MELODY[idx % MELODY.length];
      playNote(freq, dur * 1.15, 0.07);
      if (idx % 2 === 0) playNote(freq * 0.5, dur * 1.35, 0.025);
      if (progressEl) {
        progressEl.style.width = `${((idx % MELODY.length) / (MELODY.length - 1)) * 100}%`;
      }
      idx += 1;
      musicTimer = setTimeout(step, dur * 820);
    };
    step();
  }

  function stopMusicBox() {
    clearTimeout(musicTimer);
    musicTimer = null;
  }

  function toggleMusic(btn) {
    const url = cfg.music.audioUrl && cfg.music.audioUrl.trim();
    musicPlaying = !musicPlaying;
    btn.textContent = musicPlaying ? "❚❚" : "▶";

    if (url) {
      if (!externalMusicAudio) {
        externalMusicAudio = new Audio(url);
        externalMusicAudio.loop = true;
      }
      externalMusicAudio.muted = masterMuted;
      if (musicPlaying) externalMusicAudio.play().catch(() => {});
      else externalMusicAudio.pause();
    } else {
      if (musicPlaying) startMusicBox();
      else stopMusicBox();
    }
  }

  // ==================== MODAL / LIGHTBOX ====================
  function openPhotoModal(photo) {
    if (!photo) return;
    modalBody.innerHTML = "";
    const img = document.createElement("img");
    img.src = photo.url;
    img.alt = "Fotomu";
    img.style.cssText = "max-height:74vh;object-fit:contain;margin:34px 0 0;";
    modalBackdrop.classList.add("is-open");
    modalBody.appendChild(img);
  }

  function openGallery() {
    modalBody.innerHTML = '<div class="gallery-grid"></div>';
    PhotoStore.list().forEach((p) => {
      const img = document.createElement("img");
      img.src = p.url;
      img.alt = "Fotomu";
      img.addEventListener("click", () => openPhotoModal(p));
      modalBody.firstChild.appendChild(img);
    });
    modalBackdrop.classList.add("is-open");
  }

  function closeModal() {
    modalBackdrop.classList.remove("is-open");
    // Hentikan video yang sedang diputar
    if (modalBody.querySelector(".motion-modal")) modalBody.innerHTML = "";
  }

  // ==================== PROGRESS DOTS ====================
  function renderDots() {
    // Penanda/indikator babak sengaja dihilangkan: penerima tidak tahu jumlah babak.
    if (!dotsContainer) return;
    dotsContainer.innerHTML = "";
    const labels = [
      "Amplop Bunga",
      "Kotak Kado",
      "Kue",
      "Foto",
      "Surat Ucapan",
      "Galaksi 3D",
    ];
    for (let i = 1; i <= TOTAL_SCENES; i++) {
      const btn = document.createElement("button");
      btn.className = `progress-dot${i === 1 ? " is-active" : ""}`;
      btn.setAttribute("aria-label", `Babak ${i}: ${labels[i - 1]}`);
      btn.title = `Babak ${i}: ${labels[i - 1]}`;
      btn.addEventListener("click", () => goToScene(i));
      dotsContainer.appendChild(btn);
    }
  }

  function updateDots(idx) {
    if (!dotsContainer) return;
    dotsContainer.querySelectorAll(".progress-dot").forEach((dot, i) => {
      dot.classList.toggle("is-active", i + 1 === idx);
    });
  }

  // ==================== TRANSISI ANTAR BABAK ====================
  function goToScene(targetIdx, options = {}) {
    if (targetIdx < 1 || targetIdx > TOTAL_SCENES) return;
    if (targetIdx === currentScene && !options.force) return;
    if (isTransitioning) return;
    isTransitioning = true;

    // Babak 6: musik latar dimulai LANGSUNG di sini (masih di dalam event klik tombol
    // Babak 5 / titik navigasi) supaya tidak diblokir kebijakan autoplay browser.
    if (targetIdx === 6 && currentScene !== 6 && window.FinaleAudio) {
      window.FinaleAudio.start();
    }

    const prevSceneEl = scenes[currentScene - 1];
    const nextSceneEl = scenes[targetIdx - 1];

    // Berhenti / mulai engine sesuai babak
    if (currentScene === 6 && targetIdx !== 6) {
      window.SpaceFinale.stop();
      if (window.FinaleAudio) window.FinaleAudio.stop();
    }
    if (currentScene === 3 && targetIdx !== 3) {
      stopConfetti();
      endParty();
    }

    const useRadialWipe = Boolean(options.radialWipe);
    const useZoomCosmos = targetIdx === 6 && currentScene === 5;
    const useAlbumShrink = targetIdx === 5 && currentScene === 4;

    const finishSwap = () => {
      prevSceneEl.classList.remove("is-active");
      nextSceneEl.classList.add("is-active");
      document.body.classList.toggle("is-space", targetIdx === 6);
      currentScene = targetIdx;
      updateDots(targetIdx);

      // Reset inline transforms after swap
      if (window.gsap) {
        window.gsap.set([prevSceneEl, nextSceneEl], { clearProps: "filter,transform" });
      }

      onEnterScene(targetIdx);
      setTimeout(() => {
        isTransitioning = false;
      }, 420);
    };

    if (useZoomCosmos && window.Warp) {
      window.Warp.run(finishSwap);
    } else if (useRadialWipe && window.gsap) {
      window.gsap
        .timeline()
        .set(radialWipe, { opacity: 1, clipPath: "circle(0% at 50% 50%)" })
        .to(radialWipe, {
          clipPath: "circle(150% at 50% 50%)",
          duration: 1.9,
          ease: "power2.inOut",
        })
        .add(finishSwap)
        .to(radialWipe, { opacity: 0, duration: 1.3, ease: "power2.out" });
    } else if (useRadialWipe) {
      radialWipe.style.opacity = "1";
      radialWipe.style.transition = "clip-path 1.8s cubic-bezier(0.45,0,0.2,1), opacity 1.2s ease";
      radialWipe.style.clipPath = "circle(150% at 50% 50%)";
      setTimeout(() => {
        finishSwap();
        radialWipe.style.opacity = "0";
        setTimeout(() => {
          radialWipe.style.clipPath = "circle(0% at 50% 50%)";
        }, 1300);
      }, 1750);
    } else if (useZoomCosmos && window.gsap) {
      window.gsap
        .timeline()
        .to(prevSceneEl, {
          scale: 0.72,
          opacity: 0,
          filter: bl(12),
          duration: 0.95,
          ease: "power3.in",
        })
        .add(() => {
          prevSceneEl.classList.remove("is-active");
          nextSceneEl.classList.add("is-active");
          document.body.classList.add("is-space");
          currentScene = 6;
          updateDots(6);
          onEnterScene(6);
          window.gsap.fromTo(
            nextSceneEl,
            { scale: 1.18, opacity: 0, filter: bl(8) },
            {
              scale: 1,
              opacity: 1,
              filter: bl(0),
              duration: 1.25,
              ease: "power3.out",
              onComplete: () => {
                window.gsap.set([prevSceneEl, nextSceneEl], { clearProps: "filter,transform" });
                isTransitioning = false;
              },
            }
          );
        });
    } else if (useAlbumShrink && window.gsap) {
      window.gsap
        .timeline()
        .to(prevSceneEl, {
          scale: 0.62,
          opacity: 0,
          filter: bl(8),
          duration: 0.72,
          ease: "power3.in",
        })
        .add(finishSwap)
        .fromTo(
          nextSceneEl,
          { scale: 0.84, opacity: 0, filter: bl(6) },
          { scale: 1, opacity: 1, filter: bl(0), duration: 0.9, ease: "power3.out" }
        );
    } else if (window.gsap) {
      window.gsap
        .timeline()
        .to(prevSceneEl, {
          opacity: 0,
          scale: 0.96,
          filter: bl(10),
          duration: 0.55,
          ease: "power2.in",
        })
        .add(finishSwap)
        .fromTo(
          nextSceneEl,
          { opacity: 0, scale: 1.03, filter: bl(8) },
          { opacity: 1, scale: 1, filter: bl(0), duration: 0.85, ease: "power3.out" }
        );
    } else {
      finishSwap();
    }
  }

  function onEnterScene(idx) {
    if (idx === 1) {
      // Reset amplop & layer bunga agar replay bersih
      const envBtn = document.getElementById("envelope-btn");
      const burstLayer = document.getElementById("flower-burst-layer");
      if (envBtn) envBtn.classList.remove("is-opening");
      if (burstLayer) burstLayer.innerHTML = "";
    }
    if (idx === 2) resetGift();
    if (idx === 3) {
      animateCakeAssembly();
      startConfetti();
    }
    if (idx === 5) {
      resetLetter();
    }
    if (idx === 6) {
      const canvas = document.getElementById("space-canvas");
      window.SpaceFinale.setPhotos(PhotoStore.list());
      window.SpaceFinale.start(canvas, openPhotoModal);
      window.SpaceFinale.setWish(userWish, (cfg.wish && cfg.wish.starLabel) || "");
    }
  }

  // ==================== BABAK 3: KUE & CONFETTI ====================
  function animateCakeAssembly() {
    const wrapper = document.getElementById("cake-wrapper");
    // Urutkan dari bawah ke atas: piring -> bawah -> tengah -> atas -> lilin
    const pieces = Array.from(wrapper.querySelectorAll(".cake-piece")).reverse();
    wrapper.classList.remove("is-lit", "is-out", "is-party");
    const wishBtn = document.getElementById("wish-btn");
    wishBtn.disabled = true;
    clearTimeout(cakeTimer);

    const light = () => {
      wrapper.classList.add("is-lit");
      playNote(523.25, 0.55, 0.05);
      setTimeout(() => playNote(659.25, 0.65, 0.05), 600);
      cakeTimer = setTimeout(() => (wishBtn.disabled = false), 1100);
    };

    if (window.gsap) {
      window.gsap.killTweensOf(pieces);
      window.gsap.set(pieces, { opacity: 0, y: -90, scale: 0.85 });
      window.gsap.to(pieces, {
        opacity: 1,
        y: 0,
        scale: 1,
        delay: 0.9,
        duration: 1.5,
        stagger: 0.95,
        ease: "back.out(1.3)",
        onComplete: light,
      });
    } else {
      pieces.forEach((p, i) => {
        p.style.transition = `transform 1.4s cubic-bezier(0.34,1.3,0.64,1) ${0.9 + i * 0.95}s, opacity 1.1s ease ${0.9 + i * 0.95}s`;
        requestAnimationFrame(() => {
          p.style.opacity = "1";
          p.style.transform = "translateY(0) scale(1)";
        });
      });
      cakeTimer = setTimeout(light, 6200);
    }
  }

  function startConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = window.innerWidth;
    let h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#FFFDF0", "#FFE169", "#F5B700", "#F79A8B", "#FFD37C"];
    const count = w < 768 ? 34 : 62;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h - h,
      size: 4 + Math.random() * 6,
      vy: 0.9 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.8,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.08,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    function draw() {
      ctx.clearRect(0, 0, w, h);
      particles.forEach((p) => {
        p.y += p.vy;
        p.x += p.vx;
        p.rot += p.vr;
        if (p.y > h + 20) {
          p.y = -20;
          p.x = Math.random() * w;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.8;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      });
      confettiRaf = requestAnimationFrame(draw);
    }
    stopConfetti();
    draw();
  }

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
  }

  const BALLOON_STYLES = [
    { left: "12%", dur: "18s", delay: "-7s", bg: "radial-gradient(circle at 30% 30%, #fffdf5, #ffe27a)" },
    { left: "28%", dur: "22s", delay: "-2s", bg: "radial-gradient(circle at 30% 30%, #ffffff, #f2e4b8)" },
    { left: "47%", dur: "26s", delay: "-17s", bg: "radial-gradient(circle at 30% 30%, #fff1ee, #f7b3a6)" },
    { left: "74%", dur: "19s", delay: "-11s", bg: "radial-gradient(circle at 30% 30%, #fff7d6, #f5b700)" },
    { left: "88%", dur: "24s", delay: "-4s", bg: "radial-gradient(circle at 30% 30%, #ffffff, #ffe899)" },
  ];
  let balloonMsgIdx = 0;

  function createBalloon(sky, b) {
    const el = document.createElement("div");
    el.className = "balloon";
    el.style.left = b.left;
    el.style.background = b.bg;
    el.style.animationDuration = b.dur;
    el.style.animationDelay = b.delay;
    el.innerHTML = '<span class="hit"></span>';

    el.addEventListener("pointerdown", () => {
      if (el.dataset.popped) return;
      el.dataset.popped = "1";
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      el.style.visibility = "hidden";
      el.style.pointerEvents = "none";
      if (window.FX) {
        window.FX.burst(cx, cy, 16);
        window.FX.buzz(20);
      }
      playNote(620 + Math.random() * 260, 0.18, 0.04);

      const msgs = cfg.balloonMessages || [];
      if (msgs.length) {
        const m = document.createElement("div");
        m.className = "balloon-msg";
        m.textContent = msgs[balloonMsgIdx++ % msgs.length];
        m.style.left = `${Math.min(Math.max(cx, 110), window.innerWidth - 110)}px`;
        m.style.top = `${cy}px`;
        document.body.appendChild(m);
        setTimeout(() => m.remove(), 2700);
      }
      // Balon baru naik lagi dari bawah
      setTimeout(() => {
        el.remove();
        createBalloon(sky, { ...b, delay: "0s" });
      }, 2800);
    });
    sky.appendChild(el);
  }

  function spawnBalloons() {
    const sky = document.getElementById("sky-decor");
    if (!sky) return;
    BALLOON_STYLES.forEach((b) => createBalloon(sky, b));
  }

  function openVideo(src) {
    if (musicPlaying) toggleMusic(document.getElementById("music-play-btn"));
    const box = document.createElement("div");
    box.className = "motion-modal";
    const isPage = /\.html?$/i.test(src);
    const el = document.createElement(isPage ? "iframe" : "video");
    el.src = src;
    if (isPage) {
      el.allow = "autoplay";
    } else {
      el.controls = true;
      el.autoplay = true;
      el.playsInline = true;
      el.muted = masterMuted;
      el.addEventListener("error", () => (box.textContent = "Video belum bisa dimuat."));
    }
    box.appendChild(el);
    const caption = ((cfg.motionVideo || {}).caption || "").trim();
    if (caption) {
      const p = document.createElement("p");
      p.className = "video-caption";
      p.textContent = caption;
      box.appendChild(p);
    }
    modalBody.innerHTML = "";
    modalBody.appendChild(box);
    modalBackdrop.classList.add("is-open");
  }

  // ==================== BABAK 3: RENDER WIDGETS ====================
  function initWidgets() {
    // 1. Music Widget
    document.getElementById("music-title").textContent = cfg.music.title;
    document.getElementById("music-artist").textContent = cfg.music.artist;
    const musicBtn = document.getElementById("music-play-btn");
    musicBtn.addEventListener("click", () => toggleMusic(musicBtn));

    // 2. Video motion graphic
    const mv = cfg.motionVideo || {};
    const src = (mv.src || "").trim();
    if (src) {
      document.getElementById("video-card").hidden = false;
      const openBtn = document.getElementById("video-open-btn");
      openBtn.textContent = mv.label;
      document.getElementById("mobile-widget-toggle").textContent = "🎬 Video & Lagu";
      openBtn.addEventListener("click", () => openVideo(src));
    }

    // Mobile toggle panel memori
    const mobileToggle = document.getElementById("mobile-widget-toggle");
    const panel = document.getElementById("memory-panel");
    mobileToggle.addEventListener("click", () => {
      const open = panel.classList.toggle("is-mobile-open");
      mobileToggle.textContent = open ? "✕ Tutup" : src ? "🎬 Video & Lagu" : "🎵 Lagu";
    });
  }

  // ==================== BABAK 3: TIUP LILIN & HARAPAN ====================
  let userWish = "";
  try {
    userWish = localStorage.getItem("birthday_wish") || "";
  } catch (e) {
    /* penyimpanan diblokir → harapan hanya bertahan di sesi ini */
  }

  let toastTimer = null;
  function showToast(msg, ms = 3400) {
    const el = document.getElementById("toast");
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), ms);
  }

  function endParty() {
    clearTimeout(wishTimer);
    if (window.Celebrate) window.Celebrate.stop();
    document.getElementById("cake-wrapper").classList.remove("is-party");
  }

  function fanfare() {
    [523.25, 523.25, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => currentScene === 3 && playNote(f, i === 7 ? 1.3 : 0.3, 0.09), i * 170);
    });
  }

  function blowCandles() {
    const wrap = document.getElementById("cake-wrapper");
    if (!wrap || !wrap.classList.contains("is-lit")) return;
    if (wrap.classList.contains("is-out")) {
      if (!wrap.classList.contains("is-party")) openWishDialog();
      return;
    }
    wrap.classList.add("is-out", "is-party");
    fanfare();
    if (window.FX) {
      const r = wrap.getBoundingClientRect();
      window.FX.burst(r.left + r.width / 2, r.top + 50, 30);
      window.FX.buzz([60, 60, 60, 60, 160]);
    }
    window.Celebrate.start("🎉 Happy 18th Birthday! 🎉");
    wishTimer = setTimeout(() => {
      wrap.classList.remove("is-party");
      openWishDialog();
    }, 8000);
  }

  function openWishDialog() {
    const w = cfg.wish || {};
    modalBody.innerHTML = `
      <div style="text-align:center;padding:6px 4px 2px;">
        <div style="font-size:2rem;">🌠</div>
        <h3 style="font-family:'Playfair Display',Georgia,serif;font-size:1.3rem;margin:4px 0;">${w.title || ""}</h3>
        <p style="font-size:0.85rem;color:#7a5a24;line-height:1.5;">${w.sub || ""}</p>
        <input id="wish-input" class="wish-input" type="text" maxlength="48" autocomplete="off" />
        <div class="wish-actions">
          <button id="wish-save" class="cta-btn" type="button">${w.save || "Simpan"}</button>
          <button id="wish-skip" class="ghost-btn" type="button">${w.skip || "Lewati"}</button>
        </div>
      </div>`;
    const input = document.getElementById("wish-input");
    input.placeholder = w.placeholder || "";
    input.value = userWish;

    const save = () => {
      const v = input.value.trim();
      if (!v) {
        input.classList.remove("wish-shake");
        void input.offsetWidth;
        input.classList.add("wish-shake");
        input.focus();
        return;
      }
      userWish = v;
      try {
        localStorage.setItem("birthday_wish", v);
      } catch (e) {
        /* abaikan */
      }
      closeModal();
      showToast(w.toast);
      if (window.FX) window.FX.burst(window.innerWidth / 2, window.innerHeight / 2, 22);
      playNote(523.25, 0.4, 0.045);
      setTimeout(() => playNote(783.99, 0.7, 0.045), 150);
    };
    document.getElementById("wish-save").addEventListener("click", save);
    document.getElementById("wish-skip").addEventListener("click", closeModal);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") save();
    });
    modalBackdrop.classList.add("is-open");
    setTimeout(() => input.focus(), 380);
  }

  // ==================== BABAK 4: FOTO DARI PENERIMA ====================
  function initUpload() {
    const input = document.getElementById("photo-input");
    const pick = document.getElementById("photo-pick-btn");
    const grid = document.getElementById("photo-grid");
    const status = document.getElementById("upload-status");
    const max = cfg.upload.maxPhotos || 8;
    document.getElementById("privacy-note").textContent = cfg.upload.privacyNote;

    pick.addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      const files = Array.from(input.files);
      input.value = "";
      const room = max - PhotoStore.list().length;
      let failed = 0;
      pick.disabled = true;
      status.textContent = "Memproses foto…";
      for (const file of files.slice(0, room)) {
        try {
          await PhotoStore.add(file);
        } catch (e) {
          failed += 1;
        }
      }
      status.textContent = failed
        ? `${failed} foto tidak bisa dibaca. Coba format JPG atau PNG.`
        : files.length > room
          ? `Maksimal ${max} foto.`
          : "Fotomu tersimpan ✨";
      pick.disabled = PhotoStore.list().length >= max;
    });

    PhotoStore.onChange((list) => {
      grid.innerHTML = "";
      list.forEach((p) => {
        const item = document.createElement("div");
        item.className = "photo-item";
        const img = document.createElement("img");
        img.src = p.url;
        img.alt = "Fotomu";
        img.addEventListener("click", () => openPhotoModal(p));
        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "✕";
        del.setAttribute("aria-label", "Hapus foto ini");
        del.addEventListener("click", () => {
          status.textContent = "Foto dihapus.";
          PhotoStore.remove(p.id);
        });
        item.append(img, del);
        grid.appendChild(item);
      });
      pick.disabled = list.length >= max;
      pick.textContent = list.length ? "➕ Tambah Foto" : "📷 Pilih Foto";
      document.getElementById("space-photos-btn").hidden = !list.length;
      if (window.SpaceFinale) window.SpaceFinale.setPhotos(list);
    });
    document.getElementById("space-photos-btn").addEventListener("click", openGallery);
    PhotoStore.load();
  }

  // ==================== BABAK 5: SURAT UCAPAN ====================
  function initLetter() {
    document.getElementById("letter-salutation").textContent = cfg.letter.salutation;
    const bodyEl = document.getElementById("letter-body");
    const paras = cfg.letter.paragraphs || [];
    bodyEl.innerHTML = paras.map((p, i) => `<p class="reveal-item" style="--i:${i + 2}">${p}</p>`).join("");
    document.getElementById("letter-sign").style.setProperty("--i", paras.length + 2);
    document.getElementById("letter-action-row").style.setProperty("--i", paras.length + 3);
    document.getElementById("letter-closing").textContent = cfg.letter.closing;
    document.getElementById("letter-signature").textContent = cfg.letter.signature;

    const env = document.getElementById("letter-envelope");
    const card = document.getElementById("parchment-card");
    const s5 = document.getElementById("scene-5");
    const hint = document.getElementById("letter-hint");

    env.addEventListener("click", () => {
      env.classList.add("is-open");
      s5.classList.add("is-letter-open");
      hint.style.opacity = "0";
      playNote(329.63, 0.5, 0.045);
      setTimeout(() => playNote(493.88, 0.7, 0.045), 180);
      setTimeout(() => card.classList.add("is-visible"), 420);
    });
  }

  function resetLetter() {
    document.getElementById("letter-envelope").classList.remove("is-open");
    document.getElementById("parchment-card").classList.remove("is-visible");
    document.getElementById("scene-5").classList.remove("is-letter-open");
    document.getElementById("letter-hint").style.opacity = "1";
  }

  // ==================== BABAK 2: KILAU KADO ====================
  function burstGiftSparkles() {
    const layer = document.getElementById("gift-sparkle-layer");
    if (!layer) return;
    layer.innerHTML = "";
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const colors = ["#FFF8D6", "#FFE159", "#FFFFFF", "#F78C8C", "#F5B700"];

    for (let i = 0; i < 32; i++) {
      const dot = document.createElement("div");
      const size = 6 + Math.random() * 10;
      const angle = (i / 32) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const dist = 100 + Math.random() * 210;
      Object.assign(dot.style, {
        position: "absolute",
        left: `${cx}px`,
        top: `${cy}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: i % 3 === 0 ? "2px" : "50%",
        background: colors[i % colors.length],
        boxShadow: "0 0 12px rgba(255,235,140,0.9)",
        transform: "translate(-50%, -50%)",
      });
      layer.appendChild(dot);

      if (window.gsap) {
        window.gsap.to(dot, {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 40,
          opacity: 0,
          scale: 0.2,
          rotation: Math.random() * 180,
          duration: 0.9 + Math.random() * 0.35,
          ease: "power3.out",
          onComplete: () => dot.remove(),
        });
      }
    }
  }

  // ==================== BABAK 2: KADO BERLAPIS ====================
  const GIFT_LAYERS = 3;
  let giftLayer = 1;

  function showGiftLayer() {
    const btn = document.getElementById("gift-box-btn");
    const texts = (cfg.giftLayers || [])[giftLayer - 1] || {};
    btn.classList.add("is-resetting");
    btn.classList.remove("is-bursting", "is-popping", "layer-1", "layer-2", "layer-3");
    btn.classList.add(`layer-${giftLayer}`);
    void btn.offsetWidth;
    btn.classList.remove("is-resetting");
    document.getElementById("scene2-prompt").textContent = texts.prompt || cfg.texts.scene2Prompt;
    document.getElementById("scene2-sub").textContent = texts.sub || cfg.texts.scene2Sub;
  }

  function resetGift() {
    giftLayer = 1;
    showGiftLayer();
  }

  // ==================== BABAK 6: MUSIK, KAMERA & KONSTELASI ====================
  function initFinaleControls(toggleMasterMute) {
    const panel = document.getElementById("finale-audio");
    const playBtn = document.getElementById("finale-play-btn");
    const muteBtn = document.getElementById("finale-mute-btn");
    const nav = document.getElementById("constellation-nav");
    const FA = window.FinaleAudio;
    const SF = window.SpaceFinale;

    if (FA && panel) {
      const sync = (st) => {
        panel.classList.toggle("is-paused", !st.playing);
        panel.classList.toggle("is-muted", st.muted);
        playBtn.setAttribute("aria-label", st.playing ? "Jeda musik" : "Putar musik");
        muteBtn.setAttribute("aria-label", st.muted ? "Nyalakan suara" : "Matikan suara");
      };
      FA.onChange(sync);
      sync({ playing: false, muted: false });
      playBtn.addEventListener("click", () => FA.togglePlay());
      muteBtn.addEventListener("click", toggleMasterMute);
    }

    // Putar kamera 90° kiri/kanan & pandang dari atas
    document.getElementById("view-left").addEventListener("click", () => SF.rotateBy(-Math.PI / 2));
    document.getElementById("view-right").addEventListener("click", () => SF.rotateBy(Math.PI / 2));
    const topBtn = document.getElementById("view-top");
    topBtn.addEventListener("click", () => SF.toggleTopView());
    SF.onViewChange((v) => topBtn.classList.toggle("is-on", v.top));

    // Satu tombol fokus untuk konstelasi gabungan
    const conf = cfg.finale && cfg.finale.constellation;
    if (nav && conf) {
      nav.innerHTML = "";
      const b = document.createElement("button");
      b.type = "button";
      b.className = "const-btn";
      b.style.setProperty("--dot", "#ffd76a");
      b.textContent = conf.label || "Konstelasi";
      b.title = "Dekati konstelasi";
      b.addEventListener("click", () => SF.focusConstellation());
      nav.appendChild(b);
      SF.onFocusChange((on) => b.classList.toggle("is-active", on));
      setInterval(() => {
        if (currentScene !== 6 || !window.FinaleAudio) return;
        b.classList.toggle("is-revealed", window.FinaleAudio.getTimeline() >= (conf.revealAt || 0) + 1);
      }, 400);
    }
  }

  // ==================== INISIALISASI UTAMA ====================
  function bindTexts() {
    document.getElementById("scene1-hint").textContent = cfg.texts.scene1Hint;
    document.getElementById("scene2-prompt").textContent = cfg.texts.scene2Prompt;
    document.getElementById("scene2-sub").textContent = cfg.texts.scene2Sub;
    document.getElementById("scene3-title").textContent = cfg.texts.scene3Title;
    document.getElementById("scene3-subtitle").textContent = cfg.texts.scene3Subtitle;
    document.getElementById("scene3-next-btn").textContent = `${cfg.texts.scene3Button} →`;
    document.getElementById("scene4-title").textContent = cfg.texts.scene4Title;
    document.getElementById("scene4-hint").textContent = cfg.texts.scene4Hint;
    document.getElementById("scene4-next-btn").textContent = `${cfg.texts.scene4Button} →`;
    document.getElementById("letter-hint").textContent = cfg.texts.scene5Hint;
    document.getElementById("scene5-next-btn").textContent = `${cfg.texts.scene5Button} ✨`;
    document.getElementById("space-title").textContent = cfg.texts.scene6Title;
    document.getElementById("space-subtitle").textContent = cfg.texts.scene6Subtitle;
  }

  function init() {
    bindTexts();
    renderDots();
    window.WatercolorFlowers.renderDriedBouquet(document.getElementById("dried-bouquet"));
    spawnBalloons();
    initWidgets();
    initUpload();
    initLetter();

    // Scene 1: Klik amplop -> buka tutup + ledakan bunga -> radial wipe ke Babak 2
    const envBtn = document.getElementById("envelope-btn");
    envBtn.addEventListener("click", () => {
      if (envBtn.classList.contains("is-opening") || isTransitioning) return;
      ensureAudioCtx();
      playNote(392.0, 0.45, 0.045);
      setTimeout(() => playNote(523.25, 0.55, 0.045), 140);
      envBtn.classList.add("is-opening");
      if (window.FX) window.FX.buzz(18);
      const burstLayer = document.getElementById("flower-burst-layer");
      setTimeout(() => {
        window.WatercolorFlowers.triggerBurst(burstLayer).then(() => {
          goToScene(2, { radialWipe: true });
        });
      }, 950);
    });

    // Scene 2: Klik kotak kado -> burst kilau emas -> transisi halus ke Babak 3
    const giftBtn = document.getElementById("gift-box-btn");
    giftBtn.addEventListener("click", () => {
      if (giftBtn.classList.contains("is-bursting") || isTransitioning) return;
      giftBtn.classList.add("is-bursting");
      if (window.FX) window.FX.buzz(24);
      playNote(523.25, 0.4, 0.05);
      setTimeout(() => playNote(659.25, 0.5, 0.05), 110);
      setTimeout(() => playNote(783.99, 0.65, 0.055), 220);
      burstGiftSparkles();
      if (giftLayer >= GIFT_LAYERS) {
        setTimeout(() => goToScene(3), 1100);
        return;
      }
      // Masih ada kado di dalamnya
      setTimeout(() => {
        giftLayer += 1;
        showGiftLayer();
        giftBtn.classList.add("is-popping");
        setTimeout(() => giftBtn.classList.remove("is-popping"), 620);
      }, 800);
    });

    // Tiup lilin & harapan
    document.getElementById("wish-btn").addEventListener("click", blowCandles);
    document.getElementById("cake-wrapper").addEventListener("click", blowCandles);

    // Tombol navigasi antar babak
    document.getElementById("scene3-next-btn").addEventListener("click", () => goToScene(4));
    document.getElementById("scene4-next-btn").addEventListener("click", () => goToScene(5));
    document.getElementById("scene5-next-btn").addEventListener("click", () => goToScene(6));

    // Kontrol Babak 6
    const pauseBtn = document.getElementById("space-pause-btn");
    pauseBtn.addEventListener("click", () => {
      const isPaused = window.SpaceFinale.togglePause();
      pauseBtn.textContent = isPaused ? "▶ Lanjutkan Orbit" : "❚❚ Jeda Orbit";
    });
    document.getElementById("space-replay-btn").addEventListener("click", () => goToScene(1));

    // Mute global (juga membisukan musik Babak 6; tombol kaca di Babak 6 memakai fungsi yang sama)
    function toggleMasterMute() {
      masterMuted = !masterMuted;
      soundToggle.textContent = masterMuted ? "🔇 Suara Mati" : "🔊 Suara";
      if (externalMusicAudio) externalMusicAudio.muted = masterMuted;
      const vid = modalBody.querySelector("video");
      if (vid) vid.muted = masterMuted;
      if (window.FinaleAudio) window.FinaleAudio.setMuted(masterMuted);
    }
    soundToggle.addEventListener("click", toggleMasterMute);
    initFinaleControls(toggleMasterMute);

    // Modal close
    document.getElementById("photo-modal-close").addEventListener("click", closeModal);
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
