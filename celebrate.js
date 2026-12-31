/**
 * CELEBRATE.JS — Perayaan saat lilin ditiup: lampion beterbangan & spanduk ucapan.
 */
window.Celebrate = (function () {
  let layer = null;
  let raf = null;
  let timer = null;

  function stop() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    if (layer) layer.remove();
    layer = null;
  }

  // Lukis satu lampion kertas sekali saja, lalu dipakai berulang
  function lanternSprite() {
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 260;
    const g = c.getContext("2d");
    const halo = g.createRadialGradient(100, 130, 20, 100, 130, 100);
    halo.addColorStop(0, "rgba(255,170,50,0.75)");
    halo.addColorStop(1, "rgba(255,140,30,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, 200, 260);

    const paper = g.createLinearGradient(0, 55, 0, 195);
    paper.addColorStop(0, "#d9481f");
    paper.addColorStop(0.55, "#ff8a2a");
    paper.addColorStop(1, "#ffd66b");
    g.fillStyle = paper;
    g.beginPath();
    g.moveTo(52, 90);
    g.bezierCurveTo(55, 45, 145, 45, 148, 90);
    g.lineTo(130, 192);
    g.quadraticCurveTo(100, 202, 70, 192);
    g.closePath();
    g.fill();

    const inner = g.createRadialGradient(100, 170, 4, 100, 160, 62);
    inner.addColorStop(0, "rgba(255,252,210,0.95)");
    inner.addColorStop(1, "rgba(255,200,80,0)");
    g.fillStyle = inner;
    g.fill();

    g.strokeStyle = "rgba(140,40,10,0.35)";
    g.lineWidth = 2;
    [-24, 0, 24].forEach((dx) => {
      g.beginPath();
      g.moveTo(100 + dx * 0.7, 58);
      g.quadraticCurveTo(100 + dx * 1.7, 110, 100 + dx * 0.75, 195);
      g.stroke();
    });
    g.fillStyle = "#8a2f12";
    g.fillRect(72, 190, 56, 7);
    return c;
  }

  function start(bannerText) {
    stop();
    layer = document.createElement("div");
    layer.className = "party-layer";
    layer.setAttribute("aria-hidden", "true");
    const dusk = document.createElement("div");
    dusk.className = "party-dusk";
    const canvas = document.createElement("canvas");
    const banner = document.createElement("div");
    banner.className = "party-banner";
    banner.textContent = bannerText;
    layer.append(dusk, canvas, banner);
    document.body.appendChild(layer);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const g = canvas.getContext("2d");
    g.scale(dpr, dpr);

    const sprite = lanternSprite();
    const count = w < 700 ? 34 : 60;
    const lanterns = Array.from({ length: count }, (_, i) => {
      const depth = Math.random();
      return {
        x: Math.random() * w,
        size: 46 + depth * depth * 100,
        speed: (h / 7.5) * (0.65 + depth * 0.7),
        delay: (i / count) * 3.6 + Math.random() * 0.4,
        sway: 10 + Math.random() * 24,
        phase: Math.random() * 6.3,
        z: depth,
      };
    }).sort((a, b) => a.z - b.z);

    const begin = performance.now();
    (function draw(now) {
      if (!layer) return;
      const t = ((now || begin) - begin) / 1000;
      g.clearRect(0, 0, w, h);
      lanterns.forEach((l) => {
        const age = t - l.delay;
        if (age < 0) return;
        const y = h + l.size * 0.7 - age * l.speed;
        if (y < -l.size) return;
        const x = l.x + Math.sin(age * 1.1 + l.phase) * l.sway;
        g.globalAlpha = Math.min(1, age * 2) * (0.75 + l.z * 0.25);
        g.save();
        g.translate(x, y);
        g.rotate(Math.sin(age * 1.3 + l.phase) * 0.07);
        const s = l.size * (1 + 0.025 * Math.sin(t * 9 + l.phase));
        g.drawImage(sprite, -s / 2, -s * 0.65, s, s * 1.3);
        g.restore();
      });
      raf = requestAnimationFrame(draw);
    })(begin);

    timer = setTimeout(stop, 11000);
  }

  return { start, stop };
})();
