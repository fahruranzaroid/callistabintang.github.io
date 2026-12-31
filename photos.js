/**
 * PHOTOS.JS — Foto milik penerima (Bagian 4)
 * Foto TIDAK diunggah ke mana pun: hanya dikecilkan di browser lalu disimpan
 * di perangkatnya sendiri (IndexedDB). Jika penyimpanan diblokir, foto hanya
 * bertahan selama halaman terbuka.
 */
window.PhotoStore = (function () {
  const DB = "birthday-my-photos";
  const STORE = "photos";
  const MAX_SIDE = 1200;
  let items = [];
  let listener = null;
  let dbPromise = null;

  function open() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve) => {
        try {
          const req = indexedDB.open(DB, 1);
          req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
    }
    return dbPromise;
  }

  async function run(mode, fn) {
    const db = await open();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result === undefined ? true : req.result);
        tx.onerror = tx.onabort = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  const emit = () => listener && listener(items.slice());

  // Kecilkan gambar (sekaligus membuang data lokasi/EXIF dari file asli)
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        const g = c.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.86));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("format"));
      };
      img.src = url;
    });
  }

  return {
    list: () => items.slice(),
    onChange(fn) {
      listener = fn;
      emit();
    },
    async load() {
      const saved = await run("readonly", (s) => s.getAll());
      if (Array.isArray(saved)) {
        const have = new Set(items.map((p) => p.id));
        items = saved.filter((p) => !have.has(p.id)).concat(items).sort((a, b) => a.added - b.added);
      }
      emit();
    },
    async add(file) {
      const url = await shrink(file);
      const added = Date.now() + Math.random();
      const item = { id: `foto-${added}`, added, url };
      items.push(item);
      await run("readwrite", (s) => s.put(item));
      emit();
    },
    async remove(id) {
      items = items.filter((p) => p.id !== id);
      await run("readwrite", (s) => s.delete(id));
      emit();
    },
  };
})();
