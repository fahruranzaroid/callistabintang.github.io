/**
 * ============================================================================
 *  SPACE.JS — Babak 6: Finale Luar Angkasa 3D (Three.js + Fallback Canvas 2D)
 * ============================================================================
 *  Fitur:
 *  - Bintang berkelip kuat (shader: kedip acak + kilau 4 sudut + meteor sesekali)
 *  - BLACK HOLE bergaya "Gargantua": horizon hitam, cakram akresi partikel yang berputar
 *    (Keplerian + efek Doppler), cincin foton pembias cahaya, halo hangat
 *  - Spiral galaksi & kabut nebula (ungu lembut, biru elektrik, aksen emas)
 *  - Kubus foto 3D & kartu Polaroid mengorbit (slot kosong = bingkai bercahaya "Foto N")
 *  - Teks tipografi bercahaya melayang mengelilingi black hole
 *  - SATU konstelasi gabungan: Capricorn + "18" + "CBA" (susunan otomatis lebar/tegak)
 *  - Kamera: seret = putar 360° & miring sampai ±86°, tombol putar 90°, pandang dari atas,
 *            cubit/gulir = zoom, tombol fokus ke konstelasi
 *  - Rotasi, kilau & denyut mengikuti dinamika musik (FinaleAudio.update)
 *  - Bintang harapan: harapan yang ditulis penerima di Babak 3 melayang di galaksi
 */

