/**
 * ============================================================================
 *  FLOWERS.JS — Generator Bunga Cat Air (SVG) & Animasi Ledakan Babak 1
 * ============================================================================
 *  Menghasilkan 5 jenis bunga bergaya cat air:
 *  - sunflower (Bunga Matahari)
 *  - rose (Mawar)
 *  - daisy (Daisy)
 *  - lily (Lily)
 *  - hydrangea (Hydrangea)
 */

window.WatercolorFlowers = (function () {
  const TYPES = ["sunflower", "rose", "daisy", "lily", "hydrangea"];

  let uidCounter = 0;
  function nextId(prefix) {
    uidCounter += 1;
    return `${prefix}-${uidCounter}`;
  }

  function createSunflowerSVG() {
    const gId = nextId("sf");
    let petals = "";
    for (let i = 0; i < 16; i++) {
      const ang = i * 22.5;
      const color = i % 2 === 0 ? "#F9C72A" : "#F3A918";
      petals += `<ellipse cx="50" cy="18" rx="7.5" ry="20" fill="${color}" opacity="0.9" transform="rotate(${ang} 50 50)"/>`;
    }
    return `
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <radialGradient id="${gId}" cx="45%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#8A572A"/>
            <stop offset="70%" stop-color="#583416"/>
            <stop offset="100%" stop-color="#3C210C"/>
          </radialGradient>
        </defs>
        <g opacity="0.95">${petals}</g>
        <circle cx="50" cy="50" r="19" fill="url(#${gId})"/>
        <circle cx="50" cy="50" r="14" fill="none" stroke="rgba(255,214,120,0.35)" stroke-width="2" stroke-dasharray="2 4"/>
      </svg>
    `;
  }

  function createRoseSVG() {
    const gId = nextId("rs");
    return `
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <radialGradient id="${gId}" cx="45%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#FFD0C6"/>
            <stop offset="52%" stop-color="#E78A8F"/>
            <stop offset="100%" stop-color="#C25667"/>
          </radialGradient>
        </defs>
        <g opacity="0.82">
          <circle cx="38" cy="40" r="24" fill="#F4ACB1"/>
          <circle cx="62" cy="42" r="23" fill="#EC9A9F"/>
          <circle cx="52" cy="64" r="23" fill="#E38B92"/>
          <circle cx="36" cy="58" r="20" fill="#F7B7B5"/>
        </g>
        <circle cx="50" cy="50" r="24" fill="url(#${gId})"/>
        <path d="M50 38 c8 0 13 6 12 13 c-1 8 -9 13 -16 10 c-8 -3 -10 -12 -5 -18 c4 -5 10 -6 14 -3" fill="none" stroke="rgba(255,244,238,0.68)" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M50 45 c4 0 7 3 6 7 c-1 4 -5 6 -8 4" fill="none" stroke="rgba(165,58,76,0.45)" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `;
  }

  function createDaisySVG() {
    let petals = "";
    for (let i = 0; i < 12; i++) {
      const ang = i * 30;
      petals += `<ellipse cx="50" cy="21" rx="8" ry="20" fill="#FFFDF5" stroke="rgba(225,204,158,0.45)" stroke-width="1" transform="rotate(${ang} 50 50)"/>`;
    }
    return `
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <g>${petals}</g>
        <circle cx="50" cy="50" r="14" fill="#F6BE24"/>
        <circle cx="47" cy="47" r="6" fill="#FFE680" opacity="0.72"/>
      </svg>
    `;
  }

  function createLilySVG() {
    const gId = nextId("ly");
    let petals = "";
    for (let i = 0; i < 6; i++) {
      const ang = i * 60;
      petals += `<path d="M50 50 C40 34 38 16 50 8 C62 16 60 34 50 50 Z" fill="url(#${gId})" opacity="0.92" transform="rotate(${ang} 50 50)"/>`;
    }
    return `
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <linearGradient id="${gId}" x1="50%" y1="100%" x2="50%" y2="0%">
            <stop offset="0%" stop-color="#FDE8BE"/>
            <stop offset="48%" stop-color="#FFFDF7"/>
            <stop offset="100%" stop-color="#F7C7BE"/>
          </linearGradient>
        </defs>
        <g>${petals}</g>
        <circle cx="50" cy="50" r="6" fill="#F2AE2E"/>
        <g stroke="#B86B1A" stroke-width="1.6" stroke-linecap="round">
          <line x1="50" y1="50" x2="40" y2="38"/>
          <line x1="50" y1="50" x2="60" y2="39"/>
          <line x1="50" y1="50" x2="50" y2="34"/>
        </g>
        <circle cx="40" cy="38" r="2.2" fill="#9E4A10"/>
        <circle cx="60" cy="39" r="2.2" fill="#9E4A10"/>
        <circle cx="50" cy="34" r="2.2" fill="#9E4A10"/>
      </svg>
    `;
  }

  function createHydrangeaSVG() {
    const palette = ["#C9DDF4", "#B7D0F0", "#DFEBFA", "#E4D3F5", "#C4DFF0"];
    const offsets = [
      [50, 34],
      [34, 44],
      [66, 44],
      [40, 62],
      [60, 62],
      [50, 50],
      [26, 56],
      [74, 56],
      [50, 72],
    ];
    let florets = "";
    offsets.forEach(([x, y], i) => {
      const c = palette[i % palette.length];
      florets += `
        <g transform="translate(${x} ${y})" opacity="0.9">
          <circle cx="-6" cy="0" r="7.5" fill="${c}"/>
          <circle cx="6" cy="0" r="7.5" fill="${c}"/>
          <circle cx="0" cy="-6" r="7.5" fill="${c}"/>
          <circle cx="0" cy="6" r="7.5" fill="${c}"/>
          <circle cx="0" cy="0" r="2.3" fill="#FFF7D6"/>
        </g>
      `;
    });
    return `<svg viewBox="0 0 100 100" width="100%" height="100%">${florets}</svg>`;
  }

  function getFlowerSVG(type) {
    switch (type) {
      case "sunflower":
        return createSunflowerSVG();
      case "rose":
        return createRoseSVG();
      case "daisy":
        return createDaisySVG();
      case "lily":
        return createLilySVG();
      case "hydrangea":
        return createHydrangeaSVG();
      default:
        return createSunflowerSVG();
    }
  }

  function renderDriedBouquet(container) {
    if (!container) return;
    container.innerHTML = `
      <svg viewBox="0 0 220 160" width="100%" height="100%">
        <g stroke="#9F8054" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.82">
          <path d="M110 155 Q102 100 72 44"/>
          <path d="M110 155 Q110 96 110 28"/>
          <path d="M110 155 Q122 102 154 48"/>
          <path d="M110 155 Q92 110 52 72"/>
          <path d="M110 155 Q134 112 172 78"/>
        </g>
        <g fill="#C8B18B" opacity="0.85">
          <ellipse cx="68" cy="52" rx="10" ry="4" transform="rotate(-35 68 52)"/>
          <ellipse cx="152" cy="58" rx="10" ry="4" transform="rotate(35 152 58)"/>
          <ellipse cx="86" cy="86" rx="11" ry="4.5" transform="rotate(-48 86 86)"/>
          <ellipse cx="136" cy="88" rx="11" ry="4.5" transform="rotate(48 136 88)"/>
        </g>
        <circle cx="110" cy="30" r="16" fill="#F2BE36" opacity="0.92"/>
        <circle cx="110" cy="30" r="6.5" fill="#6E421B"/>
        <circle cx="72" cy="46" r="14" fill="#E89A9D" opacity="0.92"/>
        <circle cx="154" cy="48" r="15" fill="#FFF8E2" stroke="#D8C29B" stroke-width="1.5"/>
        <circle cx="154" cy="48" r="5" fill="#F0B624"/>
        <circle cx="52" cy="74" r="12" fill="#C9DCF2" opacity="0.9"/>
        <circle cx="172" cy="78" r="12" fill="#F5CFD6" opacity="0.9"/>
      </svg>
    `;
  }

  return {
    renderDriedBouquet,
  };
})();
