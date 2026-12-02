'use strict';
/* =========================================================
   KOS DEPOK — kota pixel (canvas)
   Jalan panjang dari Gerbang UI sampai Situ Rawa Besar.
   Kos digambar terpotong (dollhouse) supaya isi kamar kelihatan.
   ========================================================= */
(function (D) {
  const Scene = window.Scene = { onHit: null, onTrain: null };
  const R = Math.round;
  // cv/dctx = canvas yang tampil (resolusi asli layar), buf/ctx = buffer pixel-art (1 px dunia = 1 px buffer)
  let cv, dctx, buf, ctx, wrap, ov, ovx;
  let scale = 3, userScale = null, vw = 0, vh = 0;
  let P = 2, dpr = 1;            // P = piksel layar per piksel dunia (selalu bilangan bulat → tajam)
  let TL = null;                 // daftar teks aktif (teks digambar di lapisan tajam, bukan di buffer)
  let frameTexts = [];
  const lotTexts = {}, decoTexts = {};
  const cam = { x: 0, y: 0 };

  /* ---------- dimensi dunia (peta 2D berbaris) ---------- */
  const MOD = 40, FH = 42, ROOF = 30, LOBBY = 40, YARD = 58, roadH = 42;
  const ROW_H = 470;             // ruang di atas tanah tiap baris: cukup untuk kos 8 lantai + perancah
  const BLOCK_W = 640, GANG_W = 44, TOP_PAD = 20;
  const DECO_W = { ui: 240, masjid: 180, warung: 230, stasiun: 240, gunadarma: 250, mall: 320, ruko2: 220, end: 180, rival1: 260, rival2: 260, rival3: 260 };
  const rivalBySlot = slot => (G.S && G.S.rivals || []).find(r => r.slot === slot);
  let segs = [], ROWS = [], GANGS = [], W = 0, H = 0, trees = [], roofs = [], lamps = [], railY = 0;
  const lotCache = {}, decoCache = {};
  let lotHits = {}, lotRooms = {};
  let hover = null, walkers = [], cars = [], train = null, drops = [], flies = [], cat = null;
  let lastHour = -1, lastDay = -1, outSet = new Set(), flash = 0, carT = 0, pedT = 0, trainT = 3;
  let pats = null, focusId = null, townKey = '';

  /* ---------- util ---------- */
  const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(R(x), R(y), R(w), R(h)); };
  const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(R(x), R(y), 1, 1); };
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const shade = (c, f) => Pixel.shade(c, f);
  // Teks TIDAK digambar ke buffer pixel (itu yang bikin blur). Teks dicatat dalam koordinat dunia,
  // lalu digambar ulang tiap frame di canvas resolusi asli pada posisi bulat (drawTextLayer).
  function text(g, s, x, y, size, col, align = 'left', extra) { (TL || frameTexts).push(Object.assign({ s, x, y, size, col, align }, extra)); }
  function label(g, s, x, y, bg = 'rgba(30,18,8,.86)', fg = '#fff3d6', size = 7) { (TL || frameTexts).push({ s, x, y, size, col: fg, align: 'center', bg }); }
  function drawTextLayer(list) {
    const cx = cam.x, cy = cam.y, W2 = cv.width, H2 = cv.height, minFs = R(12 * dpr);
    for (const t of list) {
      const x = R((t.x - cx) * P), y = R((t.y - cy) * P);
      if (x < -600 || x > W2 + 600 || y < -80 || y > H2 + 40) continue;
      const fs = Math.max(minFs, R(t.size * P));
      dctx.font = `600 ${fs}px "Pixelify Sans", monospace`;
      dctx.textBaseline = 'top';
      const w = Math.ceil(dctx.measureText(t.s).width);
      const tx = t.align === 'center' ? x - R(w / 2) : t.align === 'right' ? x - w : x;
      if (t.bg) {
        const pad = Math.max(2, R(2 * dpr)), ph = fs + pad * 2 - R(fs * 0.15);
        dctx.fillStyle = t.bg; dctx.fillRect(tx - pad * 2, y, w + pad * 4, ph);
        dctx.fillStyle = t.col; dctx.fillText(t.s, tx, y + pad - R(fs * 0.08));
      } else {
        if (t.outline) { dctx.lineJoin = 'round'; dctx.lineWidth = Math.max(2, R(2 * dpr)); dctx.strokeStyle = t.outline; dctx.strokeText(t.s, tx, y); }
        dctx.fillStyle = t.col; dctx.fillText(t.s, tx, y);
      }
    }
  }
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  const weightedPick = arr => { const t = arr.reduce((s, a) => s + a[1], 0); let r = Math.random() * t; for (const [k, w] of arr) { r -= w; if (r <= 0) return k; } return arr[0][0]; };

  const THEMES = {
    home:      { roof: '#b84a30', roof2: '#953722', hi: '#d8694a', wall: '#f2d6a6', wall2: '#dfb880', trim: '#7a4320', base: '#c79a62' },
    gang:      { roof: '#c7793a', roof2: '#a65f2a', hi: '#e0954f', wall: '#efe0c4', wall2: '#d6c39e', trim: '#6b4422', base: '#bca27a' },
    kutek:     { roof: '#4f7f3a', roof2: '#3a6229', hi: '#6ea152', wall: '#efe2c2', wall2: '#d8c597', trim: '#6b4422', base: '#b9a070' },
    beji:      { roof: '#8a4a6a', roof2: '#6b3752', hi: '#a86488', wall: '#f3e2d6', wall2: '#dcc4b2', trim: '#5c3a3f', base: '#bfa190' },
    kober:     { roof: '#3f6aa6', roof2: '#2e4f80', hi: '#5c88c4', wall: '#ece6d6', wall2: '#d3c9b1', trim: '#5a4030', base: '#b8ad95' },
    margonda:  { roof: '#6c4b8c', roof2: '#52386c', hi: '#8a67ab', wall: '#dedad2', wall2: '#c4beb2', trim: '#4a3c4f', base: '#a59f94' },
    ruko:      { roof: '#9a3a3a', roof2: '#782a2a', hi: '#b85252', wall: '#e6dccb', wall2: '#cbbfa8', trim: '#4f3a30', base: '#a89a84' },
    margo:     { roof: '#3c414d', roof2: '#2b2f38', hi: '#565d6c', wall: '#e8eaed', wall2: '#cfd3d8', trim: '#424856', base: '#a9adb4' },
    kelapadua: { roof: '#2f6f8a', roof2: '#22546a', hi: '#4a8ea8', wall: '#efe8d8', wall2: '#d6ccb4', trim: '#4a3a2a', base: '#b3a68c' },
    situ:      { roof: '#2f8a86', roof2: '#226865', hi: '#47a9a4', wall: '#f4e8c8', wall2: '#dcca9e', trim: '#5c4128', base: '#bfa77a' },
  };

  /* =========================================================
     TATA KOTA
     ========================================================= */
  // Tiap baris: top (batas atas), gy (garis tanah), walkY/roadY/walk2Y (trotoar-jalan-trotoar di bawahnya).
  function segWidth(type, id) {
    if (type === 'lot') { const l = G.lotDef(id), FW = l.rpf * MOD + 16; return id === 'home' ? FW + 340 : FW + 120; }
    return DECO_W[id] || 160;
  }
  function buildTown() {
    segs = []; ROWS = []; GANGS = []; lamps = [];
    W = BLOCK_W * 4 + GANG_W * 3;
    let top = TOP_PAD;
    const FILL = ['park', 'houses', 'field', 'trees', 'houses'];
    D.TOWN_ROWS.forEach((row, r) => {
      const gy = top + ROW_H, walkY = gy + YARD, roadY = walkY + 12, walk2Y = roadY + roadH;
      const R0 = { r, top, gy, walkY, roadY, walk2Y, name: row.name, road: row.road, rail: !!row.rail };
      ROWS.push(R0);
      row.blocks.forEach((items, b) => {
        const bx0 = b * (BLOCK_W + GANG_W);
        let x = bx0;
        items.forEach(s => { const [type, id] = s.split(':'); const w = segWidth(type, id); segs.push({ type, id, x, w, row: r }); x += w; });
        const left = bx0 + BLOCK_W - x;
        if (left >= 100) segs.push({ type: 'deco', id: `fill-${r}-${b}`, kind: FILL[(r * 4 + b) % FILL.length], x, w: left, row: r });
      });
      for (let lx = 70; lx < W; lx += 150) lamps.push({ x: lx, y: walkY - 18 });
      top = walk2Y + 10;
      if (row.rail) { railY = top; top += 30; }
    });
    H = top + 18;
    // gang vertikal: dari jalan baris 0 sampai jalan Margonda (baris rel)
    const railRow = ROWS.find(x => x.rail) || ROWS[ROWS.length - 1];
    for (let i = 1; i < 4; i++) GANGS.push({ x: i * BLOCK_W + (i - 1) * GANG_W, y0: ROWS[0].roadY, y1: railRow.roadY + roadH });
    // pohon latar di bagian atas tiap baris (di belakang gedung)
    const rnd = rng(42);
    trees = [];
    ROWS.forEach(row => {
      for (let tx = 6; tx < W; tx += 22 + rnd() * 22) {
        if (GANGS.some(g => tx > g.x - 26 && tx < g.x + GANG_W + 26)) continue;
        trees.push({ x: tx, y: row.top + 50 + rnd() * 120, s: 1 + rnd() * 0.5, k: pickSeeded(rnd, ['round', 'round', 'mango', 'belimbing', 'flame', 'palm']) });
        if (rnd() < 0.3) trees.push({ x: tx + rnd() * 10, y: row.top + 230 + rnd() * 110, s: 1 + rnd() * 0.4, k: pickSeeded(rnd, ['round', 'mango', 'belimbing']) });
      }
    });
    trees.sort((a, b) => a.y - b.y);
    // atap-atap kampung di belakang (kesan permukiman padat Kukusan/Beji)
    roofs = [];
    ROWS.forEach((row, r) => {
      if (r === 0) return; // baris kampus: hutan kota
      for (let rx = 10; rx < W - 60; rx += 48 + rnd() * 30) {
        if (GANGS.some(g => rx + 56 > g.x && rx < g.x + GANG_W)) continue;
        roofs.push({ x: rx, y: row.top + 6 + rnd() * 30, w: 40 + R(rnd() * 16), c: pickSeeded(rnd, ['#b84a30', '#c7793a', '#8a4a6a', '#3f6aa6', '#4f7f3a', '#9a3a3a']) });
      }
    });
  }
  const pickSeeded = (rnd, a) => a[Math.floor(rnd() * a.length)];
  const rowOf = seg => ROWS[seg.row];
  function geo(seg) {
    const l = G.lotDef(seg.id), FW = l.rpf * MOD + 16, row = rowOf(seg);
    const bx = seg.id === 'home' ? seg.x + 170 : seg.x + R((seg.w - FW) / 2);
    return { FW, bx, doorX: bx + R(FW / 2), gy: row.gy, row, theme: THEMES[l.theme] || THEMES.home, rpf: l.rpf };
  }
  const segOfLot = id => segs.find(s => s.type === 'lot' && s.id === id);
  const bldOfLot = id => G.S.buildings.find(b => b.lot === id);

  /* =========================================================
     POLA (rumput, jalan, rel)
     ========================================================= */
  function makePatterns() {
    const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), rng(w * 31 + h)); return ctx.createPattern(c, 'repeat'); };
    pats = {
      grass: mk(96, 96, (g, r) => { rect(g, 0, 0, 96, 96, '#6cb240'); for (let i = 0; i < 380; i++) rect(g, r() * 96, r() * 96, 2, 1, r() < 0.5 ? '#5fa437' : '#7cc24e'); for (let i = 0; i < 30; i++) { const x = r() * 94, y = r() * 94; px(g, x, y, '#4f8f2e'); px(g, x + 1, y - 1, '#4f8f2e'); px(g, x + 2, y, '#4f8f2e'); } for (let i = 0; i < 3; i++) { const x = r() * 90 + 2, y = r() * 90 + 2, c = ['#e2504c', '#f6d04d', '#ffffff', '#f08fb5'][i % 4]; px(g, x, y - 1, c); px(g, x - 1, y, c); px(g, x + 1, y, c); px(g, x, y + 1, c); px(g, x, y, '#f7d34a'); } }),
      walk: mk(8, 12, g => { rect(g, 0, 0, 8, 12, '#c9bfae'); rect(g, 0, 0, 1, 12, '#ada291'); rect(g, 0, 6, 8, 1, '#b8ad9b'); rect(g, 0, 10, 8, 2, '#8e8577'); }),
      road: mk(80, roadH, (g, r) => { rect(g, 0, 0, 80, roadH, '#50545d'); for (let i = 0; i < 260; i++) px(g, r() * 80, r() * roadH, r() < 0.5 ? '#5b6069' : '#464a52'); rect(g, 0, 2, 80, 1, '#d9d2bf'); rect(g, 0, roadH - 3, 80, 1, '#d9d2bf'); for (let x = 0; x < 80; x += 20) rect(g, x, R(roadH / 2) - 1, 11, 2, '#efe7cf'); }),
      walk2: mk(8, 10, g => { rect(g, 0, 0, 8, 10, '#c9bfae'); rect(g, 4, 0, 1, 10, '#ada291'); rect(g, 0, 0, 8, 2, '#8e8577'); }),
      rail: mk(48, 30, (g, r) => { rect(g, 0, 0, 48, 30, '#8a7f73'); for (let i = 0; i < 160; i++) px(g, r() * 48, r() * 30, r() < 0.5 ? '#9d9284' : '#71685d'); for (let x = 0; x < 48; x += 6) { rect(g, x, 6, 4, 16, '#6b4a2f'); rect(g, x, 6, 4, 1, '#835c3b'); } rect(g, 0, 9, 48, 2, '#c9ccd1'); rect(g, 0, 11, 48, 1, '#7d8187'); rect(g, 0, 18, 48, 2, '#c9ccd1'); rect(g, 0, 20, 48, 1, '#7d8187'); rect(g, 0, 0, 48, 1, 'rgba(40,40,40,.5)'); }),
    };
  }
  function strip(pat, tileW, y, h) {
    const ox = ((cam.x % tileW) + tileW) % tileW;
    ctx.save(); ctx.translate(-ox, R(y - cam.y)); ctx.fillStyle = pat; ctx.fillRect(0, 0, vw + tileW, h); ctx.restore();
  }

  /* ---------- pohon & semak ---------- */
  const treeCache = {};
  function blob(g, cx, cy, r, base, dark, light, rnd) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      let c = base; if (x + y < -r * 0.55) c = light; else if (x + y > r * 0.5 || y > r * 0.6) c = dark;
      if (rnd() < 0.08) c = rnd() < 0.5 ? dark : light;
      px(g, cx + x, cy + y, c);
    }
  }
  function treeSprite(kind, s) {
    const key = kind + s.toFixed(1);
    if (treeCache[key]) return treeCache[key];
    const c = document.createElement('canvas'); c.width = 44; c.height = 52; const g = c.getContext('2d'); const rnd = rng(hashStr(key));
    const x = 22, y = 48;
    g.fillStyle = 'rgba(20,40,10,.22)'; g.beginPath(); g.ellipse(x + 3, y + 1, 12 * s, 3.5 * s, 0, 0, 7); g.fill();
    rect(g, x - 2, y - 10 * s, 4, 10 * s + 1, '#6e4426'); rect(g, x - 2, y - 10 * s, 1, 10 * s, '#8a5a34');
    if (kind === 'palm') {
      const cc = ['#3f8f3a', '#2f6e2f', '#5fb04a']; rect(g, x - 1, y - 26 * s, 3, 18 * s, '#8a6a44');
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; for (let t = 0; t < 11 * s; t++) px(g, x + Math.cos(a) * t, y - 26 * s + Math.sin(a) * t * 0.5 + t * t * 0.04, cc[t % 3]); }
    } else {
      const pal = kind === 'mango' ? ['#3d8a3a', '#2a6430', '#5aab4c'] : kind === 'flame' ? ['#d9542f', '#a63a22', '#f07a46'] : ['#4a9a3e', '#2f7032', '#69b850'];
      blob(g, x, y - 18 * s, 9 * s, pal[0], pal[1], pal[2], rnd); blob(g, x - 6 * s, y - 13 * s, 6 * s, pal[0], pal[1], pal[2], rnd); blob(g, x + 6 * s, y - 13 * s, 6 * s, pal[0], pal[1], pal[2], rnd);
      if (kind === 'belimbing') for (let i = 0; i < 7; i++) px(g, x - 8 + rnd() * 16, y - 24 + rnd() * 12, '#e8d24a');
    }
    treeCache[key] = c; return c;
  }
  function bush(g, x, y, rnd, flowers) { blob(g, x, y, 4, '#4f9d42', '#33733a', '#6bbb52', rnd); if (flowers) for (let i = 0; i < 4; i++) px(g, x - 3 + rnd() * 6, y - 3 + rnd() * 5, flowers); }
  function flower(g, x, y, c) { px(g, x, y - 1, c); px(g, x - 1, y, c); px(g, x + 1, y, c); px(g, x, y + 1, c); px(g, x, y, '#f7d34a'); px(g, x, y + 2, '#3f7f35'); }

  /* =========================================================
     ISI KAMAR (dollhouse)
     ========================================================= */
  const WALLS = ['#f3d9c4', '#d8e8cf', '#cfe0ee', '#efd2dc', '#e9e0bf', '#d9cfe9'];
  function drawRoom(g, x0, y0, r, tn, th, night) {
    const ups = r.ups, nUps = Object.keys(ups).length;
    const wallH = 27, fy = y0 + wallH;
    // dinding belakang
    let wall = r.status === 'gudang' ? '#a89478' : ups.dekor ? WALLS[hashStr(r.id) % WALLS.length] : th.wall;
    rect(g, x0, y0, MOD, wallH, wall);
    rect(g, x0, y0, MOD, 2, shade(wall, 0.82));
    rect(g, x0, fy - 2, MOD, 2, shade(wall, 0.85));
    if (r.status === 'gudang') for (let i = 0; i < 14; i++) px(g, x0 + (i * 7 % MOD), y0 + 3 + (i * 5 % 20), shade(wall, 0.8));
    // lantai
    const wood = nUps >= 3 && r.status !== 'gudang';
    rect(g, x0, fy, MOD, 12, wood ? '#b98250' : r.status === 'gudang' ? '#8c7c66' : '#c9bfae');
    if (wood) { for (let i = 0; i < MOD; i += 7) rect(g, x0 + i, fy, 1, 12, '#9a6a3e'); rect(g, x0, fy + 6, MOD, 1, '#a87444'); }
    else { for (let i = 0; i < MOD; i += 8) rect(g, x0 + i, fy, 1, 12, shade('#c9bfae', 0.85)); rect(g, x0, fy + 6, MOD, 1, shade('#c9bfae', 0.88)); }
    // jendela belakang
    const wx = x0 + 14, wy = y0 + 4;
    rect(g, wx - 1, wy - 1, 12, 10, th.trim);
    rect(g, wx, wy, 10, 8, night ? '#28304e' : G.isRain() ? '#9fb3c4' : '#86c8ee');
    if (!night) { px(g, wx + 1, wy + 1, '#d6f1ff'); px(g, wx + 2, wy + 1, '#d6f1ff'); }
    rect(g, wx + 5, wy, 1, 8, th.trim);
    const curtain = tn ? shade(tn.look.shirt, 0.95) : '#e9d7b8';
    rect(g, wx - 2, wy - 1, 3, 10, curtain); rect(g, wx + 9, wy - 1, 3, 10, curtain);

    if (r.status === 'gudang') {
      [[3, 18, 9, 9, '#9a7a52'], [6, 12, 7, 6, '#b08a5a'], [24, 20, 10, 7, '#8a6a44'], [28, 14, 6, 6, '#a07850']].forEach(([a, b2, w, h, c]) => { rect(g, x0 + a, y0 + b2 + 9, w, h, c); rect(g, x0 + a, y0 + b2 + 9, w, 1, shade(c, 1.2)); rect(g, x0 + a + R(w / 2), y0 + b2 + 9, 1, h, shade(c, 0.75)); });
      // sepeda tua
      g.strokeStyle = '#5d636b'; g.lineWidth = 1; g.beginPath(); g.arc(x0 + 16, y0 + 35, 3, 0, 7); g.stroke(); g.beginPath(); g.arc(x0 + 24, y0 + 35, 3, 0, 7); g.stroke(); rect(g, x0 + 16, y0 + 31, 8, 1, '#a83a3a');
      // sarang laba-laba
      for (let i = 0; i < 6; i++) { px(g, x0 + 1 + i, y0 + 2 + i, '#e8e8e8'); px(g, x0 + 1, y0 + 2 + i, '#d8d8d8'); px(g, x0 + 1 + i, y0 + 2, '#d8d8d8'); }
      g.fillStyle = 'rgba(40,25,10,.25)'; g.fillRect(x0, y0, MOD, FH - 4);
      return;
    }
    if (r.status === 'renov') {
      rect(g, x0 + 3, y0 + 8, 1, 30, '#b07a45'); rect(g, x0 + 36, y0 + 8, 1, 30, '#b07a45'); rect(g, x0 + 3, y0 + 18, 34, 1, '#b07a45');
      rect(g, x0 + 26, fy + 4, 6, 6, '#d5d9de'); rect(g, x0 + 26, fy + 4, 6, 2, '#5aa83a');
      for (let i = 0; i < 10; i++) px(g, x0 + 8 + i * 2, fy + 8 + (i % 2), '#e8e0cf');
      return;
    }
    // ---- perabot ---- (level perabot kelihatan: karpet, lampu dinding, bingkai emas)
    const lvSum = Object.keys(ups).reduce((a, k) => a + ((r.lv && r.lv[k]) || 1) - 1, 0);
    if (lvSum >= 3) { rect(g, x0 + 6, fy + 5, 22, 5, '#b8475a'); rect(g, x0 + 7, fy + 6, 20, 3, '#d8687a'); for (let i = 0; i < 20; i += 4) px(g, x0 + 8 + i, fy + 7, '#f2c230'); }
    if (lvSum >= 8) { rect(g, x0 + 11, y0 + 5, 2, 4, '#c98a1b'); rect(g, x0 + 10, y0 + 4, 4, 2, '#ffe28a'); rect(g, x0 + 26, y0 + 5, 2, 4, '#c98a1b'); rect(g, x0 + 25, y0 + 4, 4, 2, '#ffe28a'); }
    if (lvSum >= 14) { rect(g, wx - 2, wy - 2, 14, 1, '#f2c230'); rect(g, wx - 2, wy + 9, 14, 1, '#f2c230'); }
    // poster / dekor
    if (ups.dekor) {
      rect(g, x0 + 3, y0 + 7, 7, 9, '#3b2316'); rect(g, x0 + 4, y0 + 8, 5, 7, ['#e05a4f', '#4f8fd9', '#f2c230', '#8a64c9'][hashStr(r.id) % 4]); px(g, x0 + 6, y0 + 10, '#ffffff');
      for (let i = 0; i < MOD; i += 3) px(g, x0 + i, y0 + 3 + (i % 2), ['#ffd36e', '#ff9aa8', '#9fe3ff', '#b8f28a'][(i / 3) % 4 | 0]);
    }
    // AC
    if (ups.ac) { rect(g, x0 + 27, y0 + 4, 11, 5, '#eef0f2'); rect(g, x0 + 27, y0 + 8, 11, 1, '#b8bec6'); px(g, x0 + 36, y0 + 5, '#62b34a'); }
    // TV
    if (ups.tv) { rect(g, x0 + 13, y0 + 14, 12, 8, '#1d1d22'); rect(g, x0 + 14, y0 + 15, 10, 6, night && tn ? '#7fb0ff' : '#2b3550'); rect(g, x0 + 18, y0 + 22, 2, 2, '#1d1d22'); }
    // kamar mandi dalam / lemari di kanan
    if (ups.kmdalam) {
      rect(g, x0 + 30, y0 + 10, 9, 27, '#9fd0e0'); rect(g, x0 + 30, y0 + 10, 9, 1, '#6aa6ba'); rect(g, x0 + 30, y0 + 10, 1, 27, '#6aa6ba');
      px(g, x0 + 32, y0 + 24, '#f7c948'); rect(g, x0 + 33, y0 + 13, 4, 3, '#e8f6fa');
      if (ups.heater) { rect(g, x0 + 32, y0 + 5, 5, 4, '#f4f4f4'); px(g, x0 + 33, y0 + 6, '#dd4b42'); }
    } else if (ups.lemari) {
      rect(g, x0 + 30, y0 + 9, 9, 28, '#8a5530'); rect(g, x0 + 30, y0 + 9, 9, 1, '#a8703c'); rect(g, x0 + 34, y0 + 10, 1, 27, '#5c3317'); px(g, x0 + 33, y0 + 22, '#f7c948'); px(g, x0 + 36, y0 + 22, '#f7c948');
    }
    // kulkas
    if (ups.kulkas) { const kx = ups.kmdalam ? x0 + 25 : x0 + 24; rect(g, kx, fy - 3, 5, 12, '#e8ecef'); rect(g, kx, fy + 2, 5, 1, '#a3a9b0'); px(g, kx + 4, fy, '#a3a9b0'); }
    // meja belajar + rak
    if (ups.lemari) {
      rect(g, x0 + 16, fy - 1, 10, 2, '#a8703c'); rect(g, x0 + 17, fy + 1, 1, 8, '#7a4a28'); rect(g, x0 + 24, fy + 1, 1, 8, '#7a4a28');
      rect(g, x0 + 18, fy - 4, 5, 3, '#2b2b33'); px(g, x0 + 19, fy - 3, '#9fdcf5');
      if (!ups.tv) { rect(g, x0 + 14, y0 + 16, 12, 1, '#7a4a28'); [['#d23b3b', 15], ['#4f8fd9', 17], ['#f2c230', 19], ['#4fae6a', 21]].forEach(([c, bx]) => rect(g, x0 + bx, y0 + 12, 2, 4, c)); }
    }
    // kasur
    if (ups.kasur) {
      rect(g, x0 + 2, fy - 6, 2, 12, '#7a4a28'); rect(g, x0 + 2, fy + 2, 15, 4, '#8a5530');
      rect(g, x0 + 4, fy - 1, 13, 4, '#f4f2ec'); rect(g, x0 + 4, fy - 2, 4, 2, '#ffffff');
      const bl = tn ? tn.look.shirt : '#c0d8e8'; rect(g, x0 + 9, fy - 1, 8, 4, bl); rect(g, x0 + 9, fy - 1, 8, 1, shade(bl, 1.15));
    } else {
      rect(g, x0 + 2, fy + 2, 14, 4, '#9aa8b8'); rect(g, x0 + 2, fy + 2, 14, 1, '#b8c4d0'); rect(g, x0 + 2, fy + 1, 3, 2, '#e8e8e8');
    }
    // tanaman
    if (ups.dekor) { const tx = ups.kmdalam || ups.lemari ? x0 + 26 : x0 + 33; rect(g, tx, fy + 3, 4, 4, '#b8562a'); bush(g, tx + 2, fy, rng(hashStr(r.id)), null); }
    // kipas angin kalau belum AC
    if (!ups.ac) { rect(g, x0 + 34, fy - 4, 1, 8, '#5d636b'); g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(x0 + 34.5, fy - 6, 3, 0, 7); g.fill(); px(g, x0 + 34, fy - 6, '#3b3f45'); }
    // kotor
    if (r.clean < 35) { [[5, 9], [20, 6], [12, 10], [28, 8]].forEach(([a, b2]) => { rect(g, x0 + a, fy + b2, 3, 2, '#8a7a5a'); px(g, x0 + a + 1, fy + b2 - 1, '#e8e8e8'); }); }
    if (r.broken) { for (let i = 0; i < 6; i++) px(g, wx + 2 + i, wy + 1 + (i % 3), '#ffffff'); }
    // papan "DISEWAKAN"
    if (!tn) { rect(g, x0 + 4, y0 + 10, 9, 6, '#fbf6e9'); rect(g, x0 + 5, y0 + 11, 7, 1, '#d23b3b'); rect(g, x0 + 5, y0 + 13, 5, 1, '#7a6a5a'); }
  }

  /* =========================================================
     FASILITAS (sekitar kos utama)
     ========================================================= */
  function motorSprite(g, x, y, c) { rect(g, x + 1, y + 4, 3, 3, '#2a2a30'); rect(g, x + 8, y + 4, 3, 3, '#2a2a30'); rect(g, x + 2, y + 2, 8, 2, c); rect(g, x + 7, y + 1, 3, 2, c); rect(g, x + 3, y + 1, 4, 1, '#2a2a30'); px(g, x + 10, y, '#9aa0a6'); }
  function drawFacilities(g, Q, rnd, hits) {
    const f = G.S.facilities, gy = Q.gy;
    const add = (x, y, w, h, key) => hits.push({ x, y, w, h, type: 'facility', id: key });
    { // jemuran
      const x = Q.bx - 80, y = gy + 12;
      rect(g, x, y, 2, 20, '#7a7f87'); rect(g, x + 46, y, 2, 20, '#7a7f87');
      for (let i = 0; i < 46; i++) px(g, x + 1 + i, y + 2 + Math.sin(i / 46 * Math.PI) * 2, '#e8e8e8');
      if (!G.isRain()) { const cols = ['#e05a4f', '#4f8fd9', '#f2c230', '#f2f2ea', '#4fae6a', '#e77fa8']; for (let i = 0; i < 6; i++) { const cx = x + 4 + i * 7, cy = y + 3 + R(Math.sin((i * 7 + 4) / 46 * Math.PI) * 2), c = cols[i]; rect(g, cx, cy, 5, i % 2 ? 7 : 5, c); rect(g, cx, cy, 5, 1, shade(c, 0.8)); } }
    }
    if (f.parkir) {
      const x = Q.bx - 100, y = gy - 46, w = 84;
      rect(g, x + 2, y + 10, 2, 34, '#7a7f87'); rect(g, x + w - 4, y + 10, 2, 34, '#7a7f87');
      for (let i = 0; i < 11; i++) rect(g, x, y + i, w, 1, i % 3 === 0 ? '#3d8a5a' : '#4fa36c');
      const n = Math.min(5, Math.max(1, G.tenantCount()));
      for (let i = 0; i < n; i++) motorSprite(g, x + 6 + i * 15, y + 32, ['#d23b3b', '#2f5fae', '#2b2b33', '#e8e8e8', '#e8a33c'][i]);
      add(x, y, w, 46, 'parkir');
    }
    if (f.garasi) { const x = Q.bx - 98, y = gy - 108, w = 64, h = 52; rect(g, x, y + 12, w, h - 12, '#d8d4cc'); rect(g, x - 3, y, w + 6, 13, '#5d636b'); for (let yy = y + 18; yy < y + h; yy += 3) rect(g, x + 6, yy, w - 12, 2, '#a3a9b0'); add(x, y, w, h, 'garasi'); }
    if (f.laundry) {
      const x = Q.bx - 160, y = gy - 46, w = 50, h = 44;
      rect(g, x, y + 10, w, h - 10, '#e9f2f7'); rect(g, x - 2, y + 3, w + 4, 9, '#4b8fd8'); text(g, 'LAUNDRY', x + w / 2, y + 4, 7, '#ffffff', 'center');
      rect(g, x + 5, y + 18, 18, 16, '#86c8ee'); g.fillStyle = '#d5d9de'; g.beginPath(); g.arc(x + 14, y + 26, 5, 0, 7); g.fill(); px(g, x + 14, y + 26, '#4b8fd8');
      rect(g, x + 29, y + 18, 13, 26, '#7a4a28'); add(x, y, w, h, 'laundry');
    }
    if (f.gym) { const x = Q.bx - 162, y = gy - 106, w = 52, h = 48; rect(g, x, y + 10, w, h - 10, '#b8bec6'); rect(g, x - 2, y + 3, w + 4, 9, '#3b3f4a'); text(g, 'GYM', x + w / 2, y + 4, 7, '#f2c230', 'center'); rect(g, x + 8, y + 18, 36, 12, '#86c8ee'); rect(g, x + 14, y + 23, 24, 2, '#3b3f4a'); add(x, y, w, h, 'gym'); }
    // WARUNG MILIK PEMAIN — sprite beda total tiap tier
    const wt = G.S.warung ? G.S.warung.tier : 0;
    {
      const x = Q.bx + Q.FW + 16, wcol = (sx, sy, sw, sh, c) => rect(g, sx, sy, sw, sh, c);
      if (wt === 0) {
        wcol(x + 4, gy - 30, 60, 30, '#b8865a'); for (let i = 0; i < 4; i++) rect(g, x + 6 + i * 16, gy - 32, 2, 6, '#8a5a2e');
        rect(g, x + 22, gy - 52, 3, 24, '#7a4a28'); rect(g, x + 8, gy - 60, 32, 12, '#c48a52'); text(g, 'LAHAN WARUNG', x + 24, gy - 58, 5, '#3b2316', 'center');
        hits.push({ x, y: gy - 62, w: 70, h: 62, type: 'warung' });
      } else if (wt === 1) { // kelontong kayu
        const y = gy - 48, w = 64;
        wcol(x + 2, y + 12, w - 4, 36, '#c9a06a'); for (let yy = y + 14; yy < gy; yy += 5) rect(g, x + 2, yy, w - 4, 1, '#a8804e');
        for (let i = 0; i < w; i += 6) rect(g, x + i, y + 6, 6, 8, (i / 6) % 2 ? '#f4f0e6' : '#2f6fb5');
        rect(g, x + 8, y, w - 16, 7, '#7a4a28'); text(g, 'WARUNG', x + w / 2, y, 6, '#fff3d6', 'center');
        rect(g, x + 4, y + 28, w - 8, 6, '#a8673a'); for (let i = 0; i < 7; i++) rect(g, x + 6 + i * 8, y + 15, 3, 6, ['#e05a4f', '#f7c948', '#4fae6a', '#4f8fd9'][i % 4]);
        [x + 6, x + 14].forEach(sx => { rect(g, sx, gy - 10, 7, 10, '#9fd5f2'); rect(g, sx + 2, gy - 12, 3, 2, '#2f6fb5'); });
        hits.push({ x, y, w, h: 48, type: 'warung' });
      } else if (wt === 2) { // koperasi
        const y = gy - 54, w = 70;
        wcol(x, y + 10, w, 44, '#e8e4d6'); rect(g, x - 3, y, w + 6, 12, '#2f7a46'); text(g, 'KOPERASI KOS', x + w / 2, y + 2, 6, '#ffffff', 'center');
        rect(g, x + 6, y + 18, 34, 18, '#86c8ee'); for (let i = 0; i < 4; i++) rect(g, x + 8 + i * 8, y + 28, 5, 6, ['#e05a4f', '#f7c948', '#4fae6a', '#e8772e'][i]);
        rect(g, x + 46, y + 18, 18, 36, '#5a4636'); rect(g, x + 48, y + 20, 14, 14, '#9fd5f2');
        hits.push({ x, y, w, h: 54, type: 'warung' });
      } else if (wt === 3) { // minimarket
        const y = gy - 62, w = 74;
        wcol(x, y + 12, w, 50, '#f4f4f4'); rect(g, x - 3, y, w + 6, 6, '#d33b3b'); rect(g, x - 3, y + 6, w + 6, 4, '#f2c230'); rect(g, x - 3, y + 10, w + 6, 4, '#2f5fae');
        text(g, 'KOSMART', x + w / 2, y + 16, 7, '#d33b3b', 'center');
        rect(g, x + 4, y + 28, w - 8, 26, '#9fd5f2'); for (let i = 0; i < 6; i++) rect(g, x + 8 + i * 10, y + 40, 6, 12, ['#e05a4f', '#f7c948', '#4fae6a', '#4f8fd9', '#e77fa8', '#e8772e'][i]);
        rect(g, x + w / 2 - 8, y + 34, 16, 28, '#bfe3f5'); rect(g, x + w / 2, y + 34, 1, 28, '#7a8fa0');
        hits.push({ x, y, w, h: 62, type: 'warung' });
      } else { // supermarket
        const y = gy - 76, w = 76;
        wcol(x - 6, y + 12, w + 12, 64, '#e9eef0'); rect(g, x - 9, y, w + 18, 14, '#2f8a3a'); rect(g, x - 9, y + 14, w + 18, 3, '#d33b3b');
        text(g, 'SUPER KOSMART', x + w / 2, y + 3, 7, '#ffffff', 'center');
        rect(g, x - 2, y + 24, w + 4, 30, '#9fd5f2'); for (let i = 0; i < 8; i++) rect(g, x + i * 10, y + 40, 6, 12, ['#4fae6a', '#e05a4f', '#f7c948', '#e8772e'][i % 4]);
        rect(g, x + w / 2 - 12, y + 54, 24, 22, '#bfe3f5'); rect(g, x - 4, gy - 4, 14, 4, '#9aa0a6'); rect(g, x + w - 8, gy - 4, 14, 4, '#9aa0a6');
        hits.push({ x: x - 6, y, w: w + 12, h: 76, type: 'warung' });
      }
    }
    if (f.belajar) { const x = Q.bx - 160, y = gy - 160, w = 54, h = 44; rect(g, x, y + 10, w, h - 10, '#efe6d2'); rect(g, x - 2, y + 2, w + 4, 10, '#6c4b8c'); text(g, 'BELAJAR', x + w / 2, y + 3, 6, '#ffffff', 'center'); rect(g, x + 6, y + 18, w - 12, 12, '#ffe9a8'); add(x, y, w, h, 'belajar'); }
    if (f.nongkrong) { const x = Q.bx - 96, y = gy - 160, w = 60, h = 44; rect(g, x, y + 10, w, h - 10, '#f2dcc0'); rect(g, x - 2, y + 2, w + 4, 10, '#c7793a'); text(g, 'NONGKRONG', x + w / 2, y + 3, 6, '#ffffff', 'center'); rect(g, x + 8, y + 26, 30, 8, '#8a4a6a'); rect(g, x + 42, y + 18, 12, 8, '#1d1d22'); add(x, y, w, h, 'nongkrong'); }
    // label RUSAK untuk fasilitas yang rusak
    hits.filter(h0 => h0.type === 'facility' && G.facBroken && G.facBroken(h0.id)).forEach(h0 => label(g, 'RUSAK', h0.x + h0.w / 2, h0.y + h0.h / 2, 'rgba(180,40,30,.92)', '#ffffff', 7));
    if (f.mushola) {
      const x = Q.bx + Q.FW + 92, y = gy - 60, w = 44, h = 58;
      rect(g, x, y + 22, w, h - 22, '#f4f2ec'); g.fillStyle = '#3d9a5a'; g.beginPath(); g.arc(x + w / 2, y + 22, 14, Math.PI, 0); g.fill();
      rect(g, x + w / 2, y + 2, 1, 6, '#c98a1b'); rect(g, x + w / 2 - 6, y + 38, 12, 20, '#7a4a28');
      rect(g, x + 4, y + 30, 8, 10, '#86c8ee'); rect(g, x + w - 12, y + 30, 8, 10, '#86c8ee'); add(x, y, w, h, 'mushola');
    }
    if (f.taman) {
      const x = Q.bx + Q.FW + 30, y = gy + 4, w = 50, h = 40;
      rect(g, x + 4, y + 24, w - 8, 6, '#b07a45'); rect(g, x + 6, y + 14, 2, 12, '#7a4a28'); rect(g, x + w - 8, y + 14, 2, 12, '#7a4a28');
      for (let i = 0; i < 14; i++) rect(g, x + 14 - i, y + i, w - 28 + i * 2, 1, i % 2 ? '#c9a24a' : '#b38a34');
      bush(g, x - 2, y + 30, rnd, '#e2504c'); bush(g, x + w + 2, y + 30, rnd, '#f6d04d'); add(x, y, w, h, 'taman');
    }
    if (G.S.staff.satpam) { const x = Q.doorX + 40, y = gy + 20; rect(g, x, y, 18, 16, '#d5d9de'); rect(g, x - 2, y - 4, 22, 5, '#2f6b33'); rect(g, x + 3, y + 4, 8, 6, '#86c8ee'); text(g, 'POS', x + 9, y + 11, 5, '#3b2316', 'center'); }
  }

  /* =========================================================
     KAVLING: kos / tanah dijual / lokasi pembangunan
     ========================================================= */
  function lotSig(seg) {
    const S = G.S, b = bldOfLot(seg.id), ls = G.lotState(seg.id), job = S.jobs.find(j => j.type === 'build' && j.lot === seg.id);
    const parts = [seg.id, ls.owned ? 1 : 0, S.level >= G.lotDef(seg.id).level ? 1 : 0, job ? Math.floor(G.jobProgress(job) * 20) : -1, G.isNight() ? 1 : 0, G.isRain() ? 1 : 0, document.fonts ? document.fonts.status : ''];
    if (seg.id === 'home') parts.push(Object.keys(S.facilities).join(), Math.min(5, G.tenantCount()), S.staff.satpam, S.warung ? S.warung.tier : 0, Object.keys(S.facilities).filter(k => G.facBroken && G.facBroken(k)).join());
    if (b) {
      const fi = G.floorInfo(b);
      parts.push(b.floors, b.name, fi ? (fi.busy ? Math.floor(G.jobProgress(fi.busy) * 20) : (S.level >= fi.level ? 'ok' : 'lk')) : 'max');
      b.rooms.forEach(row => row.forEach(id => { const r = S.rooms[id], j = G.jobFor(id); parts.push(r.status, r.tenant || '-', r.broken ? 1 : 0, r.clean < 35 ? 1 : 0, Object.keys(r.ups).join(''), JSON.stringify(r.lv || {}), j ? Math.floor(G.jobProgress(j) * 10) : -1, r.rent); }));
    }
    return parts.join('|');
  }

  function drawLot(seg) {
    const S = G.S, l = G.lotDef(seg.id), ls = G.lotState(seg.id), b = bldOfLot(seg.id), Q = geo(seg);
    const row = rowOf(seg), GY = row.gy, walkY = row.walkY;
    const c = (lotCache[seg.id] && lotCache[seg.id].c) || document.createElement('canvas');
    c.width = seg.w; c.height = walkY - row.top + 2;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.save(); g.translate(-seg.x, -row.top);   // gambar pakai koordinat dunia
    const hits = [], rooms = [], rnd = rng(hashStr(seg.id) + 7);
    const night = G.isNight();
    const prevTL = TL; TL = lotTexts[seg.id] = [];
    const fenceY = walkY - 7;
    let gap = null;

    if (l.theme === 'situ') { // danau di belakang
      const ly = row.top + 150;
      rect(g, seg.x, ly, seg.w, 110, '#4a9fd0'); for (let i = 0; i < 60; i++) rect(g, seg.x + rnd() * seg.w, ly + 2 + rnd() * 104, 4 + rnd() * 6, 1, '#8fd0f2');
      rect(g, seg.x, ly + 110, seg.w, 3, '#d9c08a');
    }

    if (b) {
      gap = Q.doorX;
      // jalan setapak
      const pw = 22, pxl = Q.doorX - pw / 2;
      rect(g, pxl - 1, GY, pw + 2, walkY - GY, '#8c8072');
      for (let y = GY; y < walkY; y += 5) for (let x = pxl + ((y / 5) % 2 ? 0 : 3); x < pxl + pw - 2; x += 6) { rect(g, x, y + 1, 5, 4, rnd() < 0.5 ? '#c2b6a4' : '#b3a794'); px(g, x, y + 1, '#d4c9b8'); }
      [[Q.bx + 2, pxl - 6], [pxl + pw + 4, Q.bx + Q.FW - 2]].forEach(([x0, x1]) => {
        rect(g, x0, GY + 2, x1 - x0, 7, '#7a4f2e'); rect(g, x0, GY + 2, x1 - x0, 1, '#9a6a40');
        for (let x = x0 + 2; x < x1 - 2; x += 4) flower(g, x, GY + 4 + (x % 3), ['#e2504c', '#f6d04d', '#f08fb5', '#ffffff'][(x / 4 | 0) % 4]);
      });
      if (seg.id === 'home') drawFacilities(g, Q, rnd, hits);
      drawBuilding(g, b, Q, night, hits, rooms);
    } else {
      const job = S.jobs.find(j => j.type === 'build' && j.lot === seg.id);
      const px0 = seg.x + 26, pw = seg.w - 52, py0 = GY - 64, ph = 96;
      // pohon di belakang kavling
      [[seg.x + 30, GY - 70], [seg.x + seg.w - 40, GY - 76]].forEach(([tx, ty]) => g.drawImage(treeSprite(pickSeeded(rnd, ['round', 'mango', 'belimbing']), 1.2), tx - 22, ty - 48));
      rect(g, px0, py0, pw, ph, '#b8865a');
      for (let i = 0; i < pw * ph / 26; i++) px(g, px0 + rnd() * pw, py0 + rnd() * ph, rnd() < 0.5 ? '#a8784e' : '#c99a6c');
      // rumput liar
      for (let i = 0; i < pw / 5; i++) { const wx = px0 + 3 + rnd() * (pw - 6), wy = py0 + 4 + rnd() * (ph - 8); px(g, wx, wy, '#5fa437'); px(g, wx - 1, wy - 1, '#4f8f2e'); px(g, wx + 1, wy - 2, '#6cb240'); px(g, wx, wy - 2, '#4f8f2e'); }
      for (let i = 0; i < 3; i++) bush(g, px0 + 8 + rnd() * (pw - 16), py0 + 10 + rnd() * (ph - 20), rnd, rnd() < 0.5 ? '#f6d04d' : null);
      // tumpukan bata & batu
      const bkx = px0 + 10 + rnd() * 30, bky = py0 + ph - 26;
      for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 4 - r2; c2++) { rect(g, bkx + c2 * 6 + r2 * 3, bky - r2 * 3, 5, 3, '#b8562a'); px(g, bkx + c2 * 6 + r2 * 3, bky - r2 * 3, '#d07040'); }
      for (let i = 0; i < 4; i++) rect(g, px0 + pw - 30 + rnd() * 20, py0 + ph - 18 + rnd() * 10, 3, 2, '#9aa0a6');
      // patok & tali
      for (let x = px0; x <= px0 + pw; x += 24) { rect(g, x, py0 - 4, 2, 6, '#8a5a2e'); rect(g, x, py0 + ph - 4, 2, 6, '#8a5a2e'); }
      rect(g, px0, py0 - 2, pw, 1, '#e8e0cf'); rect(g, px0, py0 + ph - 2, pw, 1, '#e8e0cf');
      const sx = seg.x + seg.w / 2, sy = GY - 8;
      if (job) {
        const p = G.jobProgress(job), FW = Q.FW, bh = R((ROOF + FH + LOBBY) * p);
        rect(g, Q.bx, GY - 8, FW, 8, '#9a9a9a');
        rect(g, Q.bx + 4, GY - 8 - bh, FW - 8, bh, '#d8cbb0');
        for (let xx = Q.bx; xx <= Q.bx + FW; xx += 20) rect(g, xx, GY - 8 - bh - 10, 2, bh + 10, '#b07a45');
        for (let yy = GY - 8; yy > GY - 8 - bh - 10; yy -= 12) rect(g, Q.bx, yy, FW + 2, 2, '#b07a45');
        // derek
        rect(g, Q.bx + FW - 10, GY - 190, 4, 182, '#f2c230'); rect(g, Q.bx + 10, GY - 192, FW - 14, 4, '#f2c230'); rect(g, Q.bx + 30, GY - 188, 1, 40 + (1 - p) * 60, '#3b3f45');
        signBoard(g, sx, sy, ['DIBANGUN', `${R(p * 100)}%`], '#f2c230', '#3b2316');
      } else if (ls.owned) {
        signBoard(g, sx, sy, ['TANAH MILIKMU', 'Bangun kos ' + D.rp(G.buildCost(seg.id))], '#5aa83a', '#ffffff');
      } else if (l.level > S.level) {
        signBoard(g, sx, sy, ['DIJUAL', `${l.name}`, `Terkunci Lv ${l.level}`], '#9aa0a6', '#2b2b33');
      } else {
        signBoard(g, sx, sy, ['DIJUAL', `${l.name}`, D.rp(l.price)], '#f2c230', '#3b2316');
      }
      hits.push({ x: px0, y: py0, w: pw, h: walkY - py0, type: 'lot', id: seg.id });
    }
    // pagar kayu
    for (let x = seg.x; x < seg.x + seg.w; x += 6) {
      if (gap != null && x > gap - 16 && x < gap + 12) continue;
      rect(g, x, fenceY - 6, 4, 9, '#d3955a'); rect(g, x, fenceY - 6, 4, 1, '#e8b47a'); rect(g, x + 3, fenceY - 6, 1, 9, '#9a6234');
    }
    for (let x = seg.x; x < seg.x + seg.w; x++) { if (gap != null && x > gap - 16 && x < gap + 14) continue; px(g, x, fenceY - 4, '#8a5a2e'); px(g, x, fenceY, '#8a5a2e'); }
    g.restore();
    TL = prevTL;
    lotHits[seg.id] = hits; lotRooms[seg.id] = rooms;
    return c;
  }
  function signBoard(g, x, y, lines, bg, fg) {
    g.font = '8px "Pixelify Sans", monospace';
    const w = Math.max(86, ...lines.map(s => Math.ceil(g.measureText(s).width) + 12)), h = 6 + lines.length * 10;
    rect(g, x - 10, y, 3, 30, '#7a4a28'); rect(g, x + 8, y, 3, 30, '#7a4a28');
    rect(g, x - w / 2 - 2, y - h - 2, w + 4, h + 4, '#3b2316'); rect(g, x - w / 2, y - h, w, h, bg); rect(g, x - w / 2, y - h, w, 2, shade(bg, 1.2)); rect(g, x - w / 2, y - 2, w, 2, shade(bg, 0.8));
    lines.forEach((s, i) => text(g, s, x, y - h + 3 + i * 10, i === 0 ? 9 : 8, fg, 'center'));
  }

  function drawBuilding(g, b, Q, night, hits, rooms) {
    const S = G.S, th = Q.theme, { bx, FW } = Q, GY = Q.gy;
    const top = GY - LOBBY - b.floors * FH, by = top - ROOF;
    // bayangan
    g.fillStyle = 'rgba(25,45,15,.25)'; g.fillRect(bx + 6, top + 4, FW + 4, GY - top);
    // dinding samping (bata)
    const side = (x) => { rect(g, x, top, 8, GY - top, th.wall2); for (let yy = top; yy < GY; yy += 4) for (let xx = x + ((yy / 4) % 2 ? 0 : 2); xx < x + 8; xx += 4) px(g, xx, yy, shade(th.wall2, 0.85)); rect(g, x, top, 8, 1, shade(th.wall2, 1.1)); };
    side(bx); side(bx + FW - 8);
    rect(g, bx + 7, top, 1, GY - top, shade(th.trim, 0.8)); rect(g, bx + FW - 8, top, 1, GY - top, shade(th.trim, 0.8));
    for (let f = 0; f < b.floors; f++) {
      const fy = GY - LOBBY - (f + 1) * FH;
      b.rooms[f].forEach((id, i) => {
        const r = S.rooms[id], tn = G.tenantOf(r);
        const x0 = bx + 8 + i * MOD;
        drawRoom(g, x0, fy, r, tn, th, night);
        if (i > 0) { rect(g, x0 - 1, fy, 2, FH - 4, th.trim); }
        // label nama
        // label muat di lebar kamar: nomor tanpa awalan gedung + nama depan maks 6 huruf
        const no = r.num.replace(/^[A-Z]-/, '');
        const nm = tn ? `${no} ${tn.name.split(' ')[0].slice(0, 6)}` : r.status === 'renov' ? `${no} renov` : no;
        label(g, nm, x0 + MOD / 2, fy + FH - 11, tn ? 'rgba(30,18,8,.86)' : 'rgba(90,60,30,.75)', '#fff3d6', 6);
        hits.push({ x: x0, y: fy, w: MOD, h: FH, type: 'room', id });
        rooms.push({ id, x0, y0: fy, f, i });
      });
      // pelat lantai
      rect(g, bx + 8, fy + FH - 4, FW - 16, 4, th.trim); rect(g, bx + 8, fy + FH - 4, FW - 16, 1, shade(th.trim, 1.35));
      if (f > 0) { /* tangga di ujung kiri tiap lantai — sederhana */ }
    }
    // lobi
    const ly = GY - LOBBY;
    rect(g, bx + 8, ly, FW - 16, LOBBY, th.wall); for (let yy = ly + 5; yy < GY; yy += 6) rect(g, bx + 8, yy, FW - 16, 1, th.wall2);
    rect(g, bx, GY - 6, FW, 6, th.base); rect(g, bx, GY - 6, FW, 1, shade(th.base, 1.15));
    const dx = Q.doorX - 9, dy = ly + 14;
    rect(g, dx - 2, dy - 2, 22, GY - dy + 2, th.trim);
    rect(g, dx, dy, 8, GY - dy - 2, '#8a5530'); rect(g, dx + 10, dy, 8, GY - dy - 2, '#8a5530');
    rect(g, dx + 1, dy + 2, 6, 6, night ? '#ffd36e' : '#9fd5f2'); rect(g, dx + 11, dy + 2, 6, 6, night ? '#ffd36e' : '#9fd5f2');
    rect(g, dx - 4, GY, 26, 2, '#a39a8e'); rect(g, dx - 2, GY + 2, 22, 2, '#8c8376');
    rect(g, dx - 6, dy + 2, 3, 4, '#3b2316'); rect(g, dx - 6, dy + 3, 3, 2, night ? '#ffe28a' : '#e8d9a0');
    rect(g, dx + 21, dy + 2, 3, 4, '#3b2316'); rect(g, dx + 21, dy + 3, 3, 2, night ? '#ffe28a' : '#e8d9a0');
    // rak sepatu
    rect(g, dx + 26, GY - 9, 12, 6, '#7a4a28'); [['#4f8fd9', 27], ['#e05a4f', 31], ['#2b2b33', 35]].forEach(([c, sx]) => { px(g, dx + sx - 1, GY - 8, c); px(g, dx + sx, GY - 8, c); });
    // tangga kiri lobi
    for (let i = 0; i < 6; i++) rect(g, bx + 12 + i * 3, GY - 8 - i * 4, 8, 2, shade(th.trim, 1.2));
    // pot
    rect(g, bx + FW - 18, GY - 10, 6, 5, '#b8562a'); bush(g, bx + FW - 15, GY - 13, rng(hashStr(b.id)), null);
    // papan nama
    const nw = Math.min(FW - 30, 110), nx = Q.doorX - nw / 2, ny = ly + 2;
    rect(g, nx, ny, nw, 10, '#5c3317'); rect(g, nx + 1, ny + 1, nw - 2, 8, '#c48a52'); rect(g, nx + 1, ny + 1, nw - 2, 1, '#e0aa70');
    text(g, b.name.toUpperCase().slice(0, 20), Q.doorX, ny + 1, 7, '#3b2316', 'center');
    hits.push({ x: dx - 2, y: dy - 2, w: 22, h: GY - dy + 2, type: 'door', id: b.id });

    // atap
    const ov = 8;
    for (let yy = 0; yy < ROOF; yy++) {
      const t = yy / ROOF, x0 = bx - ov + (1 - t) * 10, x1 = bx + FW + ov - (1 - t) * 10;
      const row = Math.floor(yy / 4), base = row % 2 ? th.roof : th.roof2;
      rect(g, x0, by + yy, x1 - x0, 1, yy % 4 === 3 ? shade(base, 0.8) : base);
      if (yy % 4 !== 3) for (let xx = x0 + ((row % 2) ? 3 : 0); xx < x1; xx += 6) px(g, xx, by + yy, shade(base, 0.75));
    }
    rect(g, bx - ov + 10, by - 2, FW + ov * 2 - 20, 3, th.hi);
    rect(g, bx - ov, by + ROOF, FW + ov * 2, 2, shade(th.roof2, 0.7));
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx + 8, by + ROOF + 2, FW - 16, 3);
    // tandon air
    const tx = bx + FW - 34;
    rect(g, tx, by - 12, 16, 14, '#e8772e'); rect(g, tx, by - 12, 16, 2, '#f39a55'); rect(g, tx, by - 4, 16, 1, '#b8561f'); rect(g, tx + 2, by - 14, 12, 2, '#f39a55');
    if (S.facilities.rooftop && b.lot === 'home') { rect(g, bx + 50, by - 14, 1, 14, '#7a7f87'); rect(g, bx + 100, by - 14, 1, 14, '#7a7f87'); rect(g, bx + 50, by - 14, 51, 1, '#e8e8e8'); ['#e05a4f', '#4f8fd9', '#f2c230', '#4fae6a', '#e77fa8'].forEach((c, i) => rect(g, bx + 54 + i * 9, by - 13, 6, 7, c)); }
    if (S.facilities.lift && b.floors >= 4) { rect(g, bx + 22, by - 18, 22, 18, '#d5d9de'); rect(g, bx + 22, by - 18, 22, 2, '#eef0f2'); text(g, 'LIFT', bx + 33, by - 13, 5, '#3b3f45', 'center'); }
    if (S.facilities.wifi) { const ax = bx + 14; rect(g, ax, by - 16, 1, 18, '#5d636b'); rect(g, ax - 3, by - 16, 7, 4, '#e8e8e8'); px(g, ax + 2, by - 15, '#62b34a'); }
    if (S.facilities.cctv) { rect(g, bx + 1, top + 2, 6, 3, '#d5d9de'); px(g, bx + 6, top + 3, '#2b2b33'); }
    // pembangunan lantai baru / papan
    const fi = G.floorInfo(b);
    if (fi && fi.busy) {
      const sy = by - FH - 4, p = G.jobProgress(fi.busy);
      for (let xx = bx; xx <= bx + FW; xx += 20) rect(g, xx, sy, 2, FH + 4, '#b07a45');
      for (let yy = sy; yy < by; yy += 12) rect(g, bx, yy, FW + 2, 2, '#b07a45');
      g.fillStyle = 'rgba(70,140,70,.35)'; g.fillRect(bx, sy, FW, FH);
      rect(g, bx + FW / 2 - 40, sy - 9, 80, 6, '#2a1f17'); rect(g, bx + FW / 2 - 39, sy - 8, 78 * p, 4, '#ee8a3a');
    } else if (fi && S.level >= fi.level) {
      const sx = Q.doorX + 32, sy = GY + 20;
      rect(g, sx + 11, sy + 6, 2, 16, '#7a4a28');
      rect(g, sx, sy - 6, 26, 14, '#c48a52'); rect(g, sx, sy - 6, 26, 1, '#e0aa70');
      g.drawImage(Pixel.iconCanvas('plus'), sx + 3, sy - 3); g.drawImage(Pixel.iconCanvas('hammer'), sx + 13, sy - 4);
      hits.push({ x: sx - 2, y: sy - 8, w: 30, h: 32, type: 'build-floor', id: b.id });
    }
  }

  /* =========================================================
     DEKORASI KOTA
     ========================================================= */
  function drawDeco(seg) {
    const row = rowOf(seg), GY = row.gy, walkY = row.walkY;
    const c = document.createElement('canvas'); c.width = seg.w; c.height = walkY - row.top + 2;
    const g = c.getContext('2d'); g.save(); g.translate(-seg.x, -row.top);
    const x = seg.x, w = seg.w, rnd = rng(hashStr(seg.id));
    const prevTL = TL; TL = decoTexts[seg.id] = [];
    const box = (bx, by, bw, bh, wall, roof, sign, signBg, signFg) => {
      rect(g, bx, by, bw, bh, wall); for (let yy = by + 5; yy < by + bh; yy += 6) rect(g, bx, yy, bw, 1, shade(wall, 0.9));
      rect(g, bx - 3, by - 10, bw + 6, 10, roof); rect(g, bx - 3, by - 1, bw + 6, 2, shade(roof, 0.7));
      if (sign) { rect(g, bx + 4, by + 3, bw - 8, 9, signBg); text(g, sign, bx + bw / 2, by + 4, 6, signFg, 'center'); }
    };
    if (seg.id === 'ui') {
      for (let i = 0; i < 10; i++) g.drawImage(treeSprite(pickSeeded(rnd, ['round', 'mango', 'round']), 1.3), x + rnd() * (w - 40), GY - 150 + rnd() * 110);
      // gerbang kampus
      const gx = x + w / 2;
      rect(g, gx - 50, GY - 60, 10, 60, '#f2c230'); rect(g, gx + 40, GY - 60, 10, 60, '#f2c230');
      rect(g, gx - 50, GY - 60, 10, 2, '#ffe08a'); rect(g, gx + 40, GY - 60, 10, 2, '#ffe08a');
      rect(g, gx - 56, GY - 74, 112, 16, '#3b3f45'); rect(g, gx - 54, GY - 72, 108, 12, '#f2c230');
      text(g, 'UNIVERSITAS INDONESIA', gx, GY - 70, 7, '#3b2316', 'center');
      rect(g, gx - 40, GY - 4, 80, 4, '#9a9a9a');
      // halte bikun
      const hx = x + 20; rect(g, hx, GY - 20, 50, 4, '#f2c230'); rect(g, hx + 2, GY - 16, 2, 16, '#5d636b'); rect(g, hx + 46, GY - 16, 2, 16, '#5d636b'); rect(g, hx + 6, GY - 6, 38, 3, '#a8673a');
      label(g, 'HALTE BIKUN', hx + 25, GY - 30, '#f2c230', '#3b2316');
    } else if (seg.id === 'masjid') {
      const mx = x + 30, mw = 110, my = GY - 70;
      rect(g, mx, my, mw, 70, '#f4f2ec'); rect(g, mx, my, mw, 3, '#d9d4c8');
      g.fillStyle = '#3d9a5a'; g.beginPath(); g.arc(mx + mw / 2, my, 30, Math.PI, 0); g.fill(); rect(g, mx + mw / 2 - 30, my - 2, 60, 3, '#2f7a46');
      rect(g, mx + mw / 2, my - 40, 1, 10, '#c98a1b'); px(g, mx + mw / 2 + 1, my - 40, '#f7c948');
      for (let i = 0; i < 4; i++) { rect(g, mx + 10 + i * 26, my + 20, 12, 22, '#86c8ee'); g.fillStyle = '#86c8ee'; g.beginPath(); g.arc(mx + 16 + i * 26, my + 20, 6, Math.PI, 0); g.fill(); }
      rect(g, mx + mw / 2 - 9, my + 46, 18, 24, '#7a4a28');
      rect(g, mx + mw + 8, my - 50, 12, 120, '#f4f2ec'); g.fillStyle = '#3d9a5a'; g.beginPath(); g.arc(mx + mw + 14, my - 50, 6, Math.PI, 0); g.fill();
      label(g, 'MASJID AL-HIKMAH', mx + mw / 2, GY + 6, '#2f7a46');
    } else if (seg.id === 'warung') {
      [['FOTOKOPI', '#4f8fd9', '#e9f2f7'], ['WARTEG', '#d23b3b', '#f4ecd8'], ['PECEL LELE', '#2f6b33', '#f2e2c4']].forEach(([n, c, wall], i) => {
        const sx = x + 10 + i * 72; box(sx, GY - 50, 64, 50, wall, c, n, c, '#ffffff');
        for (let k = 0; k < 64; k += 6) rect(g, sx + k, GY - 32, 6, 6, (k / 6) % 2 ? '#f4f0e6' : c);
        rect(g, sx + 8, GY - 22, 20, 22, '#7a4a28'); rect(g, sx + 34, GY - 22, 24, 12, '#86c8ee');
      });
      // gerobak bakso
      const kx = x + 160; rect(g, kx, GY + 16, 26, 12, '#e8e0cf'); rect(g, kx, GY + 10, 26, 6, '#d23b3b'); text(g, 'BAKSO', kx + 13, GY + 10, 5, '#ffffff', 'center'); g.fillStyle = '#3b3f45'; g.beginPath(); g.arc(kx + 6, GY + 30, 3, 0, 7); g.fill(); g.beginPath(); g.arc(kx + 20, GY + 30, 3, 0, 7); g.fill();
    } else if (seg.id === 'stasiun') {
      const sx = x + 20, sw = w - 40, sy = GY - 80;
      rect(g, sx, sy, sw, 80, '#e9e4d8'); for (let yy = sy + 6; yy < GY; yy += 6) rect(g, sx, yy, sw, 1, '#d6d0c2');
      rect(g, sx - 6, sy - 16, sw + 12, 16, '#d23b3b'); rect(g, sx - 6, sy - 2, sw + 12, 3, '#8e2a2a');
      rect(g, sx + 10, sy + 6, sw - 20, 12, '#2f5fae'); text(g, 'STASIUN UNIVERSITAS INDONESIA', sx + sw / 2, sy + 9, 6, '#ffffff', 'center');
      for (let i = 0; i < 5; i++) rect(g, sx + 14 + i * 38, sy + 28, 22, 18, '#86c8ee');
      rect(g, sx + sw / 2 - 16, sy + 50, 32, 30, '#5d636b'); rect(g, sx + sw / 2 - 1, sy + 50, 2, 30, '#3b3f45');
      label(g, 'KRL COMMUTER LINE', sx + sw / 2, GY + 8, '#d23b3b');
    } else if (seg.id === 'gunadarma') {
      // Kampus D Gunadarma — gedung "UFO"
      const cx = x + w / 2, by = GY - 110;
      rect(g, cx - 70, by, 140, 110, '#e6e2da'); for (let yy = by + 8; yy < GY - 10; yy += 14) for (let xx = cx - 62; xx < cx + 56; xx += 16) rect(g, xx, yy, 11, 9, '#6f8fb0');
      rect(g, cx - 70, by, 140, 3, '#c9c3b8'); rect(g, cx - 14, GY - 26, 28, 26, '#4a5568');
      // piring terbang di atap
      rect(g, cx - 4, by - 14, 8, 14, '#9aa0a6');
      for (let i = 0; i < 12; i++) { const ww = 120 - Math.abs(i - 6) * 14; rect(g, cx - ww / 2, by - 40 + i * 2, ww, 2, i < 6 ? '#c9ccd1' : '#8d939a'); }
      for (let i = 0; i < 6; i++) { const ww = 46 - i * 6; rect(g, cx - ww / 2, by - 52 + i * 2, ww, 2, '#7fb0d8'); }
      for (let i = -48; i <= 48; i += 12) px(g, cx + i, by - 28, '#f7c948');
      rect(g, cx - 60, by + 14, 120, 12, '#5a2f8a'); text(g, 'UNIVERSITAS GUNADARMA', cx, by + 16, 7, '#ffffff', 'center');
      label(g, 'KAMPUS D · "GEDUNG UFO"', cx, GY + 8, '#5a2f8a');
      g.drawImage(treeSprite('palm', 1), x + 4, GY - 46); g.drawImage(treeSprite('palm', 1), x + w - 48, GY - 46);
    } else if (seg.id === 'mall') {
      const mx = x + 14, mw = w - 28, my = GY - 160;
      rect(g, mx, my, mw, 160, '#d5d9de'); for (let yy = my + 20; yy < GY - 20; yy += 18) for (let xx = mx + 10; xx < mx + mw - 20; xx += 22) rect(g, xx, yy, 16, 12, '#7fa8c8');
      rect(g, mx, my, mw, 16, '#3b3f4a'); text(g, 'MARGO CITY', mx + mw / 2, my + 3, 9, '#f2c230', 'center');
      rect(g, mx + mw / 2 - 30, GY - 30, 60, 30, '#86c8ee'); rect(g, mx + mw / 2 - 1, GY - 30, 2, 30, '#5d636b');
      for (let i = 0; i < 4; i++) g.drawImage(treeSprite('palm', 1), mx + 10 + i * 70, GY - 46);
    } else if (seg.id === 'ruko2') {
      [['ES TEH', '#e8772e'], ['CELL', '#4f8fd9'], ['PRINT', '#8a64c9']].forEach(([n, c], i) => {
        const sx = x + 8 + i * 70; box(sx, GY - 74, 64, 74, '#e6dccb', '#9a3a3a', n, c, '#ffffff');
        rect(g, sx + 6, GY - 54, 52, 14, '#86c8ee'); for (let k = 0; k < 52; k += 4) rect(g, sx + 6 + k, GY - 30, 3, 30, '#a3a9b0');
      });
    } else if (seg.id.startsWith('rival')) {
      // kos saingan (tampak luar, tidak bisa dimasuki)
      const v = rivalBySlot(seg.id) || { name: 'Kos', roof: '#7a4320', rooms: 10 };
      const floors = Math.min(4, Math.max(2, Math.round(v.rooms / 5))), bw = 200, bx = x + (w - bw) / 2, fh = 34, top = GY - 30 - floors * fh;
      rect(g, bx + 6, top + 4, bw + 4, GY - top, 'rgba(25,45,15,.25)');
      rect(g, bx, top, bw, GY - top, '#e9dcc4'); for (let yy = top + 5; yy < GY; yy += 6) rect(g, bx, yy, bw, 1, '#d6c6a6');
      for (let f = 0; f < floors; f++) for (let i = 0; i < 5; i++) { const wx = bx + 12 + i * 38, wy = top + 8 + f * fh; rect(g, wx - 1, wy - 1, 22, 18, '#6b4422'); rect(g, wx, wy, 20, 16, '#86c8ee'); rect(g, wx, wy, 4, 16, shade(v.roof, 1.3)); rect(g, wx + 16, wy, 4, 16, shade(v.roof, 1.3)); }
      for (let k = 0; k < 24; k++) rect(g, bx - 8 + (k < 12 ? 12 - k : 0), top - 24 + k, bw + 16 - (k < 12 ? 2 * (12 - k) : 0), 1, k % 4 === 3 ? shade(v.roof, 0.8) : v.roof);
      rect(g, bx + bw / 2 - 10, GY - 26, 20, 26, '#7a4a28'); rect(g, bx + bw / 2 - 45, GY - 40, 90, 11, '#3b2316'); rect(g, bx + bw / 2 - 44, GY - 39, 88, 9, '#f4ead2');
      text(g, v.name.toUpperCase(), bx + bw / 2, GY - 39, 7, '#3b2316', 'center');
      for (let k = x; k < x + w; k += 6) { rect(g, k, walkY - 13, 4, 9, '#b9b0a0'); }
    } else if (seg.kind === 'park') {
      // taman warga
      const px0 = x + 16, pw = w - 32, py0 = GY - 90;
      rect(g, px0, py0, pw, 120, '#7fc657');
      for (let i = 0; i < pw * 120 / 30; i++) px(g, px0 + rnd() * pw, py0 + rnd() * 120, rnd() < 0.5 ? '#8fd266' : '#6fb44b');
      rect(g, px0 + 10, py0 + 56, pw - 20, 8, '#d8c39a'); rect(g, x + w / 2 - 4, py0 + 8, 8, 104, '#d8c39a');
      g.fillStyle = '#9ad3ef'; g.beginPath(); g.arc(x + w / 2, py0 + 60, 12, 0, 7); g.fill(); rect(g, x + w / 2 - 2, py0 + 52, 4, 10, '#d5d9de');
      [[px0 + 24, py0 + 40], [px0 + pw - 44, py0 + 40], [px0 + 24, py0 + 80], [px0 + pw - 44, py0 + 80]].forEach(([bx, by]) => { rect(g, bx, by, 20, 3, '#a8673a'); rect(g, bx + 2, by + 3, 2, 4, '#5c3317'); rect(g, bx + 16, by + 3, 2, 4, '#5c3317'); });
      for (let i = 0; i < 4; i++) g.drawImage(treeSprite(pickSeeded(rnd, ['round', 'flame', 'mango']), 1.1), px0 + 6 + rnd() * (pw - 50), py0 - 40 + rnd() * 30);
      for (let i = 0; i < 8; i++) flower(g, px0 + 6 + rnd() * (pw - 12), py0 + 100 + rnd() * 14, ['#e2504c', '#f6d04d', '#f08fb5'][i % 3]);
      label(g, 'TAMAN WARGA', x + w / 2, GY + 34, 'rgba(47,107,51,.92)');
    } else if (seg.kind === 'field') {
      // lapangan bola RW
      const fx = x + 20, fw = w - 40, fy = GY - 96;
      rect(g, fx - 3, fy - 3, fw + 6, 126, '#e8e0cf'); rect(g, fx, fy, fw, 120, '#5aa83a');
      for (let i = 0; i < fw; i += 16) rect(g, fx + i, fy, 8, 120, '#62b142');
      g.strokeStyle = '#f4f2ec'; g.lineWidth = 1; g.strokeRect(fx + 4.5, fy + 4.5, fw - 9, 111); g.beginPath(); g.moveTo(x + w / 2 + 0.5, fy + 4); g.lineTo(x + w / 2 + 0.5, fy + 116); g.stroke(); g.beginPath(); g.arc(x + w / 2, fy + 60, 12, 0, 7); g.stroke();
      [[fx + 4, 'L'], [fx + fw - 12, 'R']].forEach(([gx]) => { rect(g, gx, fy + 46, 8, 28, 'rgba(255,255,255,.6)'); rect(g, gx, fy + 46, 8, 2, '#ffffff'); rect(g, gx, fy + 72, 8, 2, '#ffffff'); });
      label(g, 'LAPANGAN RW 05', x + w / 2, GY + 34, 'rgba(47,107,51,.92)');
    } else if (seg.kind === 'houses') {
      // deretan rumah warga
      const cols = [['#e9d8b8', '#b84a30'], ['#d8e4ee', '#3f6aa6'], ['#f0dcd2', '#8a4a6a'], ['#e2e8cf', '#4f7f3a'], ['#efe2c2', '#c7793a']];
      for (let hx = x + 10, i = 0; hx + 50 <= x + w - 6; hx += 58, i++) {
        const [wall, roof] = cols[(i + seg.row) % cols.length], hy = GY - 44;
        rect(g, hx, hy, 50, 44, wall); for (let yy = hy + 5; yy < GY; yy += 6) rect(g, hx, yy, 50, 1, shade(wall, 0.92));
        for (let k = 0; k < 14; k++) rect(g, hx - 4 + k, hy - 14 + k, 58 - k * 2, 1, k % 3 === 2 ? shade(roof, 0.8) : roof);
        rect(g, hx + 19, GY - 22, 12, 22, '#7a4a28'); rect(g, hx + 5, GY - 32, 10, 10, '#86c8ee'); rect(g, hx + 35, GY - 32, 10, 10, '#86c8ee');
        rect(g, hx + 3, GY - 6, 5, 5, '#b8562a'); bush(g, hx + 5, GY - 9, rnd, rnd() < 0.5 ? '#e2504c' : null);
        if (rnd() < 0.5) motorSprite(g, hx + 34, GY + 6, pickSeeded(rnd, ['#d23b3b', '#2f5fae', '#2b2b33']));
      }
      for (let i = 0; i < 3; i++) g.drawImage(treeSprite(pickSeeded(rnd, ['round', 'mango']), 1.1), x + rnd() * (w - 44), GY - 120 + rnd() * 40);
    } else {
      for (let i = 0; i < 8; i++) g.drawImage(treeSprite(pickSeeded(rnd, ['round', 'mango', 'palm']), 1.2), x + rnd() * (w - 40), GY - 120 + rnd() * 90);
    }
    g.restore();
    TL = prevTL;
    return c;
  }

  /* =========================================================
     KENDARAAN & KRL
     ========================================================= */
  function drawVehicle(g, v) {
    const x = R(v.x - cam.x), y = R(v.y - cam.y);
    g.save();
    if (v.dir < 0) { g.translate(x + v.w, y); g.scale(-1, 1); } else g.translate(x, y);
    const c = v.color;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(1, v.h - 1, v.w - 1, 2);
    if (v.type === 'motor' || v.type === 'ojol') {
      rect(g, 1, 6, 4, 4, '#222'); rect(g, 10, 6, 4, 4, '#222'); rect(g, 3, 4, 9, 3, c); rect(g, 10, 2, 3, 3, c);
      const jacket = v.type === 'ojol' ? '#2fa84f' : v.jacket;
      rect(g, 5, 0, 4, 5, jacket); rect(g, 5, -4, 4, 4, v.type === 'ojol' ? '#2fa84f' : v.helmet); px(g, 8, -3, '#9fdcf5');
      if (v.type === 'ojol') rect(g, 1, -1, 4, 5, '#2fa84f');
    } else if (v.type === 'angkot') {
      rect(g, 0, 2, 30, 9, c); rect(g, 0, 7, 30, 1, '#f4f4f4'); rect(g, 22, 0, 8, 4, c);
      for (let i = 2; i < 22; i += 5) rect(g, i, 3, 4, 3, '#2c3550'); rect(g, 23, 1, 5, 3, '#9fdcf5');
      rect(g, 3, 10, 5, 4, '#222'); rect(g, 21, 10, 5, 4, '#222');
    } else if (v.type === 'bikun') {
      rect(g, 0, 0, 44, 13, '#f2c230'); rect(g, 0, 9, 44, 1, '#c98a1b'); for (let i = 2; i < 40; i += 6) rect(g, i, 2, 5, 4, '#2c3550');
      rect(g, 40, 2, 3, 6, '#9fdcf5'); rect(g, 4, 12, 6, 4, '#222'); rect(g, 32, 12, 6, 4, '#222');
    } else if (v.type === 'truck') {
      rect(g, 0, 0, 24, 12, c); rect(g, 24, 4, 10, 8, '#e8e8e8'); rect(g, 28, 5, 5, 3, '#9fdcf5'); rect(g, 3, 11, 5, 4, '#222'); rect(g, 26, 11, 5, 4, '#222');
    } else {
      rect(g, 2, 4, 24, 6, c); rect(g, 7, 0, 13, 5, shade(c, 0.9)); rect(g, 8, 1, 5, 3, '#9fdcf5'); rect(g, 14, 1, 5, 3, '#9fdcf5'); rect(g, 4, 9, 5, 4, '#222'); rect(g, 19, 9, 5, 4, '#222');
    }
    g.restore();
  }
  const visibleRows = () => ROWS.filter(rw => rw.roadY + roadH > cam.y - 40 && rw.roadY < cam.y + vh + 40);
  function spawnCar(row) {
    const roadY = row.roadY;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const t = weightedPick([['motor', 5], ['ojol', 2.5], ['angkot', 2], ['car', 2], ['bikun', 0.6], ['truck', 0.4]]);
    const size = { motor: [15, 10], ojol: [15, 10], angkot: [30, 14], car: [27, 13], bikun: [44, 16], truck: [34, 15] }[t];
    const lane = dir > 0 ? roadY + 8 : roadY + 24;
    const color = t === 'angkot' ? pickOne(['#2f7fc0', '#3a9a5a', '#d9a020']) : pickOne(['#d23b3b', '#2f5fae', '#2b2b33', '#e8e8e8', '#9aa0a6', '#e8a33c', '#5a2f3b']);
    cars.push({ type: t, dir, w: size[0], h: size[1], x: dir > 0 ? cam.x - 60 : cam.x + vw + 20, y: lane - size[1] + 6, sp: (t === 'motor' || t === 'ojol' ? 46 : t === 'bikun' || t === 'truck' ? 26 : 34) * (0.85 + Math.random() * 0.3), color, jacket: pickOne(['#2b2b33', '#5a6f88', '#a83a3a', '#e8e8e8']), helmet: pickOne(['#2b2b33', '#d23b3b', '#f2f2ea', '#2f5fae']) });
  }
  function drawTrain(g) {
    const t = train; if (!t) return;
    const y = R(railY + 2 - cam.y);
    for (let i = 0; i < t.cars; i++) {
      const x = R(t.x - cam.x - i * 46 * t.dir);
      if (x < -50 || x > vw + 50) continue;
      rect(g, x, y, 44, 18, '#f1f2f4'); rect(g, x, y + 12, 44, 3, '#d33b3b'); rect(g, x, y + 15, 44, 1, '#f2c230');
      for (let w = 4; w < 40; w += 7) rect(g, x + w, y + 4, 5, 5, '#2c3550');
      if (i === 0) { const fx = t.dir > 0 ? x + 40 : x; rect(g, fx, y + 2, 4, 10, '#2c3550'); }
      rect(g, x + 6, y + 18, 6, 2, '#2a2a30'); rect(g, x + 32, y + 18, 6, 2, '#2a2a30');
    }
  }

  /* =========================================================
     PENGHUNI & PEJALAN KAKI
     ========================================================= */
  function addWalker(look, path, sp = 16) { walkers.push({ look, path, i: 1, x: path[0][0], y: path[0][1], sp, dist: 0 }); }
  function exitPath(row, doorX, left) {
    const side = left ? doorX - 260 - Math.random() * 100 : doorX + 260 + Math.random() * 100;
    return [[doorX + (Math.random() * 6 - 3), row.gy + 4], [doorX + (Math.random() * 6 - 3), row.walkY + 7], [side, row.walkY + 7]];
  }
  function ambient(dt, spd) {
    const S = G.S, h = G.hour(), day = G.day();
    if (day !== lastDay) { lastDay = day; outSet.clear(); }
    if (h !== lastHour) {
      lastHour = h;
      const near = x => Math.abs(x - (cam.x + vw / 2)) < vw * 1.5;
      S.buildings.forEach(b => {
        const seg = segOfLot(b.lot); if (!seg) return;
        const Q = geo(seg);
        b.rooms.flat().forEach(id => {
          const tn = G.tenantOf(S.rooms[id]); if (!tn) return;
          const hs = hashStr(tn.id);
          if (h >= 6 && h <= 10 && !outSet.has(tn.id) && !tn.back && (hs + h) % 3 === 0 && h < 10) { outSet.add(tn.id); if (near(Q.doorX)) addWalker(tn.look, exitPath(Q.row, Q.doorX, hs % 2), 16 + (hs % 6)); }
          if (h >= 15 && h <= 20 && outSet.has(tn.id) && (hs + h) % 2 === 0) { outSet.delete(tn.id); if (near(Q.doorX)) addWalker(tn.look, exitPath(Q.row, Q.doorX, hs % 2).reverse(), 15 + (hs % 6)); }
          if (h === 21) outSet.delete(tn.id);
        });
      });
    }
    if (!spd) return;
    const night = G.isNight(), rush = (h >= 6 && h <= 9) || (h >= 16 && h <= 19);
    carT -= dt * spd;
    const vis = visibleRows();
    if (carT <= 0 && cars.length < 10 && vis.length) { const rw = pickOne(vis); spawnCar(rw); carT = (night ? 6 : rush ? 1.1 : 2.4) * (rw.rail ? 0.6 : 1) * (0.6 + Math.random()); }
    pedT -= dt * spd;
    if (pedT <= 0 && walkers.length < 14 && !(h < 5 || h > 22) && vis.length) {
      const left = Math.random() < 0.5, y = pickOne(vis).walk2Y + 7;
      addWalker(G.genLook(pickOne(['mhs', 'mhs', 'kary', 'kreatif']), Math.random() < 0.5), left ? [[cam.x - 20, y], [cam.x + vw + 40, y]] : [[cam.x + vw + 20, y], [cam.x - 40, y]], 12 + Math.random() * 8);
      pedT = (G.isRain() ? 9 : 4) * (0.5 + Math.random());
    }
    trainT -= dt * spd;
    if (!train && trainT <= 0 && h >= 5 && h <= 23) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      train = { dir, x: dir > 0 ? cam.x - 40 : cam.x + vw + 40, cars: 8, sp: 150 };
      trainT = 16 + Math.random() * 18;
      if (Scene.onTrain) Scene.onTrain();
    }
    if (!G.isRain() && !night && flies.length < 5 && vis.length && Math.random() < 0.012) flies.push({ x: cam.x + Math.random() * vw, y: pickOne(vis).gy + 8 + Math.random() * 40, t: Math.random() * 10, c: pickOne(['#f7c948', '#f2f2ea', '#f08fb5']) });
    if (night || G.isRain()) flies.length = 0;
    const homeSeg = segOfLot('home'), hq = homeSeg && geo(homeSeg);
    if (S.flags.cat && !cat && hq) cat = { x: hq.doorX + 20, y: hq.gy + 20, tx: hq.doorX + 20, ty: hq.gy + 20, wait: 2, hq };
    if (!S.flags.cat) cat = null;
  }

  function update(dt) {
    const spd = G.paused() ? 0 : Math.sqrt(D.SPEEDS[G.S.speed]);
    ambient(dt, spd);
    for (const w of walkers) {
      if (!spd) continue;
      const [tx, ty] = w.path[w.i];
      const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy), step = w.sp * dt * spd;
      if (d <= step) { w.x = tx; w.y = ty; w.i++; if (w.i >= w.path.length) w.done = true; } else { w.x += dx / d * step; w.y += dy / d * step; }
      w.dist += step;
    }
    walkers = walkers.filter(w => !w.done);
    for (const c of cars) c.x += c.dir * c.sp * dt * spd;
    cars = cars.filter(c => c.x > cam.x - 140 && c.x < cam.x + vw + 140);
    if (train) { train.x += train.dir * train.sp * dt * spd; if ((train.dir > 0 && train.x - 46 * 8 > cam.x + vw + 60) || (train.dir < 0 && train.x + 46 * 8 < cam.x - 60)) train = null; }
    for (const f of flies) { f.t += dt * 3; f.x += Math.sin(f.t * 1.7) * 0.6; f.y += Math.cos(f.t * 1.3) * 0.4; }
    if (cat && spd) {
      cat.wait -= dt * spd;
      if (cat.wait <= 0) { const gy = cat.hq.gy; if (G.isNight()) { cat.tx = cat.hq.doorX - 18; cat.ty = gy + 6; } else { cat.tx = cat.hq.bx - 30 + Math.random() * (cat.hq.FW + 60); cat.ty = gy + 10 + Math.random() * 34; } cat.wait = 4 + Math.random() * 6; }
      const dx = cat.tx - cat.x, dy = cat.ty - cat.y, d = Math.hypot(dx, dy);
      if (d > 0.5) { cat.x += dx / d * 8 * dt * spd; cat.y += dy / d * 8 * dt * spd; cat.flip = dx < 0; cat.moving = true; } else cat.moving = false;
    }
    const want = G.S.weather === 'badai' ? 260 : G.S.weather === 'hujan' ? 140 : 0;
    while (drops.length < want) drops.push({ x: Math.random() * (vw + 40), y: Math.random() * vh, l: 3 + Math.random() * 3 });
    if (drops.length > want) drops.length = want;
    for (const d of drops) { d.y += 220 * dt; d.x -= 50 * dt; if (d.y > vh) { d.y = -6; d.x = Math.random() * (vw + 40); } }
    if (G.S.weather === 'badai' && Math.random() < 0.002) flash = 1;
    flash = Math.max(0, flash - dt * 3);
  }

  /* ---------- penghuni di dalam kamar ---------- */
  function pose(tn, r) {
    const h = G.hourF(), acad = G.date().acad;
    if (outSet.has(tn.id)) return 'out';
    const studyLate = tn.job === 'mhs' && acad.quiet && h < 2.5;
    if ((h >= 23 || h < 6) && !studyLate) return 'sleep';
    if (r.ups.lemari && (studyLate || (hashStr(tn.id) + Math.floor(h)) % 3 === 0)) return 'desk';
    if (h >= 19 && (hashStr(tn.id) + Math.floor(h)) % 2 === 0) return 'bed';
    return 'stand';
  }
  function drawPeople(now) {
    const S = G.S, night = G.isNight();
    const lit = [];
    for (const seg of segs) {
      if (seg.type !== 'lot' || seg.x > cam.x + vw + 10 || seg.x + seg.w < cam.x - 10) continue;
      for (const rm of lotRooms[seg.id] || []) {
        const r = S.rooms[rm.id]; if (!r) continue;
        const x0 = rm.x0 - cam.x, y0 = rm.y0 - cam.y, fy = y0 + 27;
        if (x0 < -MOD || x0 > vw || y0 < -FH || y0 > vh) { continue; }
        if (r.status === 'renov') {
          const fr = Math.floor(now / 300) % 2;
          ctx.drawImage(Pixel.charCanvas(G.NPC.tukang, fr), R(x0 + 14), R(fy + 9 - 18));
          if (fr) ctx.drawImage(Pixel.iconCanvas('hammer'), R(x0 + 24), R(fy - 14));
          continue;
        }
        const tn = G.tenantOf(r); if (!tn) continue;
        const p = pose(tn, r);
        if (p === 'out') continue;
        const bob = Math.floor(now / 700 + hashStr(tn.id)) % 2;
        if (p === 'sleep') {
          const hc = Pixel.headCanvas(tn.look);
          ctx.drawImage(hc, 0, 0, 12, 10, R(x0 + 2), R(fy - 8), 12, 10);
          rect(ctx, x0 + 3, fy - 1, 14, 5, r.ups.kasur ? tn.look.shirt : '#8fa6bf'); rect(ctx, x0 + 3, fy - 1, 14, 1, shade(r.ups.kasur ? tn.look.shirt : '#8fa6bf', 1.15));
          if (Math.floor(now / 900) % 2) ctx.drawImage(Pixel.iconCanvas('zzz'), R(x0 + 12), R(fy - 18));
        } else if (p === 'desk') {
          ctx.drawImage(Pixel.charCanvas(tn.look, 0), 0, 0, 12, 13, R(x0 + 15), R(fy - 13 + bob), 12, 13);
          rect(ctx, x0 + 16, fy - 1, 10, 2, '#a8703c'); rect(ctx, x0 + 18, fy - 4, 5, 3, '#2b2b33'); px(ctx, x0 + 19, fy - 3, night ? '#bfe8ff' : '#9fdcf5');
          if (night) lit.push([rm.x0 + 20, rm.y0 + 22]);
        } else if (p === 'bed') {
          ctx.drawImage(Pixel.charCanvas(tn.look, 0), 0, 0, 12, 14, R(x0 + 5), R(fy - 12), 12, 14);
          px(ctx, x0 + 14, fy - 4, '#9fdcf5');
          if (night) lit.push([rm.x0 + 20, rm.y0 + 20]);
        } else {
          const sx = x0 + 18 + (hashStr(tn.id) % 3) * 2;
          ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(R(sx + 2), R(fy + 8), 8, 2);
          ctx.drawImage(Pixel.charCanvas(tn.look, 0), R(sx), R(fy + 9 - 18 - bob));
          if (night) lit.push([rm.x0 + 20, rm.y0 + 20]);
        }
      }
    }
    return lit;
  }

  /* ---------- gelembung status ---------- */
  function bubbleIcon(r) {
    const tn = G.tenantOf(r), j = G.jobFor(r.id);
    if (tn && G.pending && G.pending.some(e => e.who === tn.id)) return 'event';
    if (r.broken) return 'wrench';
    if (tn && tn.late) return 'coin';
    if (tn && G.isBirthday(tn)) return 'cake';
    if (tn && tn.leaving != null) return 'door';
    if (j && r.status !== 'renov') return 'hammer';
    if (r.status !== 'gudang' && r.clean < 35) return 'fly';
    return null;
  }
  function drawBubble(g, x, y, icon) {
    const red = icon === 'event'; if (red) icon = 'warn';
    const ic = Pixel.iconCanvas(icon), w = Math.max(ic.width + 5, 13), h = ic.height + 5;
    const bx0 = R(x - w / 2), by0 = R(y - h);
    rect(g, bx0 + 1, by0, w - 2, h, '#3b2316'); rect(g, bx0, by0 + 1, w, h - 2, '#3b2316'); rect(g, bx0 + 1, by0 + 1, w - 2, h - 2, red ? '#e0453a' : '#fffaf0');
    rect(g, R(x) - 1, by0 + h, 3, 1, '#3b2316'); px(g, R(x), by0 + h + 1, '#3b2316');
    g.drawImage(ic, R(x - ic.width / 2), by0 + 3);
  }

  /* ---------- malam & cuaca ---------- */
  function nightLevel() { const h = G.hourF(); if (h >= 19.4 || h < 4.6) return 1; if (h >= 17.6) return (h - 17.6) / 1.8; if (h < 6.4) return 1 - (h - 4.6) / 1.8; return 0; }
  function drawLighting(g, lit) {
    const n = nightLevel(), w = G.S.weather;
    const rainDark = w === 'badai' ? 0.28 : w === 'hujan' ? 0.16 : w === 'mendung' ? 0.08 : 0;
    const a = n * 0.62 + rainDark * (1 - n * 0.5);
    if (a > 0.01) {
      if (ov.width !== vw || ov.height !== vh) { ov.width = vw; ov.height = vh; }
      ovx.globalCompositeOperation = 'source-over'; ovx.clearRect(0, 0, vw, vh);
      ovx.fillStyle = n > 0.2 ? `rgba(14,18,48,${a})` : `rgba(40,48,70,${a})`; ovx.fillRect(0, 0, vw, vh);
      if (n > 0.15) {
        ovx.globalCompositeOperation = 'destination-out';
        const hole = (x, y, r, s = 1) => { const gx = x - cam.x, gy = y - cam.y; if (gx < -r || gy < -r || gx > vw + r || gy > vh + r) return; const gr = ovx.createRadialGradient(gx, gy, 0, gx, gy, r); gr.addColorStop(0, `rgba(0,0,0,${0.95 * s})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); ovx.fillStyle = gr; ovx.fillRect(gx - r, gy - r, r * 2, r * 2); };
        lit.forEach(([x, y]) => hole(x, y, 26, 0.92));
        lamps.forEach(l => hole(l.x + 7, l.y + 6, 30));
        G.S.buildings.forEach(b => { const s = segOfLot(b.lot); if (!s) return; const q = geo(s); hole(q.doorX - 14, q.gy - 22, 16); hole(q.doorX + 14, q.gy - 22, 16); });
        cars.forEach(c => { if (c.type !== 'motor' && c.type !== 'ojol') hole(c.x + (c.dir > 0 ? c.w + 8 : -8), c.y + 7, 14, 0.7); });
        if (train) hole(train.x + (train.dir > 0 ? 50 : -10), railY + 12, 24, 0.7);
      }
      g.drawImage(ov, 0, 0);
    }
    if (drops.length) { g.fillStyle = 'rgba(205,222,255,.55)'; for (const d of drops) for (let i = 0; i < d.l; i++) g.fillRect(R(d.x - i * 0.25), R(d.y + i), 1, 1); }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 0.6})`; g.fillRect(0, 0, vw, vh); }
  }

  /* =========================================================
     FRAME
     ========================================================= */
  let lastT = 0;
  Scene.frame = now => {
    if (!cv || !G.S) return;
    const dt = Math.min(0.1, (now - (lastT || now)) / 1000); lastT = now;
    if (!pats) makePatterns();
    const tk = JSON.stringify(D.TOWN_ROWS) + document.fonts.status;
    if (tk !== townKey) { townKey = tk; buildTown(); for (const k in decoCache) delete decoCache[k]; for (const k in lotCache) delete lotCache[k]; if (!vw) Scene.resize(false); }
    if (!vw) { Scene.resize(false); if (!vw) return; }
    update(dt);
    frameTexts = [];
    const g = ctx; g.imageSmoothingEnabled = false;
    // tanah
    strip(pats.grass, 96, 0 + (cam.y - ((cam.y % 96) + 96) % 96), vh + 96);
    // pohon belakang
    // gang vertikal (di bawah jalan horizontal, digambar duluan)
    GANGS.forEach(gg => {
      const x = gg.x - cam.x; if (x < -GANG_W || x > vw) return;
      const y0 = Math.max(gg.y0, cam.y) - cam.y, y1 = Math.min(gg.y1, cam.y + vh) - cam.y; if (y1 <= y0) return;
      rect(g, x, y0, GANG_W, y1 - y0, '#5a5e66'); rect(g, x, y0, 2, y1 - y0, '#c9bfae'); rect(g, x + GANG_W - 2, y0, 2, y1 - y0, '#c9bfae');
      for (let yy = Math.floor((cam.y + y0) / 18) * 18; yy < cam.y + y1; yy += 18) rect(g, x + GANG_W / 2 - 1, yy - cam.y, 2, 9, '#efe7cf');
    });
    for (const f of roofs) {
      const x = f.x - cam.x, y = f.y - cam.y; if (x < -70 || x > vw + 10 || y < -40 || y > vh) continue;
      for (let k = 0; k < 16; k++) rect(g, x + (k < 8 ? 8 - k : 0), y + k, f.w + (k < 8 ? 2 * k - 16 : 0) + 16 - 16, 1, k % 4 === 3 ? shade(f.c, 0.8) : k < 8 ? shade(f.c, 1.08) : f.c);
      rect(g, x + 2, y + 16, f.w - 4, 6, '#e9dcc4'); rect(g, x + 2, y + 16, f.w - 4, 1, shade(f.c, 0.6));
    }
    for (const t of trees) { const x = t.x - cam.x - 22, y = t.y - cam.y - 48; if (x < -50 || x > vw + 10 || y > vh || y < -60) continue; g.drawImage(treeSprite(t.k, Math.round(t.s * 10) / 10), R(x), R(y)); }
    // kavling & dekorasi (urut baris: baris bawah menutupi baris atas)
    for (const seg of segs) {
      const row = rowOf(seg);
      if (seg.x > cam.x + vw + 4 || seg.x + seg.w < cam.x - 4 || row.top > cam.y + vh || row.walkY < cam.y) continue;
      if (seg.type === 'deco') { if (!decoCache[seg.id]) decoCache[seg.id] = drawDeco(seg); g.drawImage(decoCache[seg.id], R(seg.x - cam.x), R(row.top - cam.y)); continue; }
      const sig = lotSig(seg), lc = lotCache[seg.id];
      if (!lc || lc.sig !== sig) lotCache[seg.id] = { sig, c: drawLot(seg) };
      g.drawImage(lotCache[seg.id].c, R(seg.x - cam.x), R(row.top - cam.y));
    }
    // jalan, trotoar, rel
    ROWS.forEach(rw => {
      if (rw.walkY > cam.y + vh || rw.walk2Y + 40 < cam.y) return;
      strip(pats.walk, 8, rw.walkY, 12);
      strip(pats.road, 80, rw.roadY, roadH);
      strip(pats.walk2, 8, rw.walk2Y, 10);
      if (rw.rail) strip(pats.rail, 48, railY, 30);
      // zebra cross di persimpangan gang
      GANGS.forEach(gg => { if (rw.roadY < gg.y0 - 1 || rw.roadY > gg.y1) return; const x = gg.x - cam.x; if (x < -GANG_W || x > vw) return; for (let k = 4; k < GANG_W - 4; k += 6) rect(g, x + k, rw.roadY + 5 - cam.y, 3, roadH - 10, 'rgba(240,236,224,.85)'); });
      // nama jalan & blok di aspal
      for (let b = 0; b < 4; b++) {
        const cx = b * (BLOCK_W + GANG_W) + BLOCK_W / 2;
        if (cx - cam.x < -200 || cx - cam.x > vw + 200) continue;
        label(g, b === 1 ? `${rw.name} · ${rw.road}` : rw.road, cx, rw.roadY + roadH - 15, 'rgba(30,70,40,.9)', '#eaffdc', 7);
      }
    });
    const st = segs.find(s => s.id === 'stasiun');
    if (st && st.x < cam.x + vw && st.x + st.w > cam.x) { const sy = railY - 10; rect(g, st.x - cam.x, sy - cam.y, st.w, 10, '#a3a9b0'); rect(g, st.x - cam.x, sy + 8 - cam.y, st.w, 2, '#f2c230'); }
    lamps.forEach(l => { const sx = l.x - cam.x, sy = l.y - cam.y; if (sx < -10 || sx > vw + 10 || sy < -30 || sy > vh + 10) return; rect(g, sx, sy - 4, 2, 26, '#4a4f57'); rect(g, sx, sy - 4, 7, 2, '#4a4f57'); rect(g, sx + 5, sy - 3, 4, 3, '#e8d9a0'); });
    // pegawai berjalan di halaman kos utama
    {
      const hs = segOfLot('home'), q = hs && geo(hs), st = G.S.staff;
      if (q) {
        let i = 0;
        [['tukang', 'tukang'], ['cleaner', 'cleaner'], ['satpam', 'satpam'], ['admin', 'admin'], ['warung', 'admin']].forEach(([k, look]) => {
          for (let n = 0; n < Math.min(2, st[k] || 0); n++, i++) {
            if (k === 'satpam' && !G.isNight() && n > 0) continue;
            const span = q.FW + 60, ph = ((now / 1000) * 14 + i * 97) % (span * 2), px0 = q.bx - 30 + (ph < span ? ph : span * 2 - ph);
            const wx = px0 - cam.x - 6, wy = q.gy + 22 + (i % 3) * 7 - cam.y - 18;
            if (wx < -14 || wx > vw || wy < -20 || wy > vh) continue;
            g.drawImage(Pixel.charCanvas(G.NPC[look], Math.floor(now / 250 + i) % 2), R(wx), R(wy));
          }
        });
      }
    }
    // info kos saingan (dinamis)
    segs.forEach(s => { if (!s.id.startsWith('rival')) return; const v = rivalBySlot(s.id), rw = rowOf(s), cx = s.x + s.w / 2; if (!v || cx - cam.x < -150 || cx - cam.x > vw + 150) return; label(g, `${v.name} · ${D.rp(v.rent)} · ${v.occ}/${v.rooms}${v.promoUntil > G.S.t ? ' · DISKON' : ''}`, cx, rw.walkY + 1, v.promoUntil > G.S.t ? 'rgba(180,40,30,.9)' : 'rgba(40,50,90,.88)', '#ffffff', 6); });
    // nama kavling di depan pagar
    segs.forEach(s => { if (s.type !== 'lot') return; const cx = s.x + s.w / 2, rw = rowOf(s); if (cx - cam.x < -120 || cx - cam.x > vw + 120 || rw.walkY < cam.y - 20 || rw.walkY > cam.y + vh + 20) return; label(g, G.lotDef(s.id).name.toUpperCase(), cx, rw.walkY + 1, 'rgba(70,40,15,.88)', '#fff3d6', 6); });
    // penghuni di kamar
    const lit = drawPeople(now);
    // kucing
    if (cat) {
      const x = R(cat.x - cam.x), y = R(cat.y - cam.y);
      g.save(); if (cat.flip) { g.translate(x * 2 + 8, 0); g.scale(-1, 1); }
      rect(g, x + 1, y + 1, 6, 4, '#e8892e'); rect(g, x + 6, y - 1, 4, 4, '#e8892e'); px(g, x + 6, y - 2, '#e8892e'); px(g, x + 9, y - 2, '#e8892e'); px(g, x + 8, y, '#2b1d18'); rect(g, x + 2, y + 2, 3, 1, '#f5b06a'); px(g, x, y, '#e8892e');
      if (cat.moving && Math.floor(now / 160) % 2) { px(g, x + 2, y + 5, '#c46f22'); px(g, x + 6, y + 5, '#c46f22'); } else { px(g, x + 1, y + 5, '#c46f22'); px(g, x + 5, y + 5, '#c46f22'); }
      g.restore();
      if (G.isNight() && !cat.moving) g.drawImage(Pixel.iconCanvas('zzz'), x + 8, y - 12);
    }
    // pejalan kaki
    walkers.slice().sort((a, b) => a.y - b.y).forEach(w => {
      const frame = Math.floor(w.dist / 4) % 2, x = R(w.x - cam.x - 6), y = R(w.y - cam.y - 18 - (frame ? 1 : 0));
      if (x < -14 || x > vw + 2 || y < -20 || y > vh) return;
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 2, R(w.y - cam.y) - 1, 8, 2);
      g.drawImage(Pixel.charCanvas(w.look, frame), x, y);
      if (G.isRain()) { rect(g, x - 3, y - 4, 18, 2, '#3b6fb5'); rect(g, x + 5, y - 3, 1, 10, '#3b2316'); }
    });
    cars.slice().sort((a, b) => a.y - b.y).forEach(c => drawVehicle(g, c));
    drawTrain(g);
    flies.forEach(f => { const x = R(f.x - cam.x), y = R(f.y - cam.y); const o = Math.floor(f.t * 4) % 2; px(g, x - 1, y - o, f.c); px(g, x + 1, y - o, f.c); px(g, x, y, '#3b2316'); });
    // gelembung
    const S = G.S;
    for (const seg of segs) {
      if (seg.type !== 'lot' || seg.x > cam.x + vw || seg.x + seg.w < cam.x) continue;
      for (const rm of lotRooms[seg.id] || []) { const r = S.rooms[rm.id]; const ic = r && bubbleIcon(r); if (!ic) continue; drawBubble(g, rm.x0 + MOD - 9 - cam.x, rm.y0 + 15 - cam.y + Math.sin(now / 280 + rm.i + rm.f) * 1.2, ic); }
    }
    drawLighting(g, lit);
    if (hover && (hover.type === 'room' || hover.type === 'lot')) { g.strokeStyle = 'rgba(255,240,180,.95)'; g.lineWidth = 1; g.strokeRect(R(hover.x - cam.x) + 0.5, R(hover.y - cam.y) + 0.5, hover.w - 1, hover.h - 1); }
    // komposisi: buffer pixel → canvas layar dengan skala bulat P, lalu teks tajam di atasnya
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.imageSmoothingEnabled = false;
    dctx.clearRect(0, 0, cv.width, cv.height);
    dctx.drawImage(buf, 0, 0, vw * P, vh * P);
    for (const seg of segs) {
      if (seg.x > cam.x + vw + 60 || seg.x + seg.w < cam.x - 60) continue;
      const list = seg.type === 'lot' ? lotTexts[seg.id] : decoTexts[seg.id];
      if (list) drawTextLayer(list);
    }
    drawTextLayer(frameTexts);
  };

  /* =========================================================
     KAMERA & INPUT
     ========================================================= */
  function focusRegion() {
    const seg = segOfLot(focusId || 'home') || segOfLot('home'), b = seg && bldOfLot(seg.id);
    const q = seg ? geo(seg) : { doorX: W / 2, FW: 300, gy: ROWS[1].gy, row: ROWS[1] };
    const floors = b ? b.floors : 1;
    return { cx: q.doorX, top: q.gy - LOBBY - floors * FH - ROOF - 26, bot: q.row.walk2Y + 8, FW: q.FW };
  }
  function autoScale() {
    const cw = wrap.clientWidth, ch = wrap.clientHeight, f = focusRegion();
    const s = Math.min(Math.round(ch / Math.min(f.bot - f.top, 320)), Math.floor(cw / (f.FW * 0.7)));
    return Math.max(2, Math.min(3, s));
  }
  function clampCam() {
    if (W <= vw) cam.x = (W - vw) / 2; else cam.x = Math.max(0, Math.min(W - vw, cam.x));
    if (H <= vh) cam.y = (H - vh) / 2; else cam.y = Math.max(0, Math.min(H - vh, cam.y));
    cam.x = R(cam.x); cam.y = R(cam.y); // kamera selalu di piksel bulat → tidak ada geser setengah piksel
  }
  const cssScale = () => P / dpr; // piksel CSS per piksel dunia
  function aimCam() {
    const f = focusRegion();
    cam.x = f.cx - vw / 2;
    cam.y = f.bot - f.top <= vh ? f.bot - vh + Math.min(16, (vh - (f.bot - f.top)) / 2) : f.top;
    clampCam();
  }
  Scene.resize = keepCam => {
    if (!wrap || !segs.length) return;
    const cw = wrap.clientWidth, ch = wrap.clientHeight; if (!cw || !ch) return;
    const cx = cam.x + vw / 2, cy = cam.y + vh / 2;
    dpr = Scene._dpr || window.devicePixelRatio || 1;
    scale = userScale || autoScale();
    P = Math.max(1, R(scale * dpr));                 // skala bulat di piksel LAYAR (aman di zoom 125%, DPR 1,5, dst.)
    const bw = R(cw * dpr), bh = R(ch * dpr);       // ukuran internal canvas = ukuran CSS × DPR
    cv.width = bw; cv.height = bh;
    cv.style.width = (bw / dpr) + 'px'; cv.style.height = (bh / dpr) + 'px';
    vw = Math.ceil(bw / P); vh = Math.ceil(bh / P);
    buf.width = vw; buf.height = vh;
    if (keepCam && cx) { cam.x = cx - vw / 2; cam.y = cy - vh / 2; clampCam(); } else aimCam();
    drops = [];
  };
  Scene.zoom = d => { userScale = Math.max(2, Math.min(6, (userScale || scale) + d)); Scene.resize(true); };
  Scene.center = () => { userScale = null; Scene.resize(false); };
  Scene.focus = idOrLot => {
    const b = G.bld(idOrLot); focusId = b ? b.lot : idOrLot;
    if (vw) { const prev = scale; const s = userScale || autoScale(); if (s !== prev) Scene.resize(false); else aimCam(); }
  };
  Scene.setBuilding = id => Scene.focus(id);
  Scene.current = () => {
    const cx = cam.x + vw / 2, cy = cam.y + vh / 2; let best = null, bd = 1e9;
    G.S.buildings.forEach(b => { const s = segOfLot(b.lot); if (!s) return; const q = geo(s), d = Math.hypot(q.doorX - cx, (q.gy - 120 - cy) * 1.5); if (d < bd) { bd = d; best = b.id; } });
    return best;
  };
  /* ---------- minimap (panel Peta) ---------- */
  const DECO_COL = { ui: '#f2c230', gunadarma: '#8a64c9', masjid: '#3d9a5a', warung: '#e05a4f', stasiun: '#d33b3b', mall: '#9aa0a6', ruko2: '#c98a6a', end: '#3f8f3a', park: '#5fae3a', field: '#4f9d2f', houses: '#c99a7a', trees: '#3f8f3a' };
  const DECO_NAME = { ui: 'Kampus UI', gunadarma: 'Gunadarma', masjid: 'Masjid', warung: 'Warung', stasiun: 'Stasiun UI', mall: 'Margo City', park: 'Taman', field: 'Lapangan' };
  Scene.drawMinimap = (c, cssW) => {
    if (!W || !c) return;
    const d = window.devicePixelRatio || 1, cssH = R(cssW * H / W);
    c.style.width = cssW + 'px'; c.style.height = cssH + 'px';
    if (c.width !== R(cssW * d)) { c.width = R(cssW * d); c.height = R(cssH * d); }
    const g = c.getContext('2d'), k = c.width / W, S = G.S;
    const fr = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(R(x * k), R(y * k), Math.max(1, R(w * k)), Math.max(1, R(h * k))); };
    fr(0, 0, W, H, '#79b84e');
    ROWS.forEach(rw => { fr(0, rw.walkY, W, 12 + roadH + 10, '#c9bfae'); fr(0, rw.roadY, W, roadH, '#555a63'); if (rw.rail) { fr(0, railY, W, 30, '#8a7f73'); fr(0, railY + 9, W, 3, '#d0d3d8'); fr(0, railY + 18, W, 3, '#d0d3d8'); } });
    GANGS.forEach(gg => fr(gg.x, gg.y0, GANG_W, gg.y1 - gg.y0, '#555a63'));
    segs.forEach(s => {
      const rw = rowOf(s), inset = 14;
      if (s.type === 'deco') { fr(s.x + inset, rw.gy - 130, s.w - inset * 2, 130, DECO_COL[s.kind || s.id] || '#8aa070'); return; }
      const b = bldOfLot(s.id), ls = G.lotState(s.id), l = G.lotDef(s.id);
      const col = b ? '#e8772e' : S.jobs.some(j => j.type === 'build' && j.lot === s.id) ? '#f2c230' : ls.owned ? '#5aa83a' : l.level > S.level ? '#8d939a' : '#d9b25a';
      const h = b ? Math.min(400, 110 + b.floors * 42) : 120;
      fr(s.x + inset, rw.gy - h, s.w - inset * 2, h, col);
    });
    const placed = [];
    const lab = (s, x, y, col) => {
      const fs = R(12 * d); g.font = `600 ${fs}px "Pixelify Sans", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(s).width + 6 * d, cxp = Math.max(w / 2 + 2, Math.min(c.width - w / 2 - 2, x * k));
      x = cxp / k;
      const bx = cxp - w / 2, by = y * k - fs / 2 - 2 * d, bh = fs + 4 * d;
      if (placed.some(p => bx < p[0] + p[2] && bx + w > p[0] && by < p[1] + p[3] && by + bh > p[1])) return; // tabrakan → lewati
      placed.push([bx, by, w, bh]);
      g.lineJoin = 'round'; g.lineWidth = Math.max(3, R(3 * d)); g.strokeStyle = 'rgba(255,250,235,.95)'; g.strokeText(s, R(x * k), R(y * k));
      g.fillStyle = col || '#2b1d16'; g.fillText(s, R(x * k), R(y * k));
    };
    // urutan prioritas: kos pemain & landmark dulu, baru status tanah
    const prio = s => s.type === 'lot' ? (bldOfLot(s.id) ? 0 : 2) : DECO_NAME[s.id] ? 1 : 3;
    segs.slice().sort((a, b) => prio(a) - prio(b)).forEach(s => {
      const rw = rowOf(s), cx = s.x + s.w / 2, cy = rw.gy - 60;
      if (s.type === 'lot') {
        const b = bldOfLot(s.id), l = G.lotDef(s.id);
        lab(b ? b.name.replace(/^Kos /, '') : G.lotState(s.id).owned ? 'Tanahmu' : l.level > S.level ? 'Lv ' + l.level : 'Dijual', cx, cy, b ? '#7a2e0c' : '#3b2316');
      } else { const n = DECO_NAME[s.kind || s.id]; if (n) lab(n, cx, cy); }
    });
    // kotak kamera
    const x0 = R(cam.x * k), y0 = R(cam.y * k), ww = R(vw * k), hh = R(vh * k), lw = Math.max(2, R(2 * d));
    g.lineWidth = lw + 2; g.strokeStyle = '#3b2316'; g.strokeRect(x0, y0, ww, hh);
    g.lineWidth = lw; g.strokeStyle = '#ffffff'; g.strokeRect(x0, y0, ww, hh);
  };
  Scene.minimapJump = (c, clientX, clientY) => { const rc = c.getBoundingClientRect(); Scene.lookAt((clientX - rc.left) / rc.width * W, (clientY - rc.top) / rc.height * H); };
  // lompat kamera ke titik dunia (dipakai minimap & tombol "Lihat")
  Scene.lookAt = (wx, wy) => { cam.x = wx - vw / 2; cam.y = wy - vh / 2; clampCam(); };
  Scene.world = () => ({ W, H, cam: { x: cam.x, y: cam.y, w: vw, h: vh }, rows: ROWS, gangs: GANGS, railY, segs });
  Scene.focusLot = id => Scene.focus(id);
  // klik kamar: kamera zoom ke kamar itu
  Scene.zoomRoom = id => {
    for (const k in lotHits) { const h = lotHits[k].find(x => x.type === 'room' && x.id === id); if (h) { if ((userScale || scale) < 4) { userScale = 4; Scene.resize(true); } Scene.lookAt(h.x + h.w / 2 + (innerWidth > 760 ? vw * 0.18 : 0), h.y + h.h / 2 + (innerWidth <= 760 ? vh * 0.22 : 0)); return; } }
  };
  Scene.focusSeg = id => { const s = segs.find(x => x.id === id); if (s) Scene.lookAt(s.x + s.w / 2, rowOf(s).gy - 100); };
  Scene.invalidate = () => { townKey = ''; };
  Scene.roomScreen = id => {
    for (const k in lotHits) { const h = lotHits[k].find(x => x.type === 'room' && x.id === id); if (h) { const rc = cv.getBoundingClientRect(), s = cssScale(); return { x: R(rc.left + (h.x + h.w / 2 - cam.x) * s), y: R(rc.top + (h.y + 6 - cam.y) * s) }; } }
    return null;
  };
  function hitAt(clientX, clientY) {
    const rc = cv.getBoundingClientRect();
    const s = cssScale(), wx = (clientX - rc.left) / s + cam.x, wy = (clientY - rc.top) / s + cam.y;
    for (let i = segs.length - 1; i >= 0; i--) {
      const seg = segs[i], row = rowOf(seg);
      if (seg.type === 'deco' && seg.id.startsWith('rival') && wx >= seg.x && wx < seg.x + seg.w && wy > row.gy - 200 && wy < row.walkY) { const v = rivalBySlot(seg.id); if (v) return { type: 'rival', id: v.id, x: seg.x, y: row.gy - 200, w: seg.w, h: 200 }; }
      if (seg.type !== 'lot' || wx < seg.x || wx >= seg.x + seg.w || wy < row.top || wy > row.walkY) continue;
      const hs = lotHits[seg.id] || [];
      for (let i = hs.length - 1; i >= 0; i--) { const h = hs[i]; if (wx >= h.x && wx < h.x + h.w && wy >= h.y && wy < h.y + h.h) return h; }
    }
    return null;
  }
  Scene.init = (canvas, container) => {
    cv = canvas; wrap = container; dctx = cv.getContext('2d');
    buf = document.createElement('canvas'); ctx = buf.getContext('2d');
    ov = document.createElement('canvas'); ovx = ov.getContext('2d');
    const ptrs = new Map(); let drag = null, pinch = null;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: scale }; drag = null; }
    });
    cv.addEventListener('pointermove', e => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); const ns = Math.max(2, Math.min(6, Math.round(pinch.s * d / pinch.d))); if (ns !== scale) { userScale = ns; Scene.resize(true); } return; }
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true; if (drag.moved) { cam.x = drag.cx - dx / cssScale(); cam.y = drag.cy - dy / cssScale(); clampCam(); cv.style.cursor = 'grabbing'; } return; }
      hover = hitAt(e.clientX, e.clientY); cv.style.cursor = hover ? 'pointer' : 'grab';
    });
    const end = e => {
      ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
      if (drag && !drag.moved && e.type === 'pointerup') { const h = hitAt(e.clientX, e.clientY); if (h && Scene.onHit) Scene.onHit(h); }
      if (ptrs.size === 0) drag = null; cv.style.cursor = 'grab';
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => { hover = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.shiftKey) Scene.zoom(e.deltaY < 0 ? 1 : -1); else { cam.x += (e.deltaX || e.deltaY) / cssScale(); clampCam(); } }, { passive: false });
    window.addEventListener('resize', () => Scene.resize(true));
    // zoom browser (100% ↔ 125%) mengubah devicePixelRatio → hitung ulang supaya tetap tajam
    const watchDpr = () => { const mq = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`); mq.addEventListener('change', () => { Scene.resize(true); if (Scene.onDpr) Scene.onDpr(); watchDpr(); }, { once: true }); };
    watchDpr();
    if (window.ResizeObserver) new ResizeObserver(() => Scene.resize(true)).observe(wrap);
    window.addEventListener('keydown', e => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
      const k = e.key.toLowerCase(), step = 40;
      if (k === 'arrowleft' || k === 'a') { cam.x -= step; clampCam(); }
      else if (k === 'arrowright' || k === 'd') { cam.x += step; clampCam(); }
      else if (k === 'arrowup' || k === 'w') { cam.y -= step; clampCam(); }
      else if (k === 'arrowdown' || k === 's') { cam.y += step; clampCam(); }
    });
    if (document.fonts) document.fonts.ready.then(() => Scene.invalidate());
  };
})(window.KS);