window.SpaceFinale = (function () {
  let active = false;
  let initialized = false;
  let paused = false;
  let rafId = null;
  let cleanupFns = [];
  let renderer = null;
  let scene = null;
  let camera = null;
  let orbitGroup = null;
  let holeGroup = null;
  let diskMat = null;
  let ringSprite = null;
  let haloSprite = null;
  let galaxyPoints = null;
  let galaxyMat = null;
  let nebulaSprites = [];
  let starMat = null;
  let interactiveMeshes = [];
  let onPhotoClick = null;
  let userPhotos = [];
  let deep = null;
  let rebuildPhotos = null;
  let meteors = [];

  // Konstelasi gabungan
  let formation = null;
  const focus = { on: false };
  let onFocusChange = null;
  let onViewChange = null;

  // Harapan penerima
  let wishObj = null;
  let pendingWish = { text: "", label: "" };

  // Kamera
  const BASE_ROT_X = 0.1;
  const MAX_TILT = 1.5; // ≈ 86° → bisa dilihat hampir tegak lurus dari atas/bawah
  let tiltBase = BASE_ROT_X;
  let parallaxX = 0;
  const targetRot = { x: BASE_ROT_X, y: 0 };
  const currentRot = { x: BASE_ROT_X, y: 0 };
  let zoom = 1;
  let zoomTarget = 1;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let dragDelta = 0;
  let multiTouched = false;
  const baseCam = { y: 3.2, z: 17.5 };
  const lookNow = { x: 0, y: 0.2, z: 0 };
  let spinSpeed = 0.03;
  let diskPhase = 0;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smoothstep = (a, b, v) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // ==========================================================================
  //  TEKSTUR
  // ==========================================================================
  function createGlowTexture(inner = "rgba(255,255,255,1)", mid = "rgba(255,240,180,0.45)") {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, inner);
    g.addColorStop(0.32, mid);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new window.THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // Cincin foton: lingkaran terang tipis + halo lembut (menggambarkan cahaya yang dibelokkan)
  function createRingTexture() {
    const S = 512;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const ctx = c.getContext("2d");
    const cx = S / 2;
    const q = 0.215 * S; // jari-jari cincin
    const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, S / 2);
    const stop = (r, a) => g.addColorStop(clamp01(r / (S / 2)), a);
    stop(0, "rgba(0,0,0,0)");
    stop(q - 38, "rgba(255,200,90,0)");
    stop(q - 9, "rgba(255,226,150,0.55)");
    stop(q, "rgba(255,250,225,1)");
    stop(q + 9, "rgba(255,214,120,0.6)");
    stop(q + 34, "rgba(255,160,50,0.2)");
    stop(q + 90, "rgba(255,130,40,0.06)");
    stop(S / 2, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    const tex = new window.THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // Bintang konstelasi: inti putih + halo berwarna + kilau tipis (spike)
  const starTexCache = {};
  function createStarTexture(hex) {
    if (starTexCache[hex]) return starTexCache[hex];
    const [r, g, b] = hexToRgb(hex);
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.12, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.28, `rgba(${r},${g},${b},0.55)`);
    grad.addColorStop(0.6, `rgba(${r},${g},${b},0.12)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    ctx.globalCompositeOperation = "lighter";
    const h = ctx.createLinearGradient(0, 64, 128, 64);
    h.addColorStop(0, "rgba(255,255,255,0)");
    h.addColorStop(0.5, "rgba(255,255,255,0.8)");
    h.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = h;
    ctx.fillRect(0, 63, 128, 2);
    const v = ctx.createLinearGradient(64, 0, 64, 128);
    v.addColorStop(0, "rgba(255,255,255,0)");
    v.addColorStop(0.5, "rgba(255,255,255,0.8)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = v;
    ctx.fillRect(63, 0, 2, 128);
    const tex = new window.THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    starTexCache[hex] = tex;
    return tex;
  }

  function createMeteorTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 16;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, "rgba(255,240,200,0)");
    g.addColorStop(0.7, "rgba(255,240,200,0.35)");
    g.addColorStop(1, "rgba(255,255,255,1)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(256, 3);
    ctx.lineTo(256, 13);
    ctx.closePath();
    ctx.fill();
    const tex = new window.THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // Render Polaroid ke Canvas untuk texture Three.js
  function createPolaroidCanvas(photo, img) {
    const c = document.createElement("canvas");
    c.width = 260;
    c.height = 310;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#FFFDF4";
    ctx.fillRect(0, 0, 260, 310);
    ctx.strokeStyle = "rgba(245, 183, 0, 0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 256, 306);

    if (img) {
      const ratio = img.width / img.height || 4 / 3;
      const boxW = 228;
      const boxH = 220;
      let dw = boxW;
      let dh = boxW / ratio;
      if (dh < boxH) {
        dh = boxH;
        dw = boxH * ratio;
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(16, 16, boxW, boxH);
      ctx.clip();
      ctx.drawImage(img, 16 - (dw - boxW) / 2, 16 - (dh - boxH) / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = "#FFE885";
      ctx.fillRect(16, 16, 228, 220);
    }

    ctx.fillStyle = "#4A3520";
    ctx.font = "600 20px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText((photo.title || "Memory").slice(0, 20), 130, 268);
    ctx.fillStyle = "#9C7A47";
    ctx.font = "13px sans-serif";
    ctx.fillText(photo.date || "", 130, 290);
    return c;
  }

  // Placeholder elegan: bingkai bercahaya transparan + teks halus "Foto N"
  function createPlaceholderCanvas(label, w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    const pad = 16;

    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "rgba(120, 104, 230, 0.26)");
    g.addColorStop(0.55, "rgba(70, 110, 220, 0.14)");
    g.addColorStop(1, "rgba(255, 205, 100, 0.22)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.shadowColor = "rgba(255, 214, 110, 0.95)";
    ctx.shadowBlur = 20;
    ctx.strokeStyle = "rgba(255, 228, 150, 0.92)";
    ctx.lineWidth = 4;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.restore();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(pad + 9, pad + 9, w - (pad + 9) * 2, h - (pad + 9) * 2);

    const cx = w / 2;
    const cy = h / 2 - 26;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = "rgba(255, 224, 140, 0.9)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "rgba(255, 244, 205, 0.9)";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? 17 : 4.6;
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 34px 'Playfair Display', Georgia, serif";
    ctx.shadowColor = "rgba(255, 214, 110, 0.8)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(255, 248, 225, 0.95)";
    ctx.fillText(label, cx, h / 2 + 22);
    ctx.shadowBlur = 0;
    ctx.font = "500 13px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = "rgba(220, 228, 255, 0.55)";
    ctx.fillText("ruang untuk kenangan", cx, h / 2 + 54);
    return c;
  }

  // Teks tipografi bercahaya ke CanvasTexture
  function createGlowTextTexture(text) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = "700 46px 'Playfair Display', Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(255, 212, 92, 0.95)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#FFF6D1";
    ctx.fillText(text, 256, 64);
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(text, 256, 64);
    const tex = new window.THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // Teks harapan penerima (otomatis mengecil bila panjang)
  function createWishTexture(text, label) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 224;
    const ctx = c.getContext("2d");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let size = 62;
    ctx.font = `italic 600 ${size}px 'Playfair Display', Georgia, serif`;
    while (ctx.measureText(text).width > 940 && size > 26) {
      size -= 2;
      ctx.font = `italic 600 ${size}px 'Playfair Display', Georgia, serif`;
    }
    if (label) {
      ctx.font = "600 26px 'Plus Jakarta Sans', sans-serif";
      ctx.shadowColor = "rgba(255, 214, 110, 0.9)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "rgba(255, 232, 160, 0.9)";
      ctx.fillText(label.toUpperCase().split("").join(" "), 512, 36);
      ctx.font = `italic 600 ${size}px 'Playfair Display', Georgia, serif`;
    }
    ctx.shadowColor = "rgba(255, 212, 92, 0.95)";
    ctx.shadowBlur = 26;
    ctx.fillStyle = "#FFF3C4";
    ctx.fillText(text, 512, 128);
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(text, 512, 128);
    const tex = new window.THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // ==========================================================================
  //  BLACK HOLE
  // ==========================================================================
  function buildBlackHole(THREE, count) {
    const group = new THREE.Group();
    const R_IN = 2.5;
    const R_OUT = 7.4;

    // 1) Cakram akresi: partikel dengan rotasi Keplerian (dalam = lebih cepat)
    const aR = new Float32Array(count);
    const aAng = new Float32Array(count);
    const aY = new Float32Array(count);
    const aSize = new Float32Array(count);
    const aSeed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = R_IN + (R_OUT - R_IN) * Math.pow(Math.random(), 1.55);
      aR[i] = r;
      aAng[i] = Math.random() * Math.PI * 2;
      aY[i] = (Math.random() - 0.5) * (0.06 + r * 0.035) * (Math.random() < 0.15 ? 2.4 : 1);
      aSize[i] = 0.7 + Math.random() * 2.1;
      aSeed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute("aR", new THREE.BufferAttribute(aR, 1));
    geo.setAttribute("aAng", new THREE.BufferAttribute(aAng, 1));
    geo.setAttribute("aY", new THREE.BufferAttribute(aY, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(aSeed, 1));

    diskMat = new THREE.ShaderMaterial({
      uniforms: {
        uPhase: { value: 0 },
        uTime: { value: 0 },
        uGlow: { value: 1 },
        uRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uRIn: { value: R_IN },
        uROut: { value: R_OUT },
      },
      vertexShader: `
        attribute float aR;
        attribute float aAng;
        attribute float aY;
        attribute float aSize;
        attribute float aSeed;
        uniform float uPhase;
        uniform float uTime;
        uniform float uRatio;
        uniform float uRIn;
        uniform float uROut;
        varying vec3 vCol;
        varying float vA;
        void main() {
          float omega = pow(aR / uRIn, -1.5);
          float a = aAng + uPhase * omega;
          vec3 p = vec3(cos(a) * aR, aY, sin(a) * aR);

          float t = clamp((aR - uRIn) / (uROut - uRIn), 0.0, 1.0);
          vec3 hot   = vec3(1.0, 0.96, 0.82);
          vec3 gold  = vec3(1.0, 0.74, 0.22);
          vec3 ember = vec3(0.96, 0.42, 0.14);
          vec3 dusk  = vec3(0.52, 0.24, 0.62);
          vCol = mix(mix(hot, gold, smoothstep(0.0, 0.3, t)),
                     mix(ember, dusk, smoothstep(0.5, 1.0, t)),
                     smoothstep(0.3, 0.75, t));

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // Efek Doppler: sisi yang bergerak menuju kamera lebih terang
          vec3 tang = normalize((modelViewMatrix * vec4(-sin(a), 0.0, cos(a), 0.0)).xyz);
          float doppler = 0.62 + 0.62 * clamp(tang.z, -1.0, 1.0);
          float inner = 1.0 + 1.9 * pow(1.0 - t, 2.2);
          float flick = 0.82 + 0.18 * sin(uTime * 3.0 + aSeed * 40.0);
          vA = doppler * inner * flick * (0.32 + 0.3 * aSeed);

          gl_PointSize = aSize * uRatio * (92.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vCol;
        varying float vA;
        uniform float uGlow;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float k = pow(1.0 - d * 2.0, 1.7);
          gl_FragColor = vec4(vCol, k * vA * uGlow);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const disk = new THREE.Points(geo, diskMat);
    disk.frustumCulled = false;
    group.add(disk);

    // 2) Horizon peristiwa: bola hitam pekat (menutupi cakram di belakangnya)
    const horizon = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 48, 32),
      new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })
    );
    group.add(horizon);

    // 3) Cincin foton selalu menghadap kamera (sprite)
    ringSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRingTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    ringSprite.scale.set(9.2, 9.2, 1);
    group.add(ringSprite);

    // 4) Halo hangat besar di belakang
    haloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture("rgba(255,214,120,0.5)", "rgba(255,150,40,0.16)"),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.8,
        fog: false,
      })
    );
    haloSprite.scale.set(26, 26, 1);
    group.add(haloSprite);

    return group;
  }

  // ==========================================================================
  //  KONSTELASI — bentuk huruf/angka & rasi Capricorn
  // ==========================================================================
  function ellipsePts(cx, cy, rx, ry, startDeg, stepDeg, n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = ((startDeg + stepDeg * i) * Math.PI) / 180;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return pts;
  }

  const GLYPHS = {
    "1": { w: 0.6, strokes: [{ pts: [[0.04, 0.74], [0.4, 1], [0.4, 0.5], [0.4, 0]] }] },
    "8": {
      w: 0.76,
      strokes: [
        { pts: ellipsePts(0.38, 0.76, 0.25, 0.24, -90, 45, 8), closed: true },
        { pts: ellipsePts(0.38, 0.26, 0.31, 0.26, 90, 45, 8), closed: true },
      ],
    },
    C: { w: 0.8, strokes: [{ pts: ellipsePts(0.4, 0.5, 0.4, 0.5, 40, 40, 8) }] },
    B: {
      w: 0.72,
      strokes: [
        { pts: [[0, 0], [0, 0.5], [0, 1]] },
        { pts: [[0, 1], [0.42, 1], [0.62, 0.88], [0.62, 0.64], [0.42, 0.5], [0, 0.5]] },
        { pts: [[0.42, 0.5], [0.7, 0.38], [0.7, 0.12], [0.42, 0], [0, 0]] },
      ],
    },
    A: {
      w: 0.7,
      strokes: [
        { pts: [[0, 0], [0.14, 0.4], [0.35, 1], [0.56, 0.4], [0.7, 0]] },
        { pts: [[0.14, 0.4], [0.56, 0.4]] },
      ],
    },
  };

  function centerSpec(spec) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    spec.stars.forEach((s) => {
      minX = Math.min(minX, s.x);
      maxX = Math.max(maxX, s.x);
      minY = Math.min(minY, s.y);
      maxY = Math.max(maxY, s.y);
    });
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    spec.stars.forEach((s) => {
      s.x -= cx;
      s.y -= cy;
    });
    spec.width = maxX - minX || 1;
    spec.height = maxY - minY || 1;
    return spec;
  }

  function textSpec(text) {
    const stars = [];
    const segs = [];
    const keyMap = {};
    const gap = 0.24;
    let cursor = 0;
    function starIndex(x, y) {
      const k = x.toFixed(3) + "," + y.toFixed(3);
      if (keyMap[k] == null) {
        keyMap[k] = stars.length;
        stars.push({ x, y, size: 1 });
      }
      return keyMap[k];
    }
    String(text)
      .toUpperCase()
      .split("")
      .forEach((ch) => {
        const gl = GLYPHS[ch];
        if (!gl) {
          console.warn(`Glyph konstelasi "${ch}" belum tersedia (tersedia: 1 8 C B A).`);
          return;
        }
        gl.strokes.forEach((st) => {
          const idxs = st.pts.map(([px, py]) => starIndex(cursor + px, py));
          for (let i = 0; i < idxs.length - 1; i++) segs.push([idxs[i], idxs[i + 1]]);
          if (st.closed) segs.push([idxs[idxs.length - 1], idxs[0]]);
        });
        cursor += gl.w + gap;
      });
    return centerSpec({ stars, segs });
  }

  // Rasi Capricornus dari koordinat langit asli (RA jam, Dec derajat, magnitudo)
  function capricornSpec() {
    const S = [
      { ra: 20.3, dec: -12.51, mag: 3.57 }, // α2 Algedi
      { ra: 20.35, dec: -14.78, mag: 3.05 }, // β Dabih
      { ra: 20.768, dec: -25.27, mag: 4.14 }, // ψ
      { ra: 20.864, dec: -26.92, mag: 4.11 }, // ω
      { ra: 21.444, dec: -22.41, mag: 3.74 }, // ζ
      { ra: 21.618, dec: -19.47, mag: 4.5 }, // ε
      { ra: 21.784, dec: -16.13, mag: 2.85 }, // δ Deneb Algedi
      { ra: 21.668, dec: -16.66, mag: 3.68 }, // γ Nashira
      { ra: 21.37, dec: -16.83, mag: 4.28 }, // ι
      { ra: 21.1, dec: -17.23, mag: 4.07 }, // θ
    ];
    const cosDec = Math.cos((-18.5 * Math.PI) / 180);
    const stars = S.map((s) => ({
      x: -(s.ra - 21) * 15 * cosDec,
      y: s.dec,
      size: clamp01(0.45 + (4.6 - s.mag) * 0.3) * 0.75 + 0.55,
    }));
    const segs = [];
    for (let i = 0; i < S.length; i++) segs.push([i, (i + 1) % S.length]);
    return centerSpec({ stars, segs });
  }

  // Satu bagian (Capricorn / "18" / "CBA"): sprite bintang + garis penghubung
  function buildPart(THREE, spec, width, color, lineColor, baseSize, orderStart, orderTotal) {
    const group = new THREE.Group();
    const k = width / spec.width;
    const starTex = createStarTexture(color);
    const stars = spec.stars.map((s, i) => {
      const mat = new THREE.SpriteMaterial({
        map: starTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(s.x * k, s.y * k, 0);
      sp.scale.set(0.01, 0.01, 1);
      group.add(sp);
      return {
        sprite: sp,
        base: baseSize * s.size * (0.9 + ((i * 37) % 13) / 13 * 0.25),
        phase: (orderStart + i) * 1.7 + 0.4,
        off: ((orderStart + i) / orderTotal) * 0.38,
        x: s.x * k,
        y: s.y * k,
      };
    });

    const pos = new Float32Array(spec.segs.length * 6);
    spec.segs.forEach(([a, b], i) => {
      const A = spec.stars[a];
      const B = spec.stars[b];
      pos.set([A.x * k, A.y * k, 0, B.x * k, B.y * k, 0], i * 6);
    });
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    lineGeo.setDrawRange(0, 0);
    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(lineColor),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    group.add(lines);

    return {
      group,
      stars,
      lines,
      lineMat,
      segCount: spec.segs.length,
      w: width,
      h: spec.height * k,
    };
  }

  // Susun tiga bagian jadi SATU konstelasi. Lebar → mendatar; tegak (HP) → menumpuk.
  function applyLayout(f, wide) {
    const [Z, A, I] = f.parts; // zodiak, usia, inisial
    const gap = 3.4;
    let boxes;
    if (wide) {
      const total = A.w + Z.w + I.w + gap * 2;
      let x = -total / 2;
      const ax = x + A.w / 2;
      x += A.w + gap;
      const zx = x + Z.w / 2;
      x += Z.w + gap;
      const ix = x + I.w / 2;
      boxes = [
        [Z, zx, 0],
        [A, ax, 0],
        [I, ix, 0],
      ];
      f.width = total;
      f.height = Math.max(Z.h, A.h, I.h);
    } else {
      const gy = 2.4;
      const H = Z.h + A.h + I.h + gy * 2;
      boxes = [
        [Z, 0, H / 2 - Z.h / 2],
        [A, 0, H / 2 - Z.h - gy - A.h / 2],
        [I, 0, -H / 2 + I.h / 2],
      ];
      f.width = Math.max(Z.w, A.w, I.w);
      f.height = H;
    }
    boxes.forEach(([p, x, y]) => p.group.position.set(x, y, 0));

    // Garis penghubung tipis antar bagian (jadi satu rasi): pasangan bintang terdekat
    const world = (p) => p.stars.map((s) => [s.x + p.group.position.x, s.y + p.group.position.y]);
    const nearest = (P, Q) => {
      let best = [Infinity, null, null];
      world(P).forEach((a) =>
        world(Q).forEach((b) => {
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (d < best[0]) best = [d, a, b];
        })
      );
      return best;
    };
    const l1 = nearest(A, Z);
    const l2 = nearest(Z, I);
    const arr = f.connectors.geometry.attributes.position.array;
    arr.set([l1[1][0], l1[1][1], 0, l1[2][0], l1[2][1], 0, l2[1][0], l2[1][1], 0, l2[2][0], l2[2][1], 0]);
    f.connectors.geometry.attributes.position.needsUpdate = true;
    f.wide = wide;
  }

  function buildConstellation(THREE, conf) {
    const group = new THREE.Group();
    const specs = [
      { spec: capricornSpec(), width: 10.8, color: "#CFE2FF", line: "#9DBBE8", base: 1.0 },
      { spec: textSpec(conf.ageText || "18"), width: 5.6, color: "#FFD76A", line: "#FFE6A0", base: 0.85 },
      { spec: textSpec(conf.initialsText || "CBA"), width: 9.2, color: "#FFF1C2", line: "#FFE29A", base: 0.85 },
    ];
    const total = specs.reduce((n, s) => n + s.spec.stars.length, 0);
    let order = 0;
    const parts = specs.map((s) => {
      const p = buildPart(THREE, s.spec, s.width, s.color, s.line, s.base, order, total);
      order += s.spec.stars.length;
      group.add(p.group);
      return p;
    });

    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    const cMat = new THREE.LineBasicMaterial({
      color: 0xbcd3ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const connectors = new THREE.LineSegments(cGeo, cMat);
    group.add(connectors);

    const angle = ((conf.angle != null ? conf.angle : -90) * Math.PI) / 180;
    const radius = conf.radius || 15;
    const h = conf.height != null ? conf.height : 5.5;
    const scale = conf.scale || 1.15;

    const holder = new THREE.Group(); // holder = posisi di orbit; group = isi (menghadap kamera)
    holder.position.set(Math.cos(angle) * radius, h, Math.sin(angle) * radius);
    group.scale.setScalar(scale);
    holder.add(group);
    holder.visible = false;

    const f = { holder, group, parts, connectors, cMat, angle, radius, baseY: h, height: 1, scale, amount: 0, wide: null, width: 1, height2: 1 };
    applyLayout(f, window.innerWidth / window.innerHeight >= 1.1);
    return f;
  }

  function nearestAngle(target, ref) {
    const TWO = Math.PI * 2;
    return target + Math.round((ref - target) / TWO) * TWO;
  }

  function focusDistance() {
    const halfH = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const w = formation.width * formation.scale;
    const hh = formation.height * formation.scale;
    return Math.max(10, (w * 1.3) / (2 * halfH * camera.aspect), (hh * 1.45) / (2 * halfH));
  }

  function setFocus(on) {
    if (on && (!formation || formation.amount < 0.2)) return focus.on;
    focus.on = !!on;
    if (focus.on) targetRot.y = nearestAngle(formation.angle - Math.PI / 2, targetRot.y);
    if (onFocusChange) onFocusChange(focus.on);
    return focus.on;
  }

  // ==========================================================================
  //  HARAPAN PENERIMA (bintang + teks)
  // ==========================================================================
  function setWish(text, label) {
    pendingWish = { text: text || "", label: label || "" };
    if (!initialized || !orbitGroup || !window.THREE) return;
    const THREE = window.THREE;
    if (wishObj) {
      orbitGroup.remove(wishObj.group);
      wishObj.group.traverse((o) => {
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
      wishObj = null;
    }
    if (!pendingWish.text) return;
    const group = new THREE.Group();
    const star = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createStarTexture("#FFE9A8"),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    star.scale.set(2.6, 2.6, 1);
    star.position.y = 1.5;
    group.add(star);
    const txt = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createWishTexture(pendingWish.text, pendingWish.label),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    txt.scale.set(9.4, 9.4 * (224 / 1024), 1);
    txt.position.y = -0.1;
    group.add(txt);
    const ang = (205 * Math.PI) / 180;
    group.position.set(Math.cos(ang) * 12, 4.4, Math.sin(ang) * 12);
    orbitGroup.add(group);
    wishObj = { group, star, txt };
  }

  // ==========================================================================
  //  INIT THREE
  // ==========================================================================
  function initThree(canvas) {
    const THREE = window.THREE;
    const cfg = window.BIRTHDAY_CONFIG;
    const fin = cfg.finale || {};
    const isMobile = window.innerWidth < 768;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050819, 0.012);

    baseCam.y = 3.2;
    baseCam.z = isMobile ? 21 : 17.5;
    camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 260);
    camera.position.set(0, baseCam.y, baseCam.z);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    // ---- 1. Bintang berkelip kuat (kedip acak + kilau 4 sudut) ----
    const starCount = isMobile ? cfg.performance.mobileStars : cfg.performance.desktopStars;
    const sPos = new Float32Array(starCount * 3);
    const sCol = new Float32Array(starCount * 3);
    const sSize = new Float32Array(starCount);
    const sPhase = new Float32Array(starCount);
    const starPalette = [
      new THREE.Color("#FFFFFF"),
      new THREE.Color("#FFE89A"),
      new THREE.Color("#B8DBFF"),
      new THREE.Color("#DFC8FF"),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 28 + Math.random() * 100;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      sPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      sPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      sPos[i * 3 + 2] = r * Math.cos(phi);
      const c = starPalette[i % starPalette.length];
      sCol[i * 3] = c.r;
      sCol[i * 3 + 1] = c.g;
      sCol[i * 3 + 2] = c.b;
      sSize[i] = 1.2 + Math.random() * 2.9;
      sPhase[i] = Math.random() * Math.PI * 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(sCol, 3));
    starGeo.setAttribute("aSize", new THREE.BufferAttribute(sSize, 1));
    starGeo.setAttribute("aPhase", new THREE.BufferAttribute(sPhase, 1));

    starMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uGlow: { value: 1 },
        uRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vFlare;
        uniform float uTime;
        uniform float uGlow;
        uniform float uRatio;
        void main() {
          vColor = color;
          float speed = 1.1 + fract(aPhase * 3.7) * 3.4;
          float s = 0.5 + 0.5 * sin(uTime * speed + aPhase * 6.2831);
          vTwinkle = 0.16 + 0.84 * pow(s, 1.5);
          vFlare = step(3.2, aSize) * smoothstep(0.3, 1.0, s);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uRatio * (180.0 / -mv.z) * (0.72 + vTwinkle * 0.55)
                         * (1.0 + vFlare * 1.7) * (0.92 + 0.14 * uGlow);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vFlare;
        uniform float uGlow;
        void main() {
          vec2 p = gl_PointCoord - vec2(0.5);
          float d = length(p);
          float core = pow(max(0.0, 1.0 - d * 2.0), 2.2);
          float spike = (exp(-abs(p.x) * 60.0) * exp(-abs(p.y) * 7.0)
                       + exp(-abs(p.y) * 60.0) * exp(-abs(p.x) * 7.0)) * vFlare;
          float alpha = (core + spike * 0.9) * vTwinkle * uGlow;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // Meteor sesekali melintas di kejauhan
    const meteorTex = createMeteorTexture();
    meteors = [0, 1].map((i) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({
          map: meteorTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      mesh.scale.set(15, 0.32, 1);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, t: -1, delay: 2 + i * 4 + Math.random() * 4, dir: new THREE.Vector2(1, -0.3), dur: 1.1 };
    });

    // ---- 2. Orbit group: spiral galaksi, nebula, black hole, foto, teks, konstelasi ----
    orbitGroup = new THREE.Group();
    scene.add(orbitGroup);
    deep = window.DeepSpace ? window.DeepSpace.build(scene, orbitGroup, THREE, isMobile) : null;

    const gCount = isMobile ? cfg.performance.mobileGalaxyParticles : cfg.performance.desktopGalaxyParticles;
    const gPos = new Float32Array(gCount * 3);
    const gCol = new Float32Array(gCount * 3);
    const cGold = new THREE.Color("#F5B700");
    const cPurple = new THREE.Color("#8B5CF6");
    const cBlue = new THREE.Color("#38BDF8");
    const branches = 4;
    for (let i = 0; i < gCount; i++) {
      const r = 7.6 + Math.pow(Math.random(), 0.9) * 16.5; // mulai di luar cakram
      const branchAngle = ((i % branches) / branches) * Math.PI * 2;
      const spinAngle = r * 0.36;
      const randSpread = (Math.random() - 0.5) * (0.8 + r * 0.08);
      gPos[i * 3] = Math.cos(branchAngle + spinAngle) * r + randSpread;
      gPos[i * 3 + 1] = (Math.random() - 0.5) * (0.7 + r * 0.09) - 1.0;
      gPos[i * 3 + 2] = Math.sin(branchAngle + spinAngle) * r + randSpread;
      const t = Math.min(1, (r - 7) / 17);
      const col = cGold.clone().lerp(i % 2 === 0 ? cPurple : cBlue, t);
      gCol[i * 3] = col.r;
      gCol[i * 3 + 1] = col.g;
      gCol[i * 3 + 2] = col.b;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute("position", new THREE.BufferAttribute(gPos, 3));
    gGeo.setAttribute("color", new THREE.BufferAttribute(gCol, 3));
    galaxyMat = new THREE.PointsMaterial({
      size: 0.24,
      map: createGlowTexture("rgba(255,255,255,0.95)", "rgba(180,150,255,0.35)"),
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    galaxyPoints = new THREE.Points(gGeo, galaxyMat);
    orbitGroup.add(galaxyPoints);

    const nebulaColors = [
      ["rgba(139,92,246,0.32)", "rgba(91,33,182,0.08)"],
      ["rgba(56,189,248,0.28)", "rgba(14,116,144,0.08)"],
      ["rgba(255,204,70,0.26)", "rgba(245,158,11,0.05)"],
    ];
    nebulaSprites = [];
    for (let n = 0; n < 10; n++) {
      const [ci, cm] = nebulaColors[n % nebulaColors.length];
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createGlowTexture(ci, cm),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const ang = (n / 10) * Math.PI * 2;
      const dist = 8 + (n % 3) * 5;
      sp.position.set(Math.cos(ang) * dist, (Math.random() - 0.5) * 3.5 - 0.6, Math.sin(ang) * dist);
      const scale = 12 + Math.random() * 10;
      sp.scale.set(scale, scale * 0.72, 1);
      sp.userData = { sx: scale, sy: scale * 0.72, phase: n * 0.9 };
      orbitGroup.add(sp);
      nebulaSprites.push(sp);
    }

    // ---- 3. BLACK HOLE (menggantikan kue) ----
    const diskCount = isMobile ? cfg.performance.mobileDiskParticles : cfg.performance.desktopDiskParticles;
    holeGroup = buildBlackHole(THREE, diskCount || 6000);
    orbitGroup.add(holeGroup);

    // ---- 4. Kubus foto 3D & kartu Polaroid (semua dari cfg.photos) ----
    interactiveMeshes = [];
    let photos = [];
    let photoMeshes = [];
    let generation = 0;

    function addPhotoMesh(photo, idx, img) {
      const angle = (idx / photos.length) * Math.PI * 2 + Math.PI / 2;
      const radius = 9.2 + (idx % 2) * 2.1;
      const label = photo.label || `Foto ${idx + 1}`;
      const isCube = idx % 2 === 0;

      if (isCube) {
        const cubeGeo = new THREE.BoxGeometry(1.75, 1.75, 1.75);
        let cubeMat;
        if (img) {
          // potong tengah jadi persegi agar foto tidak gepeng di kubus
          const sq = document.createElement("canvas");
          sq.width = sq.height = 512;
          const side = Math.min(img.width, img.height);
          sq.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 512, 512);
          const photoTex = new THREE.Texture(sq);
          photoTex.needsUpdate = true;
          cubeMat = new THREE.MeshBasicMaterial({ map: photoTex });
        } else {
          const tex = new THREE.CanvasTexture(createPlaceholderCanvas(label, 256, 256));
          cubeMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide });
        }
        const cube = new THREE.Mesh(cubeGeo, cubeMat);
        cube.position.set(Math.cos(angle) * radius, 1.2 + Math.sin(idx * 2.1) * 1.6, Math.sin(angle) * radius);
        cube.userData = { photo, isCube: true, baseY: cube.position.y, phase: idx * 1.2 };
        const wire = new THREE.LineSegments(
          new THREE.EdgesGeometry(cubeGeo),
          new THREE.LineBasicMaterial({ color: 0xffe07d, transparent: true, opacity: 0.72 })
        );
        cube.add(wire);
        orbitGroup.add(cube);
        interactiveMeshes.push(cube);
        photoMeshes.push(cube);
      } else {
        let planeMat;
        if (img) {
          const polTex = new THREE.CanvasTexture(createPolaroidCanvas(photo, img));
          polTex.needsUpdate = true;
          planeMat = new THREE.MeshBasicMaterial({ map: polTex, side: THREE.DoubleSide });
        } else {
          const tex = new THREE.CanvasTexture(createPlaceholderCanvas(label, 260, 310));
          planeMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
        }
        const card = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.45), planeMat);
        card.position.set(Math.cos(angle) * radius, 0.4 + Math.cos(idx * 1.7) * 1.9, Math.sin(angle) * radius);
        card.rotation.y = -angle + Math.PI / 2;
        card.rotation.z = ((idx % 3) - 1) * 0.14;
        card.userData = { photo, isCube: false, baseY: card.position.y, phase: idx * 0.9 };
        orbitGroup.add(card);
        interactiveMeshes.push(card);
        photoMeshes.push(card);
      }
    }

    // Hanya foto pilihan penerima yang ditampilkan (bisa berubah saat ia mengulang)
    rebuildPhotos = () => {
      const gen = ++generation;
      photoMeshes.forEach((m) => {
        orbitGroup.remove(m);
        const i = interactiveMeshes.indexOf(m);
        if (i >= 0) interactiveMeshes.splice(i, 1);
      });
      photoMeshes = [];
      photos = userPhotos.slice();
      photos.forEach((photo, idx) => {
        const img = new Image();
        img.onload = () => gen === generation && addPhotoMesh({ ...photo, title: "Momenmu ✨" }, idx, img);
        img.src = photo.url;
      });
    };
    rebuildPhotos();

    // ---- 5. Teks tipografi bercahaya mengorbit ----
    const texts = cfg.galaxyTexts || [];
    texts.forEach((txt, idx) => {
      const ang = (idx / Math.max(1, texts.length)) * Math.PI * 2 + 0.4;
      const r = 11.4;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createGlowTextTexture(txt),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sp.position.set(Math.cos(ang) * r, 3.1 + (idx % 2 === 0 ? 1.1 : -0.8), Math.sin(ang) * r);
      sp.scale.set(5.4, 1.35, 1);
      orbitGroup.add(sp);
    });

    // ---- 5b. Satu konstelasi gabungan ----
    formation = buildConstellation(THREE, fin.constellation || {});
    orbitGroup.add(formation.holder);

    // ---- 6. Interaksi: seret (putar), cubit/gulir (zoom), ketuk (foto) ----
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pts = new Map();
    let pinchPrev = 0;
    const pinchDist = () => {
      const a = Array.from(pts.values());
      return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
    };
    const notifyView = () => onViewChange && onViewChange({ top: tiltBase > 1.0 });

    function onPointerDown(e) {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        isDragging = true;
        multiTouched = false;
        dragDelta = 0;
        dragStart.x = e.clientX;
        dragStart.y = e.clientY;
      } else if (pts.size === 2) {
        isDragging = false;
        multiTouched = true;
        pinchPrev = pinchDist();
      }
    }

    function onPointerMove(e) {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pts.size >= 2) {
        const d = pinchDist();
        if (pinchPrev > 0 && d > 0) {
          zoomTarget = clamp(zoomTarget * (pinchPrev / d), 0.5, 1.7);
          if (focus.on) setFocus(false);
        }
        pinchPrev = d;
        return;
      }
      if (isDragging) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        dragDelta += Math.abs(dx) + Math.abs(dy);
        if (focus.on && dragDelta > 10) setFocus(false);
        targetRot.y += dx * 0.0055;
        tiltBase = clamp(tiltBase + dy * 0.005, -MAX_TILT, MAX_TILT);
        dragStart.x = e.clientX;
        dragStart.y = e.clientY;
        notifyView();
      } else if (e.pointerType === "mouse") {
        parallaxX = ny * 0.07;
      }
      if (camera && e.pointerType === "mouse") {
        camera.position.x += (nx * 1.4 - camera.position.x) * 0.04;
      }
    }

    function endPointer(e, allowClick) {
      const wasClick = dragDelta < 8 && !multiTouched && pts.size === 1;
      pts.delete(e.pointerId);
      if (pts.size === 0) isDragging = false;
      pinchPrev = 0;
      if (allowClick && wasClick && interactiveMeshes.length && onPhotoClick) {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(interactiveMeshes, false);
        if (hits.length > 0 && hits[0].object.userData.photo) {
          onPhotoClick(hits[0].object.userData.photo);
        }
      }
    }
    const onPointerUp = (e) => endPointer(e, true);
    const onPointerCancel = (e) => endPointer(e, false);

    function onWheel(e) {
      e.preventDefault();
      zoomTarget = clamp(zoomTarget * Math.exp(e.deltaY * 0.0012), 0.5, 1.7);
      if (focus.on) setFocus(false);
    }

    function onResize() {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("resize", onResize);

    cleanupFns.push(() => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("resize", onResize);
    });

    if (pendingWish.text) setWish(pendingWish.text, pendingWish.label);
  }

  // Fallback elegan berbasis Canvas 2D jika WebGL/Three.js CDN tidak tersedia
  function initFallback2D(canvas) {
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const stars = Array.from({ length: 240 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 2 + 0.4,
      p: Math.random() * Math.PI * 2,
    }));

    function draw(t) {
      if (!active) return;
      ctx.fillStyle = "#040614";
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.55);
      g.addColorStop(0, "rgba(245, 183, 0, 0.22)");
      g.addColorStop(0.45, "rgba(139, 92, 246, 0.16)");
      g.addColorStop(1, "rgba(3, 4, 14, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      stars.forEach((s) => {
        const a = 0.2 + 0.8 * Math.abs(Math.sin(t * 0.002 + s.p));
        ctx.fillStyle = `rgba(255,244,200,${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.save();
      ctx.translate(w / 2, h / 2);
      for (let i = 0; i < 160; i++) {
        const a = i * 0.2 + t * 0.0005;
        const r = 40 + i * 1.6;
        ctx.fillStyle = i % 3 === 0 ? "#FFE885" : i % 3 === 1 ? "#F5A623" : "#FFFFFF";
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.32, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      rafId = requestAnimationFrame(draw);
    }
    function onResize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", onResize);
    cleanupFns.push(() => window.removeEventListener("resize", onResize));
    rafId = requestAnimationFrame(draw);
  }

  // ==========================================================================
  //  ANIMASI
  // ==========================================================================
  let clockStart = performance.now();
  let lastFrame = performance.now();
  let tmpV = null;

  function updateMeteors(dt) {
    meteors.forEach((m) => {
      if (m.t < 0) {
        m.delay -= dt;
        if (m.delay > 0) return;
        const left = Math.random() < 0.5;
        const ang = 0.25 + Math.random() * 0.45;
        m.dir.set(left ? 1 : -1, -Math.sin(ang) / Math.cos(ang) * 0.5).normalize();
        m.start = { x: (left ? -1 : 1) * (18 + Math.random() * 34), y: 14 + Math.random() * 30, z: -55 - Math.random() * 20 };
        m.t = 0;
        m.dur = 0.9 + Math.random() * 0.6;
        m.mesh.visible = true;
        m.mesh.rotation.z = Math.atan2(m.dir.y, m.dir.x);
        return;
      }
      m.t += dt;
      const k = m.t / m.dur;
      if (k >= 1) {
        m.t = -1;
        m.delay = 3 + Math.random() * 6;
        m.mesh.visible = false;
        m.mesh.material.opacity = 0;
        return;
      }
      const sp = 75;
      m.mesh.position.set(m.start.x + m.dir.x * sp * m.t, m.start.y + m.dir.y * sp * m.t, m.start.z);
      m.mesh.material.opacity = Math.sin(Math.PI * k) * 0.95;
    });
  }

  function updateConstellation(t, timeline, lv, glowK, dt) {
    const f = formation;
    if (!f) return;
    const THREE = window.THREE;
    const wide = camera.aspect >= 1.1;
    if (wide !== f.wide) applyLayout(f, wide);

    const conf = (window.BIRTHDAY_CONFIG.finale || {}).constellation || {};
    const raw = clamp01((timeline - (conf.revealAt || 0)) / Math.max(0.1, conf.fadeSeconds || 8));
    const e = raw * raw * (3 - 2 * raw);
    f.amount = e;

    orbitGroup.updateMatrixWorld(true);
    if (!tmpV) tmpV = new THREE.Vector3();
    f.holder.getWorldPosition(tmpV);
    const dist = camera.position.distanceTo(tmpV);
    const prox = focus.on ? 1 : smoothstep(6, 15, dist);

    const visible = e * prox > 0.003;
    f.holder.visible = visible;
    if (!visible) return;

    // Selalu menghadap kamera → huruf/angka terbaca dari sudut mana pun
    f.holder.lookAt(camera.position);

    const pulse = lv.pulse * glowK;
    let maxLp = 0;
    f.parts.forEach((p) => {
      p.stars.forEach((s) => {
        const local = clamp01((e - s.off) / 0.45);
        const tw = 0.5 + 0.5 * Math.sin(t * 2.6 + s.phase);
        const sc = s.base * (0.55 + 0.45 * local) * (1 + 0.24 * pulse + 0.18 * tw);
        s.sprite.scale.set(sc, sc, 1);
        s.sprite.material.opacity = clamp01(local * prox * (0.62 + 0.3 * tw + 0.25 * pulse));
      });
      const lp = clamp01((e - 0.3) / 0.7);
      maxLp = Math.max(maxLp, lp);
      p.lines.geometry.setDrawRange(0, Math.floor(p.segCount * lp) * 2);
      p.lineMat.opacity = 0.5 * prox * (0.8 + 0.4 * pulse) * Math.min(1, lp * 3);
    });
    f.cMat.opacity = 0.22 * prox * clamp01((maxLp - 0.7) / 0.3);
    f.connectors.geometry.setDrawRange(0, maxLp > 0.7 ? 4 : 0);
  }

  function animate() {
    if (!active) return;
    rafId = requestAnimationFrame(animate);
    const nowMs = performance.now();
    const dt = Math.min((nowMs - lastFrame) / 1000, 0.1);
    lastFrame = nowMs;
    const t = (nowMs - clockStart) * 0.001;

    const cfg = window.BIRTHDAY_CONFIG;
    const fin = cfg.finale || {};
    const rotCfg = fin.rotation || { min: 0.03, max: 0.17, smoothing: 1.4 };
    const glowCfg = fin.glow || { stars: 1, nebula: 1 };

    // ---- Level musik (Web Audio AnalyserNode) ----
    const lv = window.FinaleAudio ? window.FinaleAudio.update(dt) : { energy: 0, pulse: 0 };
    const timeline = window.FinaleAudio ? window.FinaleAudio.getTimeline() : t;
    const eased = lv.energy * lv.energy * (3 - 2 * lv.energy);

    // ---- Kecepatan rotasi: pelan saat piano, menguat saat orkestra, mulus ----
    const speedTarget = rotCfg.min + (rotCfg.max - rotCfg.min) * eased;
    spinSpeed += (speedTarget - spinSpeed) * (1 - Math.exp(-dt / Math.max(0.05, rotCfg.smoothing)));

    if (starMat) {
      starMat.uniforms.uTime.value = t;
      starMat.uniforms.uGlow.value = 0.9 + (0.55 * lv.pulse + 0.25 * lv.energy) * glowCfg.stars;
    }

    // ---- Orientasi kamera (putar bebas, miring ±86°) ----
    if (focus.on) {
      targetRot.x = 0.04;
    } else {
      targetRot.x = tiltBase + parallaxX;
      if (!paused && !isDragging) targetRot.y += spinSpeed * dt;
    }
    const kRot = 1 - Math.exp(-dt / 0.27);
    currentRot.x += (targetRot.x - currentRot.x) * kRot;
    currentRot.y += (targetRot.y - currentRot.y) * kRot;
    if (orbitGroup) {
      orbitGroup.rotation.y = currentRot.y;
      orbitGroup.rotation.x = currentRot.x;
    }
    zoom += (zoomTarget - zoom) * (1 - Math.exp(-dt / 0.2));

    // ---- Black hole: cakram berputar lebih cepat saat musik menguat ----
    diskPhase += dt * (0.32 + 1.7 * eased) * (paused ? 0 : 1);
    if (diskMat) {
      diskMat.uniforms.uPhase.value = diskPhase;
      diskMat.uniforms.uTime.value = t;
      diskMat.uniforms.uGlow.value = 0.85 + (0.5 * lv.pulse + 0.3 * lv.energy) * glowCfg.stars;
    }
    if (ringSprite) {
      const s = 9.2 * (1 + 0.035 * lv.pulse);
      ringSprite.scale.set(s, s, 1);
      ringSprite.material.opacity = clamp01(0.78 + 0.22 * lv.pulse);
    }
    if (haloSprite) {
      const s = 26 * (1 + 0.05 * lv.pulse + 0.02 * Math.sin(t * 0.6));
      haloSprite.scale.set(s, s, 1);
      haloSprite.material.opacity = clamp01(0.55 + 0.35 * lv.energy + 0.15 * lv.pulse);
    }

    // Spiral galaksi berputar sedikit lebih cepat dari grupnya
    if (galaxyPoints && !paused && !focus.on) {
      galaxyPoints.rotation.y += spinSpeed * 0.35 * dt;
    }

    // ---- Kilau galaksi & denyut nebula ----
    if (galaxyMat) {
      galaxyMat.opacity = clamp01(0.62 + (0.26 * lv.energy + 0.14 * lv.pulse) * glowCfg.stars);
      galaxyMat.size = 0.24 * (1 + 0.1 * lv.pulse * glowCfg.stars);
    }
    nebulaSprites.forEach((sp) => {
      const d = sp.userData;
      const breathe = 1 + 0.035 * Math.sin(t * 0.5 + d.phase);
      const beat = 1 + 0.07 * lv.pulse * glowCfg.nebula;
      sp.scale.set(d.sx * breathe * beat, d.sy * breathe * beat, 1);
      sp.material.opacity = clamp01(0.6 + (0.32 * lv.pulse + 0.18 * lv.energy) * glowCfg.nebula);
    });

    // Kubus & polaroid mengambang (putaran kubus ikut tempo musik)
    const spinMul = spinSpeed / 0.132;
    interactiveMeshes.forEach((m) => {
      m.position.y = m.userData.baseY + Math.sin(t * 1.1 + m.userData.phase) * 0.25;
      if (m.userData.isCube && !paused) {
        m.rotation.x += 0.24 * spinMul * dt;
        m.rotation.y += 0.36 * spinMul * dt;
      }
    });

    // Bintang harapan berdenyut
    if (wishObj) {
      const tw = 0.5 + 0.5 * Math.sin(t * 2.2);
      const s = 2.6 * (1 + 0.25 * tw + 0.2 * lv.pulse);
      wishObj.star.scale.set(s, s, 1);
      wishObj.group.position.y = 4.4 + Math.sin(t * 0.7) * 0.3;
    }

    updateMeteors(dt);

    // ---- Kamera ----
    if (camera) {
      let camY = baseCam.y + Math.sin(t * 0.13) * 0.45 * (0.4 + 0.6 * eased);
      let camZ = (baseCam.z - 1.1 * eased) * zoom;
      let look = { x: 0, y: 0.2, z: 0 };
      if (focus.on && formation) {
        const dist = focusDistance();
        camZ = formation.radius + dist;
        camY = formation.baseY + 0.6;
        look = { x: 0, y: formation.baseY - 0.4, z: formation.radius };
      }
      const kc = 1 - Math.exp(-dt / (focus.on ? 0.45 : 0.5));
      camera.position.y += (camY - camera.position.y) * kc;
      camera.position.z += (camZ - camera.position.z) * kc;
      lookNow.x += (look.x - lookNow.x) * kc;
      lookNow.y += (look.y - lookNow.y) * kc;
      lookNow.z += (look.z - lookNow.z) * kc;
    }

    if (renderer && scene && camera) {
      camera.lookAt(lookNow.x, lookNow.y, lookNow.z);
      camera.updateMatrixWorld();
      updateConstellation(t, timeline, lv, glowCfg.stars, dt);
      // Sprite cincin & halo ikut menghadap kamera secara otomatis (Sprite)
      if (deep) deep.update(t, camera);
      renderer.render(scene, camera);
    }
  }

  function start(canvas, photoClickHandler) {
    onPhotoClick = photoClickHandler || null;
    active = true;
    lastFrame = performance.now();
    if (!canvas) return;

    // Masuk ulang: kembali ke tampilan awal yang tenang
    focus.on = false;
    if (onFocusChange) onFocusChange(false);
    tiltBase = BASE_ROT_X;
    zoom = zoomTarget = 1;
    if (onViewChange) onViewChange({ top: false });
    spinSpeed = (window.BIRTHDAY_CONFIG.finale && window.BIRTHDAY_CONFIG.finale.rotation && window.BIRTHDAY_CONFIG.finale.rotation.min) || 0.03;

    if (window.THREE) {
      if (!initialized) {
        try {
          initThree(canvas);
          initialized = true;
        } catch (err) {
          console.warn("WebGL unavailable, using 2D fallback:", err);
          initFallback2D(canvas);
          return;
        }
      }
      if (!rafId) animate();
    } else {
      initFallback2D(canvas);
    }
  }

  function stop() {
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function togglePause() {
    paused = !paused;
    return paused;
  }

  /** Putar kamera sebesar `rad` radian (mis. ±π/2 = 90°). */
  function rotateBy(rad) {
    if (focus.on) setFocus(false);
    targetRot.y += rad;
  }

  /** Beralih antara pandangan samping (default) dan dari atas. */
  function toggleTopView() {
    const goTop = tiltBase < 1.0;
    tiltBase = goTop ? 1.3 : BASE_ROT_X;
    if (focus.on) setFocus(false);
    if (onViewChange) onViewChange({ top: goTop });
    return goTop;
  }

  /** Dekati konstelasi (panggil lagi = lepas). */
  function focusConstellation() {
    return setFocus(!focus.on);
  }

  function setPhotos(list) {
    const next = list || [];
    const same = next.map((p) => p.id).join() === userPhotos.map((p) => p.id).join();
    userPhotos = next.slice();
    if (!same && rebuildPhotos) rebuildPhotos();
  }

  return {
    setPhotos,
    start,
    stop,
    togglePause,
    rotateBy,
    toggleTopView,
    focusConstellation,
    setWish,
    getFocus: () => focus.on,
    onFocusChange: (fn) => {
      onFocusChange = fn;
    },
    onViewChange: (fn) => {
      onViewChange = fn;
    },
  };
})();
