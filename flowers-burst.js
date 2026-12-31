/**
 * FLOWERS-BURST.JS — Ledakan ratusan bunga bergaya cat air (Bagian 1).
 * Tiap jenis bunga dilukis sekali ke canvas kecil lalu dipakai berulang,
 * jadi ratusan bunga tetap ringan di HP.
 */
(function () {
  const TAU = Math.PI * 2;
  const S = 256;
  const C = S / 2;
  let sprites = null;
  let rafId = null;

  const rnd = (a, b) => a + Math.random() * (b - a);

  // satu kelopak dengan gradasi pangkal→ujung dan urat halus
  function petal(g, ang, len, wid, base, tip, r0 = 0, notch = 0) {
    g.save();
    g.translate(C, C);
    g.rotate(ang);
    const gr = g.createLinearGradient(0, -r0, 0, -(r0 + len));
    gr.addColorStop(0, base);
    gr.addColorStop(1, tip);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, -r0);
    g.bezierCurveTo(wid, -r0 - len * 0.25, wid * 1.1, -r0 - len * 0.95, wid * 0.25, -r0 - len);
    g.quadraticCurveTo(0, -r0 - len * (1 - notch), -wid * 0.25, -r0 - len);
    g.bezierCurveTo(-wid * 1.1, -r0 - len * 0.95, -wid, -r0 - len * 0.25, 0, -r0);
    g.fill();
    g.strokeStyle = "rgba(120,45,20,0.16)";
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.moveTo(0, -r0 - len * 0.1);
    g.quadraticCurveTo(wid * 0.15, -r0 - len * 0.5, 0, -r0 - len * 0.78);
    g.stroke();
    g.restore();
  }

  function ring(g, n, len, wid, base, tip, offset = 0, r0 = 0, notch = 0) {
    for (let i = 0; i < n; i++) {
      petal(g, (i / n) * TAU + offset + rnd(-0.08, 0.08), len * rnd(0.9, 1.05), wid, base, tip, r0, notch);
    }
  }

  function dot(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  function rose(g, [dark, mid, light]) {
    ring(g, 7, 118, 62, dark, light, 0, 4, 0.12);
    ring(g, 6, 94, 52, dark, mid, 0.45, 2, 0.12);
    ring(g, 5, 70, 42, dark, light, 0.9);
    // pusaran kelopak di tengah
    for (let i = 0; i < 9; i++) {
      const r = 46 - i * 4.6;
      const a = i * 1.9;
      g.strokeStyle = i % 2 ? light : dark;
      g.lineWidth = 9 - i * 0.6;
      g.lineCap = "round";
      g.beginPath();
      g.arc(C + Math.cos(a) * 3, C + Math.sin(a) * 3, Math.max(5, r), a, a + 3.6);
      g.stroke();
    }
  }

  function sunflower(g) {
    ring(g, 20, 90, 17, "#E8890C", "#FFD23F", 0, 32);
    ring(g, 18, 74, 15, "#D9780A", "#F9B81E", 0.17, 30);
    const gr = g.createRadialGradient(C - 10, C - 12, 4, C, C, 50);
    gr.addColorStop(0, "#B9772C");
    gr.addColorStop(0.6, "#6E3F12");
    gr.addColorStop(1, "#3E2108");
    dot(g, C, C, 48, gr);
    for (let i = 0; i < 160; i++) {
      const r = 44 * Math.sqrt(i / 160);
      dot(g, C + Math.cos(i * 2.4) * r, C + Math.sin(i * 2.4) * r, 2, i % 3 ? "rgba(40,18,0,0.55)" : "rgba(255,200,90,0.6)");
    }
  }

  function daisy(g) {
    ring(g, 18, 112, 17, "#F1E3C2", "#FFFFFF", 0, 8);
    ring(g, 14, 88, 15, "#EBD9B4", "#FFFDF6", 0.2, 8);
    dot(g, C, C, 30, "#F2A900");
    for (let i = 0; i < 70; i++) {
      const r = 27 * Math.sqrt(i / 70);
      dot(g, C + Math.cos(i * 2.4) * r, C + Math.sin(i * 2.4) * r, 2.6, i % 2 ? "#FFD54A" : "#D98400");
    }
  }

  function frangipani(g) {
    for (let i = 0; i < 5; i++) petal(g, (i / 5) * TAU, 116, 54, "#FFC219", "#FFFDF1");
    dot(g, C, C, 13, "#F7A600");
  }

  function hibiscus(g, [dark, mid, light]) {
    for (let i = 0; i < 5; i++) petal(g, (i / 5) * TAU, 116, 76, dark, i % 2 ? mid : light, 0, 0.1);
    dot(g, C, C, 24, "rgba(150,20,50,0.75)");
    g.strokeStyle = "#FFE0A0";
    g.lineWidth = 6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(C, C);
    g.quadraticCurveTo(C + 20, C - 30, C + 46, C - 52);
    g.stroke();
    for (let i = 0; i < 14; i++) dot(g, C + rnd(34, 58), C - rnd(40, 64), 4, "#FFC93C");
  }

  function iris(g) {
    for (let i = 0; i < 3; i++) petal(g, (i / 3) * TAU, 120, 46, "#3A2C8F", "#8C82E0", 0, 0.08);
    for (let i = 0; i < 3; i++) petal(g, (i / 3) * TAU + 1.05, 88, 30, "#5B45B5", "#B9ABF2");
    for (let i = 0; i < 3; i++) petal(g, (i / 3) * TAU, 52, 9, "#FFC52E", "#FFF2B0");
  }

  function hydrangea(g, [dark, light]) {
    for (let i = 0; i < 34; i++) {
      const r = 92 * Math.sqrt((i + 0.5) / 34);
      const x = C + Math.cos(i * 2.4) * r;
      const y = C + Math.sin(i * 2.4) * r;
      const a = rnd(0, TAU);
      for (let k = 0; k < 4; k++) {
        const q = a + (k * TAU) / 4;
        dot(g, x + Math.cos(q) * 10, y + Math.sin(q) * 10, 11.5, i % 2 ? light : dark);
      }
      dot(g, x, y, 3.4, "#FFF7D6");
    }
  }

  function leaf(g) {
    petal(g, 0, 118, 44, "#5E7F3A", "#A9BF6E");
    petal(g, 2.4, 108, 38, "#54743A", "#93AE62");
  }

  function makeSprite(draw, colors) {
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d");
    g.shadowColor = "rgba(110,40,10,0.22)";
    g.shadowBlur = 6;
    draw(g, colors);
    return c;
  }

  function buildSprites() {
    const make = makeSprite;
    // [sprite, bobot kemunculan]
    return [
      [make(rose, ["#C9503F", "#E8806A", "#F9B9A0"]), 5],
      [make(rose, ["#E0762E", "#F4A25C", "#FFD3A6"]), 5],
      [make(rose, ["#C93B62", "#E96C8B", "#F9AFC0"]), 3],
      [make(sunflower), 4],
      [make(sunflower), 3],
      [make(daisy), 3],
      [make(frangipani), 3],
      [make(hibiscus, ["#D8344A", "#F26B5E", "#FF9A7B"]), 3],
      [make(hibiscus, ["#E2567C", "#F78CA6", "#FFC1CF"]), 2],
      [make(iris), 2],
      [make(hydrangea, ["#6F8FD6", "#A9BDF0"]), 3],
    ];
  }

  function triggerBurst(layerEl) {
    if (!layerEl) return Promise.resolve();
    const opt = (window.BIRTHDAY_CONFIG && window.BIRTHDAY_CONFIG.flowerBurst) || {};
    cancelAnimationFrame(rafId);
    layerEl.innerHTML = "";
    if (!sprites) sprites = buildSprites();
    const leafSprite = makeSprite(leaf);
    const bag = [];
    sprites.forEach(([s, weight]) => {
      for (let i = 0; i < weight; i++) bag.push(s);
    });

    const w = window.innerWidth;
    const h = window.innerHeight;
    const mobile = w < 768;
    const size = mobile ? opt.mobileSize || 108 : opt.desktopSize || 176;
    const spread = opt.spread || 3.4;
    const hold = opt.hold != null ? opt.hold : 1.3;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const canvas = document.createElement("canvas");
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    layerEl.appendChild(canvas);
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = w / 2;
    const cy = h / 2;
    const maxD = Math.hypot(cx + size / 2, cy + size / 2);
    const items = [];
    const add = (x, y, s, img, z) =>
      items.push({
        x, y, s, img, z,
        rot: rnd(0, TAU),
        delay: Math.pow(Math.hypot(x - cx, y - cy) / maxD, 1.15) * spread + rnd(0, 0.18),
        phase: rnd(0, TAU),
      });

    // Dua lapis kisi acak: lapis bawah menutup celah, lapis atas memberi volume
    [[0.46, 1.0, 0], [0.62, 0.86, 1]].forEach(([step, scale, layer]) => {
      const gap = size * step;
      for (let y = -gap / 2; y < h + gap; y += gap) {
        for (let x = -gap / 2; x < w + gap; x += gap) {
          const jx = x + rnd(-0.32, 0.32) * gap;
          const jy = y + rnd(-0.32, 0.32) * gap;
          if (layer === 0 && Math.random() < 0.3) add(jx + rnd(-20, 20), jy + rnd(-20, 20), size * 0.95, leafSprite, -1);
          add(jx, jy, size * scale * rnd(0.72, 1.22), bag[(Math.random() * bag.length) | 0], layer + Math.random());
        }
      }
    });
    items.sort((a, b) => a.z - b.z);

    const start = performance.now();
    function draw(now) {
      if (!canvas.isConnected) return;
      const t = (now - start) / 1000;
      g.clearRect(0, 0, w, h);
      for (const f of items) {
        const p = Math.min(1, Math.max(0, (t - f.delay) / 1.1));
        if (!p) continue;
        const e = 1 - Math.pow(1 - p, 3);
        const s = f.s * (0.25 + 0.75 * e) * (1 + 0.015 * Math.sin(t * 1.6 + f.phase));
        g.save();
        g.globalAlpha = Math.min(1, p * 2.2);
        g.translate(cx + (f.x - cx) * (0.55 + 0.45 * e), cy + (f.y - cy) * (0.55 + 0.45 * e));
        g.rotate(f.rot - (1 - e) * 1.1 + Math.sin(t * 0.8 + f.phase) * 0.03);
        g.drawImage(f.img, -s / 2, -s / 2, s, s);
        g.restore();
      }
      rafId = requestAnimationFrame(draw);
    }
    rafId = requestAnimationFrame(draw);

    return new Promise((resolve) => setTimeout(resolve, (spread + 1.1 + hold) * 1000));
  }

  window.WatercolorFlowers.triggerBurst = triggerBurst;
})();
