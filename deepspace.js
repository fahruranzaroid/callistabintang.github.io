/**
 * DEEPSPACE.JS — Detail tambahan Bagian 6:
 *  taburan bintang halus, sabuk bebatuan luar angkasa, dan komet bergerak.
 */
window.DeepSpace = (function () {
  function glowTexture(THREE, rgb) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.16, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.38, `rgba(${rgb},0.45)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // Bongkahan batu tak beraturan (titik yang sama digeser sama besar agar tidak retak)
  function rockGeometry(THREE) {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.attributes.position;
    const seen = {};
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
      if (!seen[key]) seen[key] = 0.65 + Math.random() * 0.6;
      p.setXYZ(i, p.getX(i) * seen[key], p.getY(i) * seen[key], p.getZ(i) * seen[key]);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function build(scene, orbit, THREE, mobile) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // ---- Bintang halus & tajam di kejauhan ----
    const n = mobile ? 2600 : 6000;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const tints = [[1, 1, 1], [0.75, 0.85, 1], [1, 0.9, 0.7]];
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(130);
      pos.set([v.x, v.y, v.z], i * 3);
      const b = 0.2 + Math.pow(Math.random(), 2) * 0.7;
      col.set(tints[i % 3].map((x) => x * b), i * 3);
    }
    const dust = new THREE.BufferGeometry();
    dust.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    dust.setAttribute("color", new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(dust, new THREE.PointsMaterial({
      size: 1.2 * dpr, sizeAttenuation: false, vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })));

    // ---- Sabuk bebatuan mengelilingi black hole (ikut berputar dengan galaksi) ----
    const belt = new THREE.Group();
    belt.rotation.z = 0.08;
    orbit.add(belt);
    const rocks = mobile ? 230 : 480;
    const geo = rockGeometry(THREE);
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ color: 0x9c8b7c, roughness: 0.92, metalness: 0.05, flatShading: true }),
      rocks
    );
    const o = new THREE.Object3D();
    for (let i = 0; i < rocks; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 12.2 + Math.random() * 4;
      o.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 1.5 - 0.7, Math.sin(a) * r);
      o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const s = 0.045 + Math.pow(Math.random(), 4) * 0.42;
      o.scale.set(s, s * (0.65 + Math.random() * 0.5), s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    belt.add(mesh);
    const core = new THREE.PointLight(0xffc46b, 1.7, 60);
    orbit.add(core);
    const side = new THREE.DirectionalLight(0x9fb8ff, 0.75);
    side.position.set(-1, 0.8, 0.6);
    scene.add(side, new THREE.AmbientLight(0x50406e, 0.65));

    // ---- Komet: kepala bercahaya + ekor partikel yang memudar ----
    const TAIL = mobile ? 70 : 110;
    const palettes = [
      { rgb: "120,200,255", c: [0.45, 0.75, 1] },
      { rgb: "255,205,120", c: [1, 0.75, 0.4] },
      { rgb: "190,160,255", c: [0.72, 0.6, 1] },
    ];
    const dot = glowTexture(THREE, "255,255,255");
    const comets = Array.from({ length: mobile ? 4 : 5 }, (_, i) => {
      const look = palettes[i % palettes.length];
      const head = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(THREE, look.rgb), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false,
      }));
      const tp = new Float32Array(TAIL * 3);
      const tc = new Float32Array(TAIL * 3);
      for (let k = 0; k < TAIL; k++) {
        const fade = Math.pow(1 - k / TAIL, 1.6);
        tc.set(look.c.map((x) => x * fade), k * 3);
      }
      const tg = new THREE.BufferGeometry();
      tg.setAttribute("position", new THREE.BufferAttribute(tp, 3));
      tg.setAttribute("color", new THREE.BufferAttribute(tc, 3));
      const tail = new THREE.Points(tg, new THREE.PointsMaterial({
        size: 0.75, map: dot, vertexColors: true, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false,
      }));
      tail.frustumCulled = false;
      head.visible = tail.visible = false;
      scene.add(head, tail);
      return { head, tail, wait: i * 1.8, age: 0, life: 0, from: new THREE.Vector3(), vel: new THREE.Vector3() };
    });

    function launch(cm, camera) {
      const z = -8 - Math.random() * 20;
      const halfH = (camera.position.z - z) * Math.tan((camera.fov * Math.PI) / 360);
      const halfW = halfH * camera.aspect;
      const dir = Math.random() < 0.5 ? 1 : -1;
      cm.from.set(-dir * (halfW + 2), halfH * (-0.1 + Math.random() * 0.95), z);
      const to = new THREE.Vector3(dir * (halfW + 2), cm.from.y - halfH * (0.3 + Math.random() * 0.6), z);
      cm.life = 4.5 + Math.random() * 3;
      cm.vel.subVectors(to, cm.from).divideScalar(cm.life);
      cm.age = 0;
      cm.head.visible = cm.tail.visible = true;
    }

    let last = null;
    return {
      update(t, camera) {
        const dt = last === null ? 0.016 : Math.min(0.1, t - last);
        last = t;
        belt.rotation.y = t * 0.035;
        comets.forEach((cm) => {
          if (!cm.head.visible) {
            cm.wait -= dt;
            if (cm.wait <= 0) launch(cm, camera);
            return;
          }
          cm.age += dt;
          cm.head.position.copy(cm.from).addScaledVector(cm.vel, cm.age);
          const s = 1.7 + 0.15 * Math.sin(t * 14);
          cm.head.scale.set(s, s, 1);
          const speed = cm.vel.length();
          const len = Math.min(9, speed * cm.age); // ekor memanjang dari nol
          const p = cm.tail.geometry.attributes.position;
          for (let k = 0; k < TAIL; k++) {
            const d = (k / TAIL) * len;
            const spread = (k / TAIL) * 0.05;
            p.setXYZ(
              k,
              cm.head.position.x - (cm.vel.x / speed) * d + Math.sin(k * 12.9) * spread,
              cm.head.position.y - (cm.vel.y / speed) * d + Math.cos(k * 7.3) * spread,
              cm.head.position.z
            );
          }
          p.needsUpdate = true;
          // ekor harus sudah keluar layar sebelum komet diulang
          if (cm.age > cm.life + 9 / speed) {
            cm.head.visible = cm.tail.visible = false;
            cm.wait = 0.5 + Math.random() * 2.5;
          }
        });
      },
    };
  }

  return { build };
})();
