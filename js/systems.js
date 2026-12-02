'use strict';
/* =========================================================
   KOS UNIVERSITAS INDONESIA — sistem lanjutan
   Warung bisnis, reputasi 0–100, perabot Lv1–5, fasilitas berlevel & bisa rusak,
   iklan, sifat ganda, aksi penghuni, event kartu bertimer, kos saingan,
   investasi, notifikasi & tips. Angka ada di config.js (window.CFG).
   ========================================================= */
(function (D, C) {
  const G = window.G;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const chance = p => Math.random() < p;
  const first = n => n.split(' ')[0];
  const S = () => G.S;
  const day = () => G.day();

  /* ================= PERLUASAN DATA ================= */
  Object.assign(D.FACILITIES, C.facility.extra);
  delete D.FACILITIES.warung;                      // warung sekarang bisnis milik pemain (panel Warung)
  Object.assign(D.STAFF, C.staffExtra);
  D.STAFF.admin.name = 'Penjaga Kos'; D.STAFF.admin.desc = 'Menagih sewa (atur mode) dan rawat kamar ringan.';
  D.STAFF.cleaner.name = 'Tim Cleaning'; D.STAFF.cleaner.desc = 'Jaga kebersihan 8 kamar/hari, betulin kerusakan kecil.';
  D.STAFF.satpam.name = 'Tim Security'; D.STAFF.satpam.desc = 'Jaga gerbang & patroli malam. Keamanan naik.';
  D.TRAITS.jorok = { name: 'Jorok', desc: 'Kamarnya cepat kotor, kebersihan kos ikut turun.' };
  D.TRAITS.royal = { name: 'Royal belanja', desc: 'Belanja banyak di warung, kadang kasih bonus.' };
  D.TRAITS.rajin = { name: 'Rajin', desc: 'Bayar tepat waktu, ikut jaga kebersihan.' };
  [
    { id: 'wfh', name: 'Pekerja WFH', budget: [1500e3, 3000e3], prefs: ['wifi', 'ac', 'meja', 'kulkas'], w: 2, level: 2, love: ['kopi', 'tanaman'], like: ['martabak', 'kuecubit'], hate: ['esteh'] },
    { id: 'pns', name: 'PNS', budget: [1300e3, 2400e3], prefs: ['parkir', 'kmdalam', 'aman'], w: 1.5, level: 3, love: ['nasipadang', 'martabak'], like: ['kopi', 'belimbing'], hate: ['buku'] },
    { id: 'sosmed', name: 'Anak Sosmed', budget: [1400e3, 3200e3], prefs: ['estetik', 'wifi', 'ac', 'tv'], w: 1.5, level: 3, love: ['kopi', 'kuecubit'], like: ['tanaman', 'martabak'], hate: ['gorengan'] },
    { id: 'fresh', name: 'Fresh Graduate', budget: [1000e3, 1900e3], prefs: ['wifi', 'murah', 'laundry'], w: 2, level: 1, love: ['nasipadang', 'kopi'], like: ['gorengan', 'esteh'], hate: ['tanaman'] },
  ].forEach(j => { if (!D.JOBS.some(x => x.id === j.id)) D.JOBS.push(j); });
  D.KOS_NAMES = D.KOS_NAMES.filter(n => !C.rivals.list.some(r => r.name === n));
  D.MISSIONS.splice(2, 0,
    { id: 't1', name: 'Buka warung', desc: 'Bangun warung kelontong (menu Warung).', reward: 2e6, xp: 50, check: g => [g.S.warung && g.S.warung.tier ? 1 : 0, 1] },
    { id: 't2', name: 'Isi stok warung', desc: 'Belanja stok warung 30 barang.', reward: 1e6, xp: 40, check: g => [g.S.stats.restock || 0, 30] },
    { id: 't3', name: 'Pasang iklan', desc: 'Pasang 1 iklan di menu Calon.', reward: 1e6, xp: 40, check: g => [g.S.stats.ads || 0, 1] },
    { id: 't4', name: 'Kasur Lv 2', desc: 'Upgrade kasur di satu kamar ke Lv 2.', reward: 1.5e6, xp: 50, check: g => [g.roomList().some(r => G.furnLv(r, 'kasur') >= 2) ? 1 : 0, 1] },
    { id: 't5', name: 'Isi 3 kamar', desc: 'Punya 3 penghuni.', reward: 1.5e6, xp: 50, check: g => [g.tenantCount(), 3] },
  );

  /* ================= MIGRASI SAVE (v3 → v4) ================= */
  G.hooks.load.push(s => {
    s.stats = s.stats || {};
    s.warung = s.warung || { tier: 0, stock: {}, price: {}, auto: {}, reports: [], month: { omzet: 0, laba: 0, buyers: 0 } };
    if (s.facilities.warung) {           // save lama: fasilitas Warmindo → warung tier 1 gratis
      delete s.facilities.warung;
      if (!s.warung.tier) { s.warung.tier = 1; initTier(s, 1); C.warung.items.filter(i => i.tier === 1).forEach(i => { s.warung.stock[i.id] = 20; }); }
    }
    s.facLv = s.facLv || {}; s.facCond = s.facCond || {};
    Object.keys(s.facilities).forEach(k => { if (!D.FACILITIES[k]) { delete s.facilities[k]; return; } s.facLv[k] = s.facLv[k] || 1; if (s.facCond[k] == null) s.facCond[k] = 100; });
    s.ads = s.ads || {}; s.reg = s.reg || { open: true, minBudget: 0 };
    s.repLog = s.repLog || [];
    if (s.repLast == null) s.repLast = clamp((s.rep - 1) * 25, 0, 100);
    s.inv2 = s.inv2 || { emas: { units: 0, cost: 0, price: C.invest.emas.start, hist: [C.invest.emas.start] }, kripto: { units: 0, cost: 0, price: C.invest.kripto.start, hist: [C.invest.kripto.start] } };
    s.tx = s.tx || [];
    s.rivals = s.rivals || C.rivals.list.map(r => ({ id: r.id, name: r.name, rooms: r.rooms, rent: r.rent, rep: r.rep, fac: r.fac.slice(), roof: r.roof, slot: r.slot, occ: Math.round(r.rooms * 0.75), promoUntil: 0, cash: r.rooms * r.rent * 4 }));
    s.staffMode = s.staffMode || { admin: 'auto' };
    if (s.staff.warung == null) s.staff.warung = 0;
    s.banners = s.banners || []; s.tipsDone = s.tipsDone || {};
    Object.values(s.rooms).forEach(r => { r.lv = r.lv || {}; Object.keys(r.ups).forEach(k => { if (r.ups[k]) r.lv[k] = r.lv[k] || 1; }); });
    Object.values(s.tenants).concat(s.applicants).forEach(t => { if (t.trait2 === undefined) t.trait2 = null; });
    // nama kos pemain tidak boleh sama dengan kos saingan
    const used = new Set(s.buildings.map(b => b.name));
    s.buildings.forEach((b, i) => { if (i > 0 && C.rivals.list.some(r => r.name === b.name)) { const n = D.KOS_NAMES.find(x => !used.has(x)) || ('Kos ' + (i + 1)); used.add(n); b.name = n; } });
    if (s.warung.tier) D.STAFF.warung.salary = C.warung.tiers[s.warung.tier].keeperSalary;
    s.v = Math.max(s.v || 0, 4);
  });

  /* ================= REPUTASI 0–100 ================= */
  G.rep100 = () => clamp((S().rep - 1) * 25, 0, 100);
  G.stars = () => G.rep100() / 20;
  function repChange(pts, reason) {
    if (!pts) return;
    const s = S(); s.rep = 1 + clamp(G.rep100() + pts, 0, 100) / 25;
    s.repLog.push({ d: day(), v: Math.round(pts * 100) / 100, r: reason });
    if (s.repLog.length > 500) s.repLog.splice(0, s.repLog.length - 500);
  }
  G.repChange = repChange;
  G.repWeek = () => {
    const d0 = day() - 7, agg = {};
    S().repLog.filter(e => e.d > d0).forEach(e => { agg[e.r] = (agg[e.r] || 0) + e.v; });
    return Object.entries(agg).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  };
  function repDaily() {
    const s = S(), R = C.rep;
    const diff = G.rep100() - s.repLast;          // perubahan dari kepuasan & keputusan event sejak kemarin
    if (Math.abs(diff) >= 0.05) s.repLog.push({ d: day(), v: Math.round(diff * 100) / 100, r: 'Kepuasan penghuni & kejadian' });
    const rooms = G.roomList().filter(r => r.status !== 'gudang');
    if (rooms.length) {
      const cl = G.avgClean();
      if (cl >= R.clean.good) repChange(R.clean.plus, 'Kos bersih'); else if (cl < R.clean.bad) repChange(-R.clean.minus, 'Kos kotor');
      const broken = rooms.filter(r => r.broken).length; if (broken) repChange(R.broken * broken, 'Kerusakan dibiarkan');
      const occ = rooms.filter(r => r.tenant);
      if (occ.length) {
        const ratio = occ.reduce((a, r) => a + r.rent / Math.max(1, G.marketRent(r)), 0) / occ.length;
        if (ratio > 1.1) repChange(R.priceOver, 'Sewa di atas harga pasar'); else if (ratio <= 1) repChange(R.priceFair, 'Harga sewa wajar');
        const hap = G.tenantList().reduce((a, t) => a + t.sat, 0) / G.tenantCount();
        if (hap >= R.happy.good) repChange(R.happy.plus, 'Penghuni senang'); else if (hap < R.happy.bad) repChange(-R.happy.minus, 'Penghuni kecewa');
      }
    }
    const working = Object.keys(s.facilities).filter(k => !G.facBroken(k)).length;
    if (working) repChange(R.facilities * working, 'Fasilitas bersama');
    const brokenFac = Object.keys(s.facilities).filter(k => G.facBroken(k)).length;
    if (brokenFac) repChange(-0.3 * brokenFac, 'Fasilitas rusak');
    if (s.warung.tier) repChange(R.warungTier * s.warung.tier, 'Warung lengkap');
    s.repLast = G.rep100();
  }

  /* ================= PERABOT Lv1–5 ================= */
  G.furnLv = (r, k) => (r.ups && r.ups[k] ? (r.lv && r.lv[k]) || 1 : 0);
  G.furnCost = (k, lv) => Math.round(D.UPGRADES[k].cost * Math.pow(C.furniture.costMult, lv - 1)); // biaya untuk mencapai lv
  G.furnRent = (k, lv) => lv ? Math.round(D.UPGRADES[k].rent * (1 + C.furniture.rentPerLv * (lv - 1))) : 0;
  G.furnHappy = lv => lv ? Math.round(C.furniture.happyPerLv * (lv - 1) * 10) / 10 + 2 : 0;
  G.upgradeFurn = (roomId, k, toMax) => {
    const r = S().rooms[roomId]; if (!r) return;
    const lv = G.furnLv(r, k);
    if (lv === 0) { G.install(roomId, k); return; }
    let target = toMax ? C.furniture.maxLv : lv + 1, cost = 0;
    for (let l = lv + 1; l <= target; l++) cost += G.furnCost(k, l);
    if (target <= lv) return;
    if (!G.spend(cost, 'upgrade')) return;
    r.lv[k] = target; S().stats.upgrades++; G.addXp(5 * (target - lv));
    const tn = G.tenantOf(r); if (tn) tn.sat = clamp(tn.sat + 3 * (target - lv), 0, 100);
    tx(`${D.UPGRADES[k].name} Lv${target} (${r.num})`, -cost);
    G.toast(`${D.UPGRADES[k].name} kamar ${r.num} naik ke Lv ${target}.`, D.UPGRADES[k].icon, 'good'); G.sfx('build'); G.emit('change');
  };
  G.furnMaxCost = (r, k) => { let c = 0; for (let l = Math.max(1, G.furnLv(r, k)) + 1; l <= C.furniture.maxLv; l++) c += G.furnCost(k, l); return c; };
  G.toGudang = roomId => { const r = S().rooms[roomId]; if (!r || r.tenant || r.status !== 'kosong' || G.jobFor(roomId)) return; r.status = 'gudang'; G.toast(`Kamar ${r.num} dijadikan gudang. Tagihan listriknya hilang.`, 'door'); G.emit('change'); };

  /* ================= FASILITAS: LEVEL & KERUSAKAN ================= */
  G.facLv = k => (S().facilities[k] ? S().facLv[k] || 1 : 0);
  G.facCond = k => (S().facCond[k] == null ? 100 : S().facCond[k]);
  G.facBroken = k => !!S().facilities[k] && G.facCond(k) < C.facility.brokenBelow;
  G.facUpgradeCost = k => Math.round(D.FACILITIES[k].cost * Math.pow(C.facility.upgradeMult, G.facLv(k)));
  G.facRepairCost = k => Math.round(D.FACILITIES[k].cost * C.facility.repairCostPct * (G.facLv(k) || 1));
  const baseBuyFac = G.buyFacility;
  G.buyFacility = (k, quiet) => {
    const f = D.FACILITIES[k]; if (!f) return false;
    if (f.minFloors && G.maxFloors() < f.minFloors) { G.toast(`${f.name} butuh kos minimal ${f.minFloors} lantai.`, 'lock', 'bad'); return false; }
    const ok = baseBuyFac(k, quiet);
    if (ok) { S().facLv[k] = 1; S().facCond[k] = 100; tx(`Bangun ${f.name}`, -f.cost); }
    return ok;
  };
  G.upgradeFac = k => {
    const f = D.FACILITIES[k], lv = G.facLv(k); if (!lv || lv >= C.facility.maxLv) return;
    const cost = G.facUpgradeCost(k); if (!G.spend(cost, 'fasilitas')) return;
    S().facLv[k] = lv + 1; S().facCond[k] = 100; G.addXp(20); tx(`${f.name} Lv${lv + 1}`, -cost);
    G.toast(`${f.name} naik ke Lv ${lv + 1}!`, f.icon, 'good'); G.sfx('level'); G.emit('change');
  };
  G.repairFac = k => { const cost = G.facRepairCost(k); if (!G.spend(cost, 'perbaikan')) return; S().facCond[k] = 100; tx(`Rawat ${D.FACILITIES[k].name}`, -cost); G.toast(`${D.FACILITIES[k].name} sudah dirawat.`, 'wrench', 'good'); G.emit('change'); };
  // harga pasar: tambah efek level perabot, level fasilitas, fasilitas rusak, lift
  const baseMarket = G.marketRent;
  G.marketRent = r => {
    let v = baseMarket(r), extra = 0;
    const s = S();
    for (const k in r.ups) if (r.ups[k]) extra += D.UPGRADES[k].rent * C.furniture.rentPerLv * (G.furnLv(r, k) - 1);
    for (const k in s.facilities) { const f = D.FACILITIES[k]; if (!f) continue; if (G.facBroken(k)) extra -= f.rent; else extra += f.rent * C.facility.effectPerLv * (G.facLv(k) - 1); }
    v += extra * G.roomLot(r).mult;
    if (s.facilities.lift && !G.facBroken('lift')) v *= 1 + (D.FACILITIES.lift.rentPct || 0) * G.facLv('lift');
    return v;
  };

  /* ================= KEAMANAN ================= */
  G.security = () => {
    const s = S(), K = C.security;
    const v = K.base + (s.facilities.cctv && !G.facBroken('cctv') ? K.cctv : 0) + (s.facilities.parkir ? K.parkir : 0) + Math.min(3, s.staff.satpam) * K.satpamEach + Math.max(0, G.roomCount() - 10) * K.perRoomOver10;
    return Math.round(clamp(v, 5, 99));
  };
  G.theftChance = () => clamp((100 - G.security()) / 100 * C.security.theftMonthlyMax, 0.01, C.security.theftMonthlyMax);

  /* ================= WARUNG ================= */
  function initTier(s, t) {
    C.warung.items.filter(i => i.tier <= t).forEach(i => {
      if (s.warung.price[i.id] == null) s.warung.price[i.id] = i.ref;
      if (s.warung.stock[i.id] == null) s.warung.stock[i.id] = 0;
      if (!s.warung.auto[i.id]) s.warung.auto[i.id] = { min: C.warung.autoDefault.min, max: C.warung.autoDefault.max, on: true };
    });
  }
  G.wTier = () => (S().warung ? S().warung.tier : 0);
  G.wTierDef = t => C.warung.tiers[t == null ? G.wTier() : t];
  G.wItems = () => C.warung.items.filter(i => i.tier <= G.wTier());
  G.wItem = id => C.warung.items.find(i => i.id === id);
  G.wStockTotal = () => Object.values(S().warung.stock).reduce((a, b) => a + b, 0);
  G.wBuyCost = (id, n) => Math.round(G.wItem(id).cost * G.wTierDef().buyDisc * n);
  G.wUpgradeCheck = () => {
    const t = G.wTier() + 1, T = C.warung.tiers[t]; if (!T) return { max: true };
    const lv = S().level >= T.minLevel, rep = G.rep100() >= T.minRep, money = S().money >= T.cost;
    return { t, T, lv, rep, money, ok: lv && rep && money, newItems: C.warung.items.filter(i => i.tier === t) };
  };
  G.wUpgrade = () => {
    const c = G.wUpgradeCheck(); if (c.max) return;
    if (!c.lv) { G.toast(`Butuh Level ${c.T.minLevel}.`, 'lock', 'bad'); return; }
    if (!c.rep) { G.toast(`Butuh reputasi ${c.T.minRep}.`, 'star', 'bad'); return; }
    if (!G.spend(c.T.cost, 'bangunan')) return;
    const s = S(); s.warung.tier = c.t; initTier(s, c.t); D.STAFF.warung.salary = c.T.keeperSalary;
    G.addXp(40 + c.t * 20); tx(`Warung → ${c.T.name}`, -c.T.cost);
    G.toast(`${c.T.name} resmi buka! Barang baru: ${c.newItems.map(i => i.name).join(', ')}.`, 'stall', 'good'); G.sfx('level');
    G.postChat(null, `${c.T.name} sudah buka di samping kos. Cek barang-barangnya ya!`);
    G.emit('change');
  };
  G.wBuy = (id, n) => {
    const s = S(), cap = G.wTierDef().capacity, free = cap - G.wStockTotal();
    n = Math.min(n, free); if (n <= 0) { G.toast('Gudang warung penuh.', 'warn', 'bad'); return 0; }
    const cost = G.wBuyCost(id, n); if (!G.spend(cost, 'stok warung')) return 0;
    s.warung.stock[id] = (s.warung.stock[id] || 0) + n; s.stats.restock = (s.stats.restock || 0) + n;
    G.sfx('coin'); G.emit('change'); return n;
  };
  G.wSetPrice = (id, p) => { S().warung.price[id] = Math.max(100, Math.round(p / 100) * 100); G.emit('change'); };
  G.wSetAuto = (id, min, max) => { const a = S().warung.auto[id]; a.min = Math.max(0, min); a.max = Math.max(a.min + 1, max); G.emit('change'); };
  G.wRate = id => { const rs = S().warung.reports.slice(-7); if (!rs.length) return 0; return rs.reduce((a, r) => a + ((r.sold && r.sold[id]) || 0), 0) / rs.length; };
  G.wPlan = () => G.wItems().map(i => { const a = S().warung.auto[i.id], st = S().warung.stock[i.id] || 0; return a && a.on && st < a.min ? { id: i.id, n: a.max - st } : null; }).filter(Boolean);
  function warungMorning() {
    const s = S(); if (!s.warung.tier || !s.staff.warung) return;
    let spent = 0, items = 0;
    G.wPlan().forEach(p => { const before = s.money; const got = G.wBuy(p.id, p.n); if (got) { spent += before - s.money; items += got; } });
    if (items) { G.log(`Penjaga warung belanja ${items} barang (${D.rp(spent)}).`, 'bag'); tx('Restock warung otomatis', -spent); }
  }
  function warungSales() {
    const s = S(), W = s.warung, T = G.wTierDef(); if (!W.tier) return;
    const hours = (T.open[1] - T.open[0]) / 16, items = G.wItems();
    const sold = {}, missed = {}; let omzet = 0, cogs = 0, buyers = 0, angry = 0;
    const sell = (it, isTenant, tn) => {
      const price = W.price[it.id], ratio = price / it.ref;
      const pf = clamp(1 - (ratio - 1) * C.warung.priceSensitivity, 0, 1.25);
      if (!chance(pf)) { if (isTenant && ratio > C.warung.angryRatio) angry++; return false; }
      if ((W.stock[it.id] || 0) <= 0) { missed[it.id] = (missed[it.id] || 0) + 1; return false; }
      W.stock[it.id]--; sold[it.id] = (sold[it.id] || 0) + 1; omzet += price; cogs += it.cost * T.buyDisc; return true;
    };
    G.tenantList().forEach(tn => {
      const royal = G.hasTrait(tn, 'royal') ? C.warung.royalMult : 1; let bought = false;
      items.forEach(it => { if (chance(Math.min(0.95, it.need * royal * hours * (C.warung.demandMult || 1)))) bought = sell(it, true, tn) || bought; });
      if (bought) buyers++;
    });
    const walk = Math.round(T.walkIns * C.rep.applicantMult(G.rep100()) * hours * rnd(0.7, 1.3));
    for (let i = 0; i < walk; i++) { let b = false; for (let k = 0; k < 2; k++) { const it = pick(items); b = sell(it, false) || b; } if (b) buyers++; }
    if (angry > 2) { G.tenantList().forEach(t => { t.sat = clamp(t.sat - 0.6, 0, 100); }); repChange(-0.2, 'Harga warung kemahalan'); }
    const top = Object.entries(sold).sort((a, b) => b[1] - a[1])[0];
    const rep = { d: day(), omzet, cogs: Math.round(cogs), laba: Math.round(omzet - cogs), buyers, sold, top: top ? top[0] : null, habis: Object.keys(missed), angry };
    W.reports.push(rep); if (W.reports.length > 30) W.reports.shift();
    W.month.omzet += omzet; W.month.laba += rep.laba; W.month.buyers += buyers;
    if (omzet) G.earn(omzet, 'warung');
    if (rep.habis.length) G.log(`Warung: ${rep.habis.map(id => G.wItem(id).name).join(', ')} habis — pembeli kecewa.`, 'warn');
  }

  /* ================= IKLAN & PENDAFTARAN ================= */
  G.adActive = k => { const a = S().ads[k]; return a === true || (a && a > S().t); };
  G.adDaysLeft = k => { const a = S().ads[k]; return a === true ? Infinity : a ? Math.max(0, Math.ceil((a - S().t) / 1440)) : 0; };
  G.adMult = () => Math.round(C.rep.applicantMult(G.rep100()) * 100) / 100;
  G.buyAd = k => {
    const A = C.ads[k]; if (!A || (A.permanent && S().ads[k])) return;
    if (!G.spend(A.cost, 'promosi')) return;
    S().ads[k] = A.permanent ? true : Math.max(S().t, S().ads[k] || 0) + A.days * 1440;
    S().stats.ads = (S().stats.ads || 0) + 1; tx(`Iklan: ${A.name}`, -A.cost);
    G.toast(`${A.name} terpasang${A.permanent ? ' permanen' : ` ${A.days} hari`}.`, 'tag', 'good'); G.sfx('coin'); G.emit('change');
  };
  function adSpawn(h) {
    const s = S(); if (h < 7 || h > 21 || !s.reg.open) return;
    let rate = 0; const seg = {}; let rich = false;
    for (const k in C.ads) if (G.adActive(k)) { rate += C.ads[k].rate; Object.entries(C.ads[k].seg).forEach(([j, m]) => { seg[j] = (seg[j] || 1) * m; }); if (C.ads[k].budgetMult) rich = true; }
    if (!rate) return;
    rate *= C.rep.applicantMult(G.rep100()) * (G.emptyRooms().length ? 1 : C.fullApplicantMult);
    if (rivalPressure()) rate *= 0.7;
    if (!chance(rate)) return;
    const jobs = D.JOBS.filter(j => (j.level || 1) <= s.level), w = jobs.map(j => j.w * (seg[j.id] || 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), job = jobs[0];
    for (let i = 0; i < jobs.length; i++) { r -= w[i]; if (r <= 0) { job = jobs[i]; break; } }
    G.spawnApplicant(job, rich);
  }
  function applicantFilter() {
    const s = S();
    s.applicants.forEach(a => { if (a.trait2 === undefined) { const pool = Object.keys(D.TRAITS).filter(k => k !== a.trait); a.trait2 = chance(0.45) ? pick(pool) : null; } });
    if (!s.reg.open) { s.applicants = []; return; }
    if (s.reg.minBudget) { const n = s.applicants.length; s.applicants = s.applicants.filter(a => a.budget >= s.reg.minBudget); s.stats.autoRejected = (s.stats.autoRejected || 0) + (n - s.applicants.length); }
  }

  /* ================= PENGHUNI: SIFAT & AKSI ================= */
  G.hasTrait = (t, k) => t && (t.trait === k || t.trait2 === k || t._trait === k);
  G.payStatus = t => (t.late ? 'Nunggak' : 'Lancar');
  G.debtors = () => G.tenantList().filter(t => t.late);
  G.tegur = tid => {
    const t = S().tenants[tid]; if (!t) return null;
    t.sat = clamp(t.sat - 6, 0, 100);
    let line = 'Iya, iya... maaf.';
    if (t.trait === 'berisik') { t._trait = 'berisik'; t.trait = null; t._until = day() + 10; line = 'Oke, aku kecilin suaranya. Maaf ganggu.'; }
    else if (G.hasTrait(t, 'jorok')) { const r = G.roomOf(t); if (r) r.clean = Math.min(100, r.clean + 20); line = 'Iya, nanti aku beresin kamarnya.'; }
    else if (t.late) line = 'Aku usahain bayar secepatnya ya.';
    G.emit('change'); return { line, effect: 'Happiness −6' };
  };
  G.collect = tid => {
    const t = S().tenants[tid]; if (!t || !t.late) return null;
    if (chance(0.7 + G.hearts(t) * 0.03)) { G.payRent(t); t.sat = clamp(t.sat - 5, 0, 100); return { ok: true, line: 'Iya, ini aku transfer sekarang.' }; }
    t.sat = clamp(t.sat - 8, 0, 100); t.late.grace = day() + 2; return { ok: false, line: 'Dua hari lagi ya, beneran.' };
  };
  G.moveTenant = (tid, roomId) => {
    const s = S(), t = s.tenants[tid], to = s.rooms[roomId], from = t && G.roomOf(t);
    if (!t || !to || to.tenant || to.status !== 'kosong' || G.jobFor(roomId)) return false;
    from.tenant = null; to.tenant = t.id; t.room = to.id;
    t.sat = clamp(t.sat + (G.marketRent(to) > G.marketRent(from) ? 6 : -2), 0, 100);
    G.toast(`${first(t.name)} pindah ke kamar ${to.num}. Sewa sekarang ${D.rp(to.rent)}.`, 'key', 'good'); G.emit('change'); return true;
  };
  function traitDaily() {
    const s = S(), d = day();
    G.tenantList().forEach(t => {
      const r = G.roomOf(t); if (!r) return;
      if (G.hasTrait(t, 'jorok')) r.clean = clamp(r.clean - 5, 0, 100);
      if (G.hasTrait(t, 'rajin')) r.clean = clamp(r.clean + 2, 0, 100);
      if (t.trait2 === 'telat' && !t.late && t.due === d && chance(0.35)) t.late = { since: d, grace: d + 3 };
      if (t._until && d >= t._until) { t.trait = t._trait; delete t._trait; delete t._until; }
      // perabot berlevel bikin betah
      let bonus = 0; for (const k in r.ups) if (r.ups[k]) bonus += C.furniture.happyPerLv * (G.furnLv(r, k) - 1);
      if (s.warung.tier) bonus += C.warung.satBonusPerTier * s.warung.tier * 0.3;
      Object.keys(s.facilities).forEach(k => { if (G.facBroken(k)) bonus -= 1.2; });
      t.sat = clamp(t.sat + bonus * 0.25, 0, 100);
    });
    G.addXp(Math.floor(G.tenantCount() / 3));
  }

  /* ================= FASILITAS: RUSAK BULANAN ================= */
  function facMonthly() {
    const s = S();
    Object.keys(s.facilities).forEach(k => {
      const dec = C.facility.decayPerMonth * rnd(0.6, 1.4) * (s.staff.cleaner ? 0.75 : 1);
      const before = G.facCond(k); s.facCond[k] = clamp(before - dec, 0, 100);
      if (before >= C.facility.brokenBelow && s.facCond[k] < C.facility.brokenBelow) {
        G.toast(`${D.FACILITIES[k].name} rusak! Efeknya hilang sampai dirawat.`, 'wrench', 'bad');
        G.banner(`${D.FACILITIES[k].name} rusak. Buka Bangun → Rawat.`, 'wrench', 'bad');
      }
    });
  }

  /* ================= EVENT KARTU: NANTI DULU + TIMER ================= */
  G.pending = [];
  const defaultIdx = ev => { let i = ev.choices.length - 1; for (let k = ev.choices.length - 1; k >= 0; k--) { if (!ev.choices[k].cost && !ev.choices[k].danger) { i = k; break; } } return i; };
  G.eventDefault = ev => (ev && ev.choices ? defaultIdx(ev) : 0);
  G.deferEvent = () => {
    const ev = G.queue[0]; if (!ev || ev.type !== 'event') return;
    G.queue.shift(); ev.deadline = S().t + C.events.deferHours * 60; ev.def = defaultIdx(ev); G.pending.push(ev); G.emit('change');
  };
  G.openPending = i => { const ev = G.pending.splice(i, 1)[0]; if (ev) { G.queue.unshift(ev); G.emit('change'); } };
  function pendingTick() {
    const t = S().t;
    G.pending.slice().forEach(ev => {
      if (ev.deadline > t) return;
      G.pending.splice(G.pending.indexOf(ev), 1);
      if (ev.valid && !ev.valid()) return;
      const c = ev.choices[ev.def]; if (c.cost && S().money < c.cost) return;
      c.fn(); G.toast(`Waktu habis untuk "${ev.title}": otomatis memilih "${c.label.replace(/^["“]|["”]$/g, '')}".`, 'clock', 'bad');
    });
  }

  /* ---------- event tambahan ---------- */
  const bump = (t, v) => { if (S().tenants[t.id]) t.sat = clamp(t.sat + v, 0, 100); };
  const fp = (t, v) => { if (S().tenants[t.id]) t.fp = clamp((t.fp || 0) + v, 0, 1000); };
  const alive = t => () => !!S().tenants[t.id];
  function extraEvent() {
    const s = S(), tns = G.tenantList(); if (!tns.length) return;
    const A = pick(tns), r = G.roomOf(A), pool = [];
    const ev = (w, f) => pool.push([w, f]);
    ev(G.hasTrait(A, 'berisik') || ['sosmed', 'kreatif'].includes(A.job) ? 3 : 0.6, () => ({ who: A.id, name: A.name, title: 'Konten prank kebablasan', valid: alive(A), text: `Video prank ${first(A.name)} pura-pura kesurupan di lorong kos viral. Komentarnya: "kos horor, jangan ngekos di sini".`, choices: [
      { label: 'Minta take down & tegur', hint: 'Reputasi −2 · happiness dia −5', fn: () => { repChange(-2, 'Konten prank'); bump(A, -5); } },
      { label: 'Bikin video klarifikasi bareng', cost: 500e3, hint: 'Rp500rb · reputasi +1 · keakraban +20', fn: () => { G.pay(500e3, 'promosi'); repChange(1, 'Klarifikasi kreatif'); fp(A, 20); } },
      { label: 'Biarin aja', hint: 'Reputasi −6', fn: () => repChange(-6, 'Konten prank dibiarkan') },
    ] }));
    ev(2, () => ({ who: A.id, name: A.name, title: 'Minta ditraktir', valid: alive(A), text: 'Hari ini aku ultah loh (katanya). Traktir dong, Bu/Pak kos! Martabak juga boleh.', choices: [
      { label: 'Traktir martabak', cost: 300e3, hint: 'Rp300rb · keakraban +60 · happiness +8', fn: () => { G.pay(300e3, 'hadiah'); fp(A, 60); bump(A, 8); } },
      { label: 'Ucapin selamat aja', hint: 'Keakraban +10', fn: () => fp(A, 10) },
      { label: '"Kayaknya bukan hari ini deh"', hint: 'Happiness −5', fn: () => bump(A, -5) },
    ] }));
    ev(1.8, () => ({ who: A.id, name: A.name, title: 'HP satu-satunya rusak', valid: alive(A), text: `HP-ku jatuh, layarnya pecah total. Uang bulan ini kepakai buat servis. Boleh minta keringanan sewa ${D.rp(r.rent)}?`, choices: [
      { label: 'Diskon 50% bulan ini', cost: Math.round(r.rent / 2), hint: `${D.rp(r.rent / 2)} · happiness +12 · keakraban +40`, fn: () => { G.pay(Math.round(r.rent / 2), 'lainnya'); bump(A, 12); fp(A, 40); } },
      { label: 'Boleh telat 7 hari', hint: 'Status jadi Nunggak · happiness +5', fn: () => { A.late = { since: day(), grace: day() + 7 }; bump(A, 5); } },
      { label: 'Tetap bayar penuh', hint: 'Happiness −10', fn: () => bump(A, -10) },
    ] }));
    ev(1.5, () => ({ npc: 'pln', name: 'Petugas PDAM', title: 'Air mati', text: 'Pipa utama di Jalan Kukusan bocor. Air mati sampai besok sore.', choices: [
      { label: 'Pesan truk air', cost: 1e6, hint: 'Rp1jt · penghuni aman', fn: () => G.pay(1e6, 'lainnya') },
      { label: 'Tunggu saja', hint: 'Happiness semua −8 · reputasi −2', fn: () => { tns.forEach(t => bump(t, -8)); repChange(-2, 'Air mati dibiarkan'); } },
    ] }));
    ev(1.2, () => {
      const good = G.avgClean() > 70 && (s.facilities.mushola || s.facilities.cctv);
      return { npc: 'rt', name: `Orang tua ${first(A.name)}`, title: 'Ortu datang sidak', valid: alive(A), text: `Orang tua ${first(A.name)} datang dari ${A.from || 'kampung'} tanpa kabar. Mereka mau lihat langsung kondisi kos anaknya.`, choices: [
        { label: 'Sambut & keliling fasilitas', cost: 200e3, hint: good ? 'Rp200rb · reputasi +3 · happiness +6 (kos bersih & aman)' : 'Rp200rb · kos kurang bersih/aman: reputasi −1', fn: () => { G.pay(200e3, 'lainnya'); if (good) { repChange(3, 'Ortu puas'); bump(A, 6); } else repChange(-1, 'Ortu kurang puas'); } },
        { label: 'Biarkan anaknya yang antar', hint: good ? 'Reputasi +1' : 'Reputasi −2', fn: () => repChange(good ? 1 : -2, good ? 'Ortu puas' : 'Ortu kurang puas') },
      ] };
    });
    const empty = G.emptyRooms().filter(x => G.marketRent(x) > G.marketRent(r));
    if (empty.length) ev(1.4, () => { const to = empty.sort((a, b) => G.marketRent(b) - G.marketRent(a))[0]; return { who: A.id, name: A.name, title: 'Minta pindah kamar', valid: () => alive(A)() && !to.tenant, text: `Kamar ${to.num} kosong kan? Aku mau pindah ke sana, kamarnya lebih enak.`, choices: [
      { label: `Pindahkan ke ${to.num}`, hint: `Sewa jadi ${D.rp(to.rent)} · happiness +6`, fn: () => G.moveTenant(A.id, to.id) },
      { label: 'Tolak halus', hint: 'Happiness −4', fn: () => bump(A, -4) },
    ] }; });
    if (s.facilities.dapur) ev(1, () => ({ npc: 'owner', name: s.owner, title: 'Bau gas di dapur', text: 'Selang regulator di dapur bersama bocor. Bau gas sampai lorong.', choices: [
      { label: 'Ganti selang & regulator', cost: 800e3, hint: 'Rp800rb · aman', fn: () => G.pay(800e3, 'perbaikan') },
      { label: 'Tutup dapur sementara', hint: 'Kondisi Dapur −40 · happiness semua −3', fn: () => { s.facCond.dapur = clamp(G.facCond('dapur') - 40, 0, 100); tns.forEach(t => bump(t, -3)); } },
    ] }));
    if (!s.facilities.parkir) ev(1.2, () => ({ npc: 'rt', name: 'Tetangga', title: 'Motor menghalangi jalan', text: 'Motor anak kos parkir di depan rumah saya. Mobil saya nggak bisa keluar!', choices: [
      { label: 'Sewa lahan parkir sementara', cost: 1e6, hint: 'Rp1jt · reputasi +2', fn: () => { G.pay(1e6, 'lainnya'); repChange(2, 'Tanggap keluhan tetangga'); } },
      { label: 'Minta maaf', hint: 'Reputasi −3', fn: () => repChange(-3, 'Keluhan tetangga') },
    ] }));
    const jorok = tns.filter(t => G.hasTrait(t, 'jorok'));
    if (jorok.length) { const J = pick(jorok); ev(2.2, () => ({ npc: 'owner', name: s.owner, title: 'Bau dari kamar sebelah', valid: alive(J), text: `Penghuni lain protes: kamar ${G.roomOf(J).num} (${first(J.name)}) bau sampah dan ada semut sampai lorong.`, choices: [
      { label: `Tegur ${first(J.name)}`, hint: 'Kebersihan kamarnya +20 · happiness dia −6', fn: () => G.tegur(J.id) },
      { label: 'Panggil cleaning', cost: 150e3, hint: 'Rp150rb · kamar bersih', fn: () => { G.pay(150e3, 'kebersihan'); G.roomOf(J).clean = 100; } },
      { label: 'Biarin', hint: 'Kebersihan semua −10 · happiness lain −4', fn: () => { G.roomList().forEach(x => { if (x.status !== 'gudang') x.clean = clamp(x.clean - 10, 0, 100); }); tns.forEach(t => { if (t !== J) bump(t, -4); }); } },
    ] })); }
    const royal = tns.filter(t => G.hasTrait(t, 'royal'));
    if (royal.length && s.warung.tier) { const Rr = pick(royal); ev(1.5, () => ({ who: Rr.id, name: Rr.name, title: 'Borong di warung', valid: alive(Rr), text: 'Aku mau borong mie sama kopi buat acara himpunan. Ada harga grosir nggak?', choices: [
      { label: 'Kasih harga grosir', hint: '+Rp450rb omzet · keakraban +30', fn: () => { G.earn(450e3, 'warung'); fp(Rr, 30); } },
      { label: 'Harga normal', hint: '+Rp600rb omzet · happiness −3', fn: () => { G.earn(600e3, 'warung'); bump(Rr, -3); } },
    ] })); }
    const chosen = (() => { const t = pool.reduce((a, p) => a + p[0], 0); let x = Math.random() * t; for (const p of pool) { x -= p[0]; if (x <= 0) return p[1]; } return pool[0][1]; })()();
    chosen.type = 'event'; G.queue.push(chosen); G.emit('change');
  }

  /* ================= KOS SAINGAN ================= */
  G.rivals = () => S().rivals || [];
  const rivalPressure = () => G.rivals().some(r => r.promoUntil > S().t) || (S().rivalPressureUntil || 0) > S().t;
  G.rivalPressure = rivalPressure;
  const baseAccept = G.acceptChance;
  G.acceptChance = (a, r) => {
    let c = baseAccept(a, r);
    if ((S().promoFirstUntil || 0) > S().t) c += 0.15;
    if (rivalPressure()) c -= 0.07;
    const cheap = G.rivals().filter(v => v.occ < v.rooms && (v.promoUntil > S().t ? v.rent * (1 - C.rivals.discountPct) : v.rent) < r.rent * 0.85).length;
    c -= cheap * 0.03 * C.rivals.competitionWeight * 3;
    return clamp(c, 0.02, 0.97);
  };
  function rivalMonthly() {
    G.rivals().forEach(v => {
      const fill = v.occ / v.rooms;
      if (fill < 0.6) { v.rent = Math.round(v.rent * 0.93 / 25e3) * 25e3; v.occ += 1; }
      else if (fill > 0.9) v.rent = Math.round(v.rent * 1.05 / 25e3) * 25e3;
      v.occ = clamp(v.occ + Math.round(rnd(-2, 2) + (v.rep - G.rep100()) / 30), 1, v.rooms);
      v.rep = clamp(v.rep + rnd(-3, 3), 20, 95);
      v.cash += v.occ * v.rent - v.rooms * 150e3;
      if (chance(0.15) && v.fac.length < 7) v.fac.push(pick(['laundry', 'cctv', 'dapur', 'gym', 'ac', 'parkir'].filter(f => !v.fac.includes(f))) || 'wifi');
    });
    if (chance(C.rivals.monthlyEventChance)) rivalEvent();
  }
  function rivalEvent() {
    const s = S(), v = pick(G.rivals()), tns = G.tenantList();
    const types = ['diskon', 'fasilitas', 'air'];
    const avgRent = tns.length ? tns.reduce((a, t) => a + G.roomOf(t).rent, 0) / tns.length : 0;
    if (tns.length && avgRent > v.rent) types.push('banding', 'banding');
    const tp = pick(types);
    if (tp === 'diskon') {
      v.promoUntil = s.t + C.rivals.promoDays * 1440;
      const loss = Math.round(tns.reduce((a, t) => a + G.roomOf(t).rent * 0.1, 0));
      G.banner(`${v.name} diskon ${C.rivals.discountPct * 100}% bulan ini! Calon penghuni melirik ke sana.`, 'warn', 'bad');
      G.postChat(null, `Info: ${v.name} lagi diskon ${C.rivals.discountPct * 100}% sebulan.`);
      G.queue.push({ type: 'event', npc: 'rt', name: 'Pak RT', title: `${v.name} diskon besar`, text: `${v.name} pasang spanduk "DISKON ${C.rivals.discountPct * 100}% BULAN INI". Calon penghuni mulai belok ke sana, dan beberapa penghuni kamu ikut nanya-nanya.`, choices: [
        { label: 'Turunkan sewa semua kamar 10%', hint: `Pemasukan −${D.rp(loss)}/bln · happiness semua +6`, fn: () => { G.roomList().forEach(r => { if (r.status !== 'gudang') r.rent = G.roundRent(r.rent * 0.9); }); tns.forEach(t => bump(t, 6)); } },
        { label: 'Promo bulan pertama untuk calon baru', cost: 1e6, hint: 'Rp1jt · peluang calon terima +15% selama 30 hari', fn: () => { G.pay(1e6, 'promosi'); s.promoFirstUntil = s.t + 30 * 1440; } },
        { label: 'Cuekin', hint: 'Calon berkurang 30% sebulan · yang sewanya mahal happiness −6', fn: () => { s.rivalPressureUntil = s.t + 30 * 1440; tns.forEach(t => { if (G.roomOf(t).rent > t.budget * 0.9) bump(t, -6); }); } },
      ] });
    } else if (tp === 'fasilitas') {
      if (!v.fac.includes('wifi kencang')) v.fac.push('wifi kencang'); v.rep = clamp(v.rep + 5, 0, 100);
      G.banner(`${v.name} baru pasang WiFi kencang.`, 'wifi', 'info');
      G.postChat(pick(tns) ? pick(tns).id : null, `Eh, ${v.name} sekarang WiFi-nya 100 Mbps loh...`);
      const has = s.facilities.wifi, cost = has ? G.facUpgradeCost('wifi') : D.FACILITIES.wifi.cost;
      G.queue.push({ type: 'event', npc: 'owner', name: s.owner, title: `${v.name} pasang WiFi kencang`, text: 'Penghuni mulai bandingin kecepatan internet. Yang kerja dan kuliah online paling ribut.', choices: [
        ...(G.facLv('wifi') < C.facility.maxLv ? [{ label: has ? `Upgrade WiFi ke Lv ${G.facLv('wifi') + 1}` : 'Pasang WiFi', cost, hint: `${D.rp(cost)} · harga pasar & happiness naik`, fn: () => { if (has) G.upgradeFac('wifi'); else G.buyFacility('wifi'); } }] : []),
        { label: 'Cuekin', hint: 'Penghuni yang butuh WiFi happiness −5', fn: () => tns.forEach(t => { if (t.prefs.includes('wifi')) bump(t, -5); }) },
      ] });
    } else if (tp === 'air') {
      v.occ = Math.max(1, v.occ - 3); v.rep = clamp(v.rep - 6, 0, 100);
      G.banner(`${v.name} kena masalah air seminggu. Penghuninya cari kos baru!`, 'star', 'good');
      G.queue.push({ type: 'event', npc: 'rt', name: 'Pak RT', title: `${v.name} kena masalah air`, text: `Sumur bor ${v.name} kering. Penghuninya pada cari kos lain. Kesempatan nih!`, choices: [
        { label: 'Sebar brosur dadakan', cost: 500e3, hint: 'Rp500rb · 3 calon penghuni datang sekarang', fn: () => { G.pay(500e3, 'promosi'); for (let i = 0; i < 3; i++) G.spawnApplicant(); } },
        { label: 'Biasa saja', hint: '1 calon datang', fn: () => G.spawnApplicant() },
      ] });
    } else {
      const T = tns.slice().sort((a, b) => G.roomOf(b).rent - G.roomOf(a).rent)[0], r = G.roomOf(T);
      const facMine = Object.keys(s.facilities).length;
      G.queue.push({ type: 'event', who: T.id, name: T.name, title: 'Bandingin harga', valid: alive(T), text: `Temanku ngekos di ${v.name} cuma ${D.rp(v.rent)}. Di sini aku bayar ${D.rp(r.rent)}. Kok beda jauh ya?`, choices: [
        { label: 'Diskon 10% untuk kamarnya', hint: `Sewa ${D.rp(r.rent)} → ${D.rp(G.roundRent(r.rent * 0.9))} · happiness +8`, fn: () => { r.rent = G.roundRent(r.rent * 0.9); bump(T, 8); } },
        { label: 'Jelaskan fasilitas di sini', hint: facMine >= v.fac.length ? `Fasilitas kamu (${facMine}) ≥ mereka (${v.fac.length}) · happiness +3` : `Fasilitas kamu (${facMine}) < mereka (${v.fac.length}) · happiness −4`, fn: () => bump(T, facMine >= v.fac.length ? 3 : -4) },
        { label: 'Biarin', hint: 'Happiness −8, bisa ngancam pindah', fn: () => bump(T, -8) },
      ] });
    }
    G.emit('change');
  }
  G.ranking = () => {
    const s = S(), mine = { name: s.kosName + ' (kamu)', player: true, assets: G.assets(), rep: G.rep100(), rooms: G.roomCount(), occ: G.tenantCount(), rent: G.tenantCount() ? Math.round(G.tenantList().reduce((a, t) => a + G.roomOf(t).rent, 0) / G.tenantCount()) : 0, fac: Object.keys(s.facilities).length };
    const others = G.rivals().map(v => ({ name: v.name, id: v.id, assets: Math.round(v.rooms * 28e6 + v.cash), rep: Math.round(v.rep), rooms: v.rooms, occ: v.occ, rent: v.rent, fac: v.fac.length, facList: v.fac, promo: v.promoUntil > s.t }));
    return [mine].concat(others).sort((a, b) => b.assets - a.assets || b.rep - a.rep);
  };

  /* ================= INVESTASI ================= */
  G.invValue = k => { const v = S().inv2[k]; return v.units * v.price; };
  G.invBuy = (k, amt) => { const v = S().inv2[k]; if (!v) return; amt = Math.min(amt, S().money); if (amt <= 0) return; S().money -= amt; v.units += amt / v.price; v.cost += amt; tx(`Beli ${C.invest[k].name}`, -amt); G.sfx('coin'); G.emit('change'); };
  G.invSell = (k, frac) => { const v = S().inv2[k]; if (!v || v.units <= 0) return; const u = v.units * frac, val = Math.round(u * v.price); v.cost -= v.cost * frac; v.units -= u; if (v.units < 1e-9) { v.units = 0; v.cost = 0; } S().money += val; tx(`Jual ${C.invest[k].name}`, val); G.sfx('coin'); G.emit('change'); };
  function investMonthly() {
    ['emas', 'kripto'].forEach(k => { const v = S().inv2[k], [a, b] = C.invest[k].monthly; v.price = Math.max(1, v.price * (1 + rnd(a, b))); v.hist.push(Math.round(v.price)); if (v.hist.length > 24) v.hist.shift(); });
  }
  const baseAssets = G.assets;
  G.assets = () => baseAssets() + Math.round(G.invValue('emas') + G.invValue('kripto'));
  G.netBreakdown = () => {
    const s = S();
    const bangunan = s.buildings.reduce((a, b) => a + b.floors * 25e6 * G.lotDef(b.lot).mult, 0) + s.lots.filter(l => l.owned && G.lotDef(l.id).price).reduce((a, l) => a + G.lotValue(l), 0);
    let perabot = 0; G.roomList().forEach(r => { for (const k in r.ups) if (r.ups[k]) perabot += D.UPGRADES[k].cost * 0.5 * G.furnLv(r, k); });
    const fasilitas = Object.keys(s.facilities).reduce((a, k) => a + D.FACILITIES[k].cost * 0.5 * G.facLv(k), 0) + (s.warung.tier ? C.warung.tiers[s.warung.tier].cost * 0.6 : 0);
    const investasi = s.depo + s.stock.units * s.stock.price + G.invValue('emas') + G.invValue('kripto');
    const utang = s.loans.reduce((a, l) => a + G.loanBalance(l), 0);
    return { kas: s.money, bangunan, perabot, fasilitas, investasi, utang, bersih: s.money + bangunan + perabot + fasilitas + investasi - utang };
  };

  /* ================= CATATAN TRANSAKSI ================= */
  // Semua earn()/pay() masuk otomatis, digabung per kategori per hari.
  // Catatan rinci lewat tx() menggantikan baris otomatis yang baru saja dibuat (tidak dobel).
  const TX_CAT = {
    sewa: 'Sewa kamar', warung: 'Penjualan warung', bonus: 'Bonus', misi: 'Hadiah misi', pinjaman: 'Pinjaman cair',
    sandbox: 'Mode sandbox', cicilan: 'Cicilan pinjaman', fasilitas: 'Fasilitas bersama', gaji: 'Gaji pegawai',
    hadiah: 'Hadiah untuk penghuni', kebersihan: 'Kebersihan', lainnya: 'Lain-lain', pajak: 'Pajak', perbaikan: 'Perbaikan',
    promosi: 'Promosi', tagihan: 'Tagihan listrik & air', tanah: 'Tanah', bangunan: 'Bangun kos / lantai',
    renovasi: 'Renovasi', upgrade: 'Upgrade kamar', 'stok warung': 'Belanja stok warung',
  };
  const TX_MAX = 120;
  function trimTx(s) { if (s.tx.length > TX_MAX) s.tx.length = TX_MAX; }
  G.onMoney = (amt, cat) => {
    const s = S(); if (!s || !s.tx) return;
    const key = cat + (amt > 0 ? '+' : '-'), d = Math.floor(s.t / 1440);
    const e = s.tx.slice(0, 12).find(x => x.auto === key && Math.floor(x.t / 1440) === d);
    if (e) { e.amt += amt; e.n = (e.n || 1) + 1; e.lastT = s.t; e.lastAmt = amt; }
    else { s.tx.unshift({ t: s.t, note: TX_CAT[cat] || (cat.charAt(0).toUpperCase() + cat.slice(1)), amt, auto: key, n: 1, lastT: s.t, lastAmt: amt }); trimTx(s); }
  };
  function tx(note, amt) {
    const s = S(); amt = Math.round(amt);
    const i = s.tx.slice(0, 12).findIndex(x => x.auto && x.lastT === s.t && x.lastAmt === amt);
    if (i >= 0) { const e = s.tx[i]; e.amt -= amt; e.n--; e.lastAmt = null; if (!e.amt || e.n <= 0) s.tx.splice(i, 1); }
    s.tx.unshift({ t: s.t, note, amt }); trimTx(s);
  }
  G.tx = tx;

  /* ================= NOTIFIKASI, BANNER, TIPS ================= */
  G.banner = (text, icon = 'info', kind = 'info') => { const s = S(); if (!s) return; s.banners.unshift({ id: G.uid(), text, icon, kind, t: s.t, seen: false }); if (s.banners.length > 30) s.banners.length = 30; G.emit('banner'); };
  G.notifCount = () => G.pending.length + S().banners.filter(b => !b.seen).length + (S().chatUnread || 0) + G.claimable();
  const TIPS = [
    ['calon', () => G.emptyRooms().length && S().applicants.length && !G.tenantCount(), 'Ada calon penghuni dan kamar kosong. Buka menu Calon lalu tawarkan kamar.'],
    ['gudang', () => S().stats.renov === 0 && G.tenantCount() >= 2, 'Ubah gudang jadi kamar: ketuk kamar bertuliskan "gudang" lalu Renovasi.'],
    ['warung', () => !S().warung.tier && G.tenantCount() >= 2, 'Bangun warung sendiri di menu Warung. Penghuni belanja tiap hari = pemasukan harian.'],
    ['iklan', () => G.dayNo() > 4 && G.emptyRooms().length >= 2 && !S().stats.ads, 'Kamar kosong lama terisi? Pasang iklan di menu Calon → Iklan.'],
    ['kotor', () => G.avgClean() < 45, 'Kos mulai kotor dan reputasi turun. Coba Kerja bakti di menu Penghuni, atau rekrut Tim Cleaning.'],
    ['tunggak', () => G.debtors().length >= 2, 'Ada penghuni nunggak. Buka Penghuni → filter Nunggak → Tagih.'],
    ['kas', () => S().money < G.billBreakdown().total, 'Kas lebih kecil dari tagihan bulan ini. Naikkan sewa, isi kamar, atau ambil pinjaman di menu Uang.'],
    ['stok', () => S().warung.tier && G.wStockTotal() < 10, 'Stok warung hampir habis. Belanja stok atau rekrut Penjaga Warung untuk restock otomatis.'],
  ];
  function tips() { const s = S(); TIPS.forEach(([id, cond, text]) => { if (!s.tipsDone[id] && cond()) { s.tipsDone[id] = true; G.banner('Tips: ' + text, 'info', 'tip'); } }); }
  let lastViral = 0;
  function viralWatch() { const s = S(); if (s.viralUntil && s.viralUntil !== lastViral && s.viralUntil > s.t) { lastViral = s.viralUntil; G.banner(`Kos lagi viral! Calon penghuni berdatangan ${Math.ceil((s.viralUntil - s.t) / 1440)} hari lagi.`, 'star', 'good'); } }

  /* ================= MODE PENJAGA KOS ================= */
  // 'auto' = perilaku bawaan (tagih otomatis), 'harian' = tagih sekali tiap pagi, 'tidak' = tidak menagih
  function keeperTick(h) {
    const s = S(); if (!s.staff.admin) return;
    const mode = s.staffMode.admin;
    if (mode === 'harian' && h === 9) G.debtors().forEach(t => { if (chance(0.6)) { G.payRent(t); t.sat = clamp(t.sat - 2, 0, 100); } });
    if (h === 10) G.roomList().forEach(r => { if (r.status !== 'gudang' && r.cond < 90) r.cond = Math.min(100, r.cond + 1.5); });
  }
  // mode 'tidak': jangan biarkan inti menagih otomatis → simpan jumlah admin sementara saat jam tagih
  G.hooks.hour.unshift(h => { const s = S(); if (h === 7 && s.staff.admin && s.staffMode.admin !== 'auto') { s._adminHold = s.staff.admin; s.staff.admin = 0; } if (h === 9 && s._adminHold) { s.staff.admin = s._adminHold; delete s._adminHold; } });

  /* ================= KAIT WAKTU ================= */
  G.hooks.hour.push(h => {
    if (!S()) return;
    applicantFilter(); adSpawn(h);
    if (h === 7) warungMorning();
    if (h === 21) warungSales();
    if (h === 11 && !G.silent && chance(C.events.extraDailyChance)) extraEvent();
    keeperTick(h); pendingTick(); viralWatch();
    if (h % 3 === 0) tips();
  });
  G.hooks.day.push(d => {
    if (!S()) return;
    traitDaily(); repDaily();
    if (d % 30 === 0) {
      facMonthly(); investMonthly(); rivalMonthly();
      const s = S();
      if (s.money < 0 && s.loans.length) repChange(C.loanLateRep, 'Telat bayar cicilan');
      s.warung.month = { omzet: 0, laba: 0, buyers: 0 };
    }
  });
  // cheat sandbox tambahan
  if (G.cheat) G.cheat.rivalEvent = () => { G.S.sandbox = true; rivalEvent(); };
  if (G.cheat) G.cheat.extraEvent = () => { G.S.sandbox = true; extraEvent(); };
})(window.KS, window.CFG);
