/**
 * WARP.JS — Transisi "kecepatan cahaya" dari surat menuju galaksi.
 * Warp.run(onArrive): onArrive dipanggil saat layar tertutup kilatan,
 * lalu overlay memudar memperlihatkan galaksi.
 */
window.Warp = (function () {
  function run(onArrive, onDone) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = document.createElement("canvas");
    canvas.className = "warp-layer";
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    document.body.appendChild(canvas);
    const g = canvas.getContext("2d");
    g.scale(dpr, dpr);

    const cx = w / 2;
    const cy = h * 0.48;
    const R = Math.hypot(w, h) * 0.62;
    const colors = ["#FFFFFF", "#CFE6FF", "#8FC8FF", "#3FA9F5", "#1E7BE0", "#B9C4F5"];
    const count = w < 768 ? 620 : 1100;
    const make = (d) => ({
      a: Math.random() * Math.PI * 2,
      d,
      v: 0.35 + Math.random() * 0.9,
      c: colors[(Math.random() * colors.length) | 0],
      w: Math.random() < 0.05 ? 3 + Math.random() * 4 : 0.5 + Math.random() * 1.6,
    });
    const stars = Array.from({ length: count }, () => make(Math.pow(Math.random(), 1.4)));

    const ARRIVE = 3.6;
    const END = 4.8;
    let arrived = false;
    let last = null;
    let start = null;

    function frame(now) {
      if (start === null) start = last = now;
      const t = (now - start) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // percepatan: titik bintang → garis panjang
      const k = Math.min(1, t / 2.8);
      const speed = 0.06 + 2.4 * k * k * k;

      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.fillStyle = "#030824";
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";

      for (const s of stars) {
        s.d += dt * speed * s.v * (0.25 + s.d * 1.6);
        if (s.d > 1.15) Object.assign(s, make(0.02 + Math.random() * 0.12));
        const len = 0.004 + speed * s.v * s.d * 0.2;
        const r1 = s.d * R;
        const r0 = Math.max(0, s.d - len) * R;
        const cos = Math.cos(s.a);
        const sin = Math.sin(s.a);
        g.strokeStyle = s.c;
        g.globalAlpha = Math.min(1, s.d * 3.5) * (s.w > 3 ? 0.5 : 0.9);
        g.lineWidth = s.w * (0.35 + s.d * 1.3);
        g.beginPath();
        g.moveTo(cx + cos * r0, cy + sin * r0);
        g.lineTo(cx + cos * r1, cy + sin * r1);
        g.stroke();
      }

      // titik terang di pusat, membesar mendekati tujuan
      const boom = Math.pow(Math.max(0, (t - 2.7) / (ARRIVE - 2.7)), 3);
      const core = 26 + 30 * k + boom * R * 1.6;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, core * 2.4);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.22, "rgba(225,245,255,0.95)");
      gr.addColorStop(0.45, "rgba(90,180,255,0.35)");
      gr.addColorStop(1, "rgba(30,90,220,0)");
      g.globalAlpha = 1;
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);

      if (t >= ARRIVE && !arrived) {
        arrived = true;
        canvas.style.background = "#eef8ff";
        g.globalCompositeOperation = "source-over";
        g.fillStyle = "#eef8ff";
        g.fillRect(0, 0, w, h);
        onArrive();
        canvas.classList.add("is-leaving");
        setTimeout(() => {
          canvas.remove();
          if (onDone) onDone();
        }, (END - ARRIVE) * 1000);
        return;
      }
      requestAnimationFrame(frame);
    }
    canvas.classList.add("is-entering");
    requestAnimationFrame(frame);
  }
  return { run };
})();
