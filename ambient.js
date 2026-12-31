/**
 * ============================================================================
 *  AMBIENT.JS — Debu cahaya emas melayang + kilau yang mengikuti jari/kursor
 * ============================================================================
 *  Aktif di babak berlatar kuning (otomatis berhenti di babak luar angkasa).
 *  Ringan: satu canvas, sprite pra-render, loop berhenti saat tidak ada yang digambar.
 *  Diatur lewat config.js → fx { sparkleTrail, dust, vibrate }.
 *
 *  API:  FX.burst(x, y, jumlah)  → ledakan kilau kecil di titik layar
 *        FX.buzz(ms)             → getar singkat di HP (bila didukung & diizinkan)
 */

window.FX = (function () {
  const cfg = () => (window.BIRTHDAY_CONFIG && window.BIRTHDAY_CONFIG.fx) || {};
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let canvas = null;
  let ctx = null;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = null;
  let last = 0;
  let lastTrail = 0;
  let pointerDown = false;
  const sparks = [];
  const motes = [];
  const sprites = {};

  function makeSprite(draw) {
    const c = document.createElement("canvas");
    c.width = c.height = 48;
    draw(c.getContext("2d"));
    return c;
  }

  function buildSprites() {
    sprites.glow = makeSprite((g) => {
      const r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      r.addColorStop(0, "rgba(255,255,255,0.95)");
      r.addColorStop(0.35, "rgba(255,236,150,0.55)");
      r.addColorStop(1, "rgba(255,220,100,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 48, 48);
    });
    const star = (fill, glow) =>
      makeSprite((g) => {
        g.translate(24, 24);
        g.shadowColor = glow;
        g.shadowBlur = 8;
        g.fillStyle = fill;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const rad = i % 2 === 0 ? 17 : 4;
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
          g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        g.closePath();
        g.fill();
      });
    sprites.starGold = star("#F2A900", "rgba(255,200,60,0.9)");
    sprites.starWhite = star("#FFFDF0", "rgba(255,235,150,0.9)");
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnMotes() {
    const n = window.innerWidth < 768 ? 14 : 28;
    for (let i = 0; i < n; i++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 4 + Math.random() * 9,
        vy: -(6 + Math.random() * 12),
        vx: (Math.random() - 0.5) * 8,
        ph: Math.random() * Math.PI * 2,
        a: 0.25 + Math.random() * 0.4,
      });
    }
  }

  function burst(x, y, n = 10) {
    if (reduce || !ctx) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const sp = 60 + Math.random() * 140;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0,
        max: 0.7 + Math.random() * 0.6,
        s: 10 + Math.random() * 14,
        kind: i % 3 === 0 ? "starWhite" : "starGold",
        rot: Math.random() * 6,
      });
    }
    start();
  }

  function trail(x, y) {
    if (reduce || !cfg().sparkleTrail) return;
    const now = performance.now();
    if (now - lastTrail < 38) return;
    lastTrail = now;
    for (let i = 0; i < 2; i++) {
      sparks.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 36,
        vy: 14 + Math.random() * 26,
        life: 0,
        max: 0.55 + Math.random() * 0.5,
        s: 8 + Math.random() * 10,
        kind: Math.random() < 0.4 ? "starWhite" : "starGold",
        rot: Math.random() * 6,
      });
    }
    start();
  }

  function buzz(ms = 14) {
    if (cfg().vibrate !== false && navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch (e) {
        /* abaikan */
      }
    }
  }

  function frame(t) {
    const dt = Math.min((t - last) / 1000 || 0.016, 0.05);
    last = t;
    const space = document.body.classList.contains("is-space");
    ctx.clearRect(0, 0, w, h);

    if (!space) {
      if (cfg().dust !== false && !reduce) {
        for (const m of motes) {
          m.y += m.vy * dt;
          m.x += (m.vx + Math.sin(t * 0.0006 + m.ph) * 8) * dt;
          if (m.y < -20) {
            m.y = h + 20;
            m.x = Math.random() * w;
          }
          const tw = 0.6 + 0.4 * Math.sin(t * 0.002 + m.ph);
          ctx.globalAlpha = m.a * tw;
          ctx.drawImage(sprites.glow, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life >= p.max) {
          sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.vx *= 0.985;
        const k = p.life / p.max;
        ctx.globalAlpha = (1 - k) * 0.95;
        const s = p.s * (1 - k * 0.5);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot + p.life * 2);
        ctx.drawImage(sprites[p.kind], -s / 2, -s / 2, s, s);
        ctx.restore();
      }
    } else {
      sparks.length = 0;
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (!raf && ctx) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  function init() {
    canvas = document.createElement("canvas");
    canvas.id = "fx-canvas";
    canvas.setAttribute("aria-hidden", "true");
    (document.getElementById("app") || document.body).appendChild(canvas);
    ctx = canvas.getContext("2d");
    buildSprites();
    resize();
    spawnMotes();
    window.addEventListener("resize", resize);

    window.addEventListener("pointerdown", (e) => {
      pointerDown = true;
      if (!document.body.classList.contains("is-space")) burst(e.clientX, e.clientY, 7);
    });
    window.addEventListener("pointerup", () => (pointerDown = false));
    window.addEventListener("pointercancel", () => (pointerDown = false));
    window.addEventListener("pointermove", (e) => {
      if (document.body.classList.contains("is-space")) return;
      if (e.pointerType === "mouse" || pointerDown) trail(e.clientX, e.clientY);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = null;
      } else if (!document.hidden) start();
    });
    start();
  }

  document.addEventListener("DOMContentLoaded", init);
  return { burst, buzz };
})();
