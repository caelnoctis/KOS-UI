'use strict';
/* =========================================================
   KOS DEPOK — logika game (tanpa DOM)
   ========================================================= */
(function (D) {
  const G = window.G = { S: null, queue: [], listeners: [], silent: false, hold: false, hooks: { hour: [], day: [], load: [] } };

  /* ---------- util ---------- */
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const chance = p => Math.random() < p;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sum = o => Object.values(o).reduce((s, v) => s + v, 0);
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const weighted = (items, weights) => { const t = weights.reduce((a, b) => a + b, 0); let r = Math.random() * t; for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
  const first = n => n.split(' ')[0];
  G.util = { rnd, ri, pick, clamp, chance, first };

  /* ---------- event bus ---------- */
  G.on = f => G.listeners.push(f);
  const emit = (type, data) => G.listeners.forEach(f => f(type, data));
  const changed = () => emit('change');
  const toast = (msg, icon = 'info', kind = 'info') => { if (!G.silent) emit('toast', { msg, icon, kind }); };
  const sfx = n => { if (!G.silent) emit('sfx', n); };
  const float = (room, text, kind = 'good') => { if (!G.silent) emit('float', { room, text, kind }); };
  function log(msg, icon = 'info') { const S = G.S; S.log.unshift({ t: S.t, msg, icon }); if (S.log.length > 150) S.log.length = 150; }
  const uid = () => 'x' + (G.S.nextId++).toString(36);

  /* ---------- waktu ---------- */
  G.day = () => Math.floor(G.S.t / 1440);
  G.hour = () => Math.floor((G.S.t % 1440) / 60);
  G.hourF = () => (G.S.t % 1440) / 60;
  G.date = (t = G.S.t) => {
    const d = Math.floor(t / 1440);
    const m = Math.floor((d % 360) / 30) + 1, dd = (d % 30) + 1;
    return { y: Math.floor(d / 360) + 1, m, d: dd, dow: D.DAYS[d % 7], month: D.MONTHS[m - 1], mshort: D.MONTHS_S[m - 1], season: D.season(m), acad: D.academic(m, dd) };
  };
  G.clock = () => { const m = G.S.t % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  G.isNight = () => { const h = G.hourF(); return h < 5.6 || h >= 18.4; };
  G.isRain = () => G.S.weather === 'hujan' || G.S.weather === 'badai';
  G.dayNo = () => G.day() - D.START_DAY + 1;

  /* ---------- akses data ---------- */
  G.bld = id => G.S.buildings.find(b => b.id === id);
  G.lotDef = id => D.LOTS.find(l => l.id === id);
  G.lotState = id => G.S.lots.find(l => l.id === id);
  G.roomLot = r => G.lotDef(G.bld(r.b).lot);
  G.roomList = () => Object.values(G.S.rooms);
  G.roomCount = () => G.roomList().filter(r => r.status !== 'gudang').length;
  G.emptyRooms = () => G.roomList().filter(r => r.status === 'kosong' && !r.tenant);
  G.tenantList = () => Object.values(G.S.tenants);
  G.tenantCount = () => Object.keys(G.S.tenants).length;
  G.staffCount = () => sum(G.S.staff);
  G.jobFor = roomId => G.S.jobs.find(j => j.room === roomId);
  G.freeTukang = () => G.S.staff.tukang - G.S.jobs.filter(j => j.tukang).length;
  G.ownsLot = id => { const l = G.lotState(id); return !!(l && l.owned); };
  G.tenantOf = r => (r && r.tenant ? G.S.tenants[r.tenant] : null);
  G.roomOf = tn => G.S.rooms[tn.room];
  G.jobDef = id => D.JOBS.find(j => j.id === id);
  G.hearts = tn => Math.floor((tn.fp || 0) / D.HEART);
  G.bestHearts = () => G.tenantList().reduce((m, t) => Math.max(m, G.hearts(t)), 0);
  G.isBirthday = tn => { const d = G.date(); return tn.bday && tn.bday.m === d.m && tn.bday.d === d.d; };
  G.jobTitle = p => p.job === 'mhs' && p.fac ? `Mhs ${p.campus === 'Gunadarma' ? 'Gunadarma' : 'UI'} ${p.fac} '${String(p.angkatan).slice(-2)}` : G.jobDef(p.job).name;
  G.maxFloors = () => G.S.buildings.reduce((m, b) => Math.max(m, b.floors), 0);
  G.security = () => {
    const S = G.S;
    let s = 45 + (S.facilities.cctv ? 25 : 0) + Math.min(3, S.staff.satpam) * 12 - Math.max(0, G.roomCount() - 10) * 0.6;
    return Math.round(clamp(s, 5, 99));
  };
  G.avgClean = () => { const rs = G.roomList().filter(r => r.status !== 'gudang'); return rs.length ? rs.reduce((s, r) => s + r.clean, 0) / rs.length : 100; };

  /* ---------- uang ---------- */
  function earn(n, cat) { const S = G.S; n = Math.round(n); S.money += n; S.month.inc[cat] = (S.month.inc[cat] || 0) + n; if (G.onMoney && n) G.onMoney(n, cat); }
  function pay(n, cat) { const S = G.S; n = Math.round(n); S.money -= n; S.month.exp[cat] = (S.month.exp[cat] || 0) + n; if (G.onMoney && n) G.onMoney(-n, cat); }
  function spend(n, cat) {
    if (G.S.money < n) { toast('Uang tidak cukup. Butuh ' + D.rp(n) + '.', 'coin', 'bad'); sfx('bad'); return false; }
    pay(n, cat); return true;
  }
  const repAdd = v => { G.S.rep = clamp(G.S.rep + v, 1, 5); };
  const roundRent = v => Math.max(100e3, Math.round(v / 25e3) * 25e3);
  G.roundRent = roundRent;

  /* ---------- level ---------- */
  function addXp(n) {
    const S = G.S; S.xp += n;
    while (S.xp >= D.xpNeed(S.level)) {
      S.xp -= D.xpNeed(S.level); S.level++;
      const reward = S.level * 500e3;
      earn(reward, 'bonus');
      log(`Naik ke Level ${S.level}! Bonus ${D.rp(reward)}.`, 'star');
      sfx('level');
      if (!G.silent) G.queue.push({ type: 'levelup', level: S.level, reward, unlocks: D.unlocksAt(S.level) });
    }
  }
  G.addXp = addXp;

  /* ---------- penampilan karakter ---------- */
  const SKINS = ['#f6d0a8', '#ecc093', '#dba676', '#c68b5a', '#a56b40', '#7d4f2e'];
  const HAIR_DARK = ['#241a1c', '#2e2220', '#3d2a20', '#4a3022'];
  const HAIR_DYED = ['#8a4a2a', '#b8693a', '#d9a650', '#c8577e', '#5767c9', '#9a9aa6'];
  const HIJAB = ['#e8a3b6', '#8db6dc', '#a9c99a', '#dcc492', '#a387cf', '#f1ece2', '#3b3a48', '#c97a5e', '#6fa3a0'];
  const SHIRTS = ['#e05a4f', '#4f8fd9', '#4fae6a', '#e8a33c', '#8a64c9', '#e77fa8', '#3e4a5e', '#f2f2ea', '#3aa6a0', '#c4733b'];
  const PANTS = ['#2f3b56', '#3b3b45', '#5a4636', '#2d4a6b', '#6b6b74', '#4d5a3a'];
  function genLook(job, female, campus) {
    const L = { skin: pick(SKINS), hair: chance(0.78) ? pick(HAIR_DARK) : pick(HAIR_DYED), shirt: pick(SHIRTS), pants: pick(PANTS), shoes: pick(['#3a2a22', '#f0f0f0', '#7a3b2a', '#2b2b33']), glasses: chance(0.22) };
    if (female) L.style = chance(0.45) ? 'hijab' : pick(['long', 'long', 'bob']);
    else L.style = pick(['short', 'short', 'spiky', 'short']);
    if (L.style === 'hijab') L.hair = pick(HIJAB);
    if (!female && chance(0.12)) L.mustache = true;
    if (job === 'mhs' && chance(0.45)) { L.shirt = campus === 'Gunadarma' ? '#7a4fb0' : '#f2c230'; L.jacket = true; } // jaket kuning UI / jas ungu Gunadarma
    if (job === 'kary') { L.shirt = pick(['#f2f2ea', '#9cc3e6', '#e8e0cf']); L.pants = pick(['#2f3b56', '#3b3b45']); L.tie = chance(0.5); }
    if (job === 'nakes') { L.shirt = pick(['#5fb6ad', '#7fa8d6', '#f2f2ea']); L.pants = L.shirt; }
    if (job === 'bos') { L.shirt = pick(['#2f3b56', '#3b3b45', '#5a2f3b']); L.pants = L.shirt; L.tie = true; }
    if (job === 'kreatif') { L.shirt = pick(['#2b2b33', '#8a64c9', '#e77fa8', '#3aa6a0']); }
    return L;
  }
  G.genLook = genLook;
  G.NPC = {
    rt: { skin: '#c68b5a', hair: '#1d1d22', style: 'peci', shirt: '#9a5b2c', pants: '#3b3b45', shoes: '#3a2a22', mustache: true, batik: true },
    pln: { skin: '#dba676', hair: '#2e2220', style: 'helmet', hat: '#f2c230', shirt: '#3f6fb5', pants: '#2f3b56', shoes: '#2b2b33' },
    influencer: { skin: '#f6d0a8', hair: '#e77fa8', style: 'long', shirt: '#f2f2ea', pants: '#8db6dc', shoes: '#f0f0f0', glasses: false },
    tukang: { skin: '#c68b5a', hair: '#241a1c', style: 'helmet', hat: '#f2a03c', shirt: '#4f8fd9', pants: '#5a4636', shoes: '#3a2a22' },
    cleaner: { skin: '#dba676', hair: '#6fa3a0', style: 'hijab', shirt: '#4fae6a', pants: '#3b3b45', shoes: '#2b2b33' },
    satpam: { skin: '#a56b40', hair: '#1d1d22', style: 'peci', hat: '#2f3b56', shirt: '#f2f2ea', pants: '#2f3b56', shoes: '#2b2b33', mustache: true },
    admin: { skin: '#ecc093', hair: '#3d2a20', style: 'bob', shirt: '#e05a4f', pants: '#3b3b45', shoes: '#f0f0f0', glasses: true },
    owner: { skin: '#dba676', hair: '#2e2220', style: 'short', shirt: '#4fae6a', pants: '#5a4636', shoes: '#3a2a22' },
  };

  /* =========================================================
     GAME BARU / SIMPAN
     ========================================================= */
  G.newGame = function (opts = {}) {
    G.queue = [];
    G.S = {
      v: D.VERSION, kosName: opts.kosName || 'Kos Melati', owner: opts.owner || 'Juragan',
      created: Date.now(), sandbox: false,
      t: D.START_DAY * 1440 + 6 * 60, speed: 1, money: D.START_MONEY, level: 1, xp: 0, rep: 3,
      nextId: 1, weather: 'cerah',
      buildings: [], rooms: {}, tenants: {}, applicants: [], jobs: [],
      staff: { tukang: 1, cleaner: 0, satpam: 0, admin: 0 },
      facilities: {}, inv: { gorengan: 2, belimbing: 1 },
      lots: D.LOTS.map(l => ({ id: l.id, owned: l.id === 'home', boughtDay: 0 })),
      loans: [], depo: 0,
      stock: { units: 0, price: 1000, cost: 0, hist: [1000] },
      month: { inc: {}, exp: {} }, history: [],
      stats: { rentTotal: 0, renov: 0, upgrades: 0, tenantsTotal: 0, maxTenants: 0, floorsBuilt: 0, buildingsBuilt: 0, lotsBought: 0, evictions: 0, talks: 0, gifts: 0 },
      missions: {}, festDone: {}, flags: {}, chat: [],
      log: [], nextEventDay: D.START_DAY + 2, boostUntil: 0, debtMonths: 0,
      settings: { sound: true, report: true },
      welcomed: false,
    };
    const b = addBuilding('home', G.S.kosName);
    addFloor(b, ['kosong', 'kosong', 'kosong', 'gudang', 'gudang', 'gudang']);
    spawnApplicant(D.JOBS[0]); spawnApplicant(D.JOBS[1]);
    log(`Selamat datang, ${G.S.owner}! ${G.S.kosName} resmi dibuka di Kukusan.`, 'house');
    G.hooks.load.forEach(f => f(G.S));
    G.save(); changed();
  };

  function migrate(s) {
    s.settings = Object.assign({ sound: true, report: true }, s.settings || {});
    s.stats = Object.assign({ rentTotal: 0, renov: 0, upgrades: 0, tenantsTotal: 0, maxTenants: 0, floorsBuilt: 0, buildingsBuilt: 0, lotsBought: 0, evictions: 0, talks: 0, gifts: 0 }, s.stats || {});
    s.month = s.month || { inc: {}, exp: {} };
    ['missions', 'festDone', 'flags', 'inv'].forEach(k => { s[k] = s[k] || {}; });
    s.history = s.history || [];
    s.log = s.log || [];
    s.weather = s.weather || 'cerah';
    s.chat = s.chat || [];
    if (G.hooks) G.hooks.load.forEach(f => f(s));
    return s;
  }
  G.save = () => { try { if (G.S) localStorage.setItem(D.SAVE_KEY, JSON.stringify(G.S)); G.lastSave = Date.now(); } catch (e) { /* storage penuh/diblokir */ } };
  G.peekSave = () => { try { const s = JSON.parse(localStorage.getItem(D.SAVE_KEY)); return s && s.buildings ? s : null; } catch (e) { return null; } };
  G.hasSave = () => !!G.peekSave();
  G.load = () => { const s = G.peekSave(); if (!s) return false; G.S = migrate(s); G.queue = []; return true; };
  G.exportSave = () => JSON.stringify(G.S);
  G.importSave = text => {
    const s = JSON.parse(text);
    if (!s || !s.v || !Array.isArray(s.buildings) || typeof s.rooms !== 'object') throw new Error('Bukan file save Kos Universitas Indonesia.');
    G.S = migrate(s); G.queue = []; G.save(); changed();
  };
  G.wipe = () => { try { localStorage.removeItem(D.SAVE_KEY); } catch (e) { } G.S = null; G.queue = []; };

  /* ---------- bangunan & kamar ---------- */
  function addBuilding(lotId, name) {
    const lot = G.lotDef(lotId);
    const b = { id: uid(), lot: lotId, name, floors: 0, rpf: lot.rpf, rooms: [], idx: G.S.buildings.length };
    G.S.buildings.push(b);
    return b;
  }
  function addFloor(b, statuses) {
    const f = b.floors; b.floors++;
    const row = [];
    for (let i = 0; i < b.rpf; i++) {
      const st = (statuses && statuses[i]) || 'kosong';
      const num = (b.idx ? String.fromCharCode(65 + b.idx) + '-' : '') + ((f + 1) * 100 + i + 1);
      const r = { id: uid(), b: b.id, floor: f, num, status: st, ups: {}, rent: 0, cond: st === 'gudang' ? 30 : 94, clean: st === 'gudang' ? 20 : 92, tenant: null, broken: null };
      G.S.rooms[r.id] = r;
      r.rent = roundRent(G.marketRent(r));
      row.push(r.id);
    }
    b.rooms.push(row);
  }
  G.marketRent = r => {
    let v = 650e3;
    for (const k in r.ups) if (r.ups[k]) v += D.UPGRADES[k].rent;
    for (const k in G.S.facilities) v += D.FACILITIES[k].rent;
    v *= G.roomLot(r).mult;
    v *= 0.85 + G.S.rep * 0.05;
    v *= 0.75 + 0.25 * r.cond / 100;
    return v;
  };

  /* =========================================================
     CALON PENGHUNI
     ========================================================= */
  function spawnApplicant(forceJob, rich) {
    const S = G.S, dt = G.date();
    const jobs = D.JOBS.filter(j => (j.level || 1) <= S.level);
    const weights = jobs.map(j => {
      let w = j.w;
      if (j.id === 'mhs') { w *= dt.acad.mhs; if (G.ownsLot('kober')) w *= 2; if (G.ownsLot('kutek')) w *= 1.3; if (G.ownsLot('kelapadua')) w *= 1.5; }
      if (j.id === 'kary' && G.ownsLot('margonda')) w *= 1.5;
      if (j.id === 'bos' && G.ownsLot('margo')) w *= 2;
      return w;
    });
    const job = forceJob || weighted(jobs, weights);
    const female = chance(0.5);
    const name = pick(female ? D.NAMES_F : D.NAMES_M) + ' ' + pick(D.SURNAMES);
    const maxMult = Math.max(...S.buildings.map(b => G.lotDef(b.lot).mult));
    let budget = rnd(job.budget[0], job.budget[1]) * (1 + (maxMult - 1) * Math.random()) * (1 + (S.level - 1) * 0.015);
    if (rich) budget *= 1.2;
    const prefs = shuffle(job.prefs.slice()).slice(0, ri(2, 3));
    const trait = chance(0.6) ? pick(Object.keys(D.TRAITS)) : null;
    const campus = job.id === 'mhs' && chance(0.22 + (G.ownsLot('kelapadua') ? 0.2 : 0) + (G.ownsLot('margonda') || G.ownsLot('ruko') ? 0.1 : 0)) ? 'Gunadarma' : 'UI';
    const a = { id: uid(), name, female, job: job.id, look: genLook(job.id, female, campus), budget: roundRent(budget), prefs, trait,
      from: pick(D.HOMETOWNS), bday: { m: ri(1, 12), d: ri(1, 30) }, until: S.t + rnd(1.5, 4) * 1440, at: S.t, fp: 0 };
    if (job.id === 'mhs') { // Tahun 1 = 2026
      a.campus = campus; a.fac = pick(campus === 'Gunadarma' ? D.FACULTIES_GD : D.FACULTIES);
      a.angkatan = 2025 + dt.y - (dt.m >= 8 ? 0 : 1) - ri(0, 3);
    }
    S.applicants.push(a);
    changed();
  }
  G.spawnApplicant = spawnApplicant;

  G.prefMet = (p, room, person) => {
    const d = D.PREFS[p];
    if (d.up) return !!room.ups[d.up];
    if (d.fac) return !!G.S.facilities[d.fac];
    if (p === 'murah') return room.rent <= person.budget * 0.8;
    return false;
  };
  G.acceptChance = (a, r) => {
    const met = a.prefs.filter(p => G.prefMet(p, r, a)).length;
    const ratio = met / a.prefs.length, over = r.rent / a.budget;
    let c = 0.22 + ratio * 0.45 + (1 - over) * 1.6 + (G.S.rep - 3) * 0.07 + (r.cond - 70) / 300 + (r.clean - 60) / 400;
    if (r.broken) c -= 0.15;
    if (over > 1.2) c = Math.min(c, 0.03);
    return clamp(c, 0.02, 0.97);
  };
  function rejectReason(a, r) {
    if (r.rent > a.budget) return 'Maaf, kemahalan. Kiriman dari rumah nggak sampai segitu.';
    const miss = a.prefs.filter(p => !G.prefMet(p, r, a)).map(p => D.PREFS[p].label);
    if (miss.length) return 'Aku nyari yang ada ' + miss.join(' sama ').toLowerCase() + '.';
    if (r.clean < 50) return 'Kamarnya kurang bersih, hehe.';
    if (r.broken) return 'Ada yang rusak di kamarnya.';
    return 'Aku mau lihat-lihat kos lain di Kukusan dulu ya.';
  }
  G.offer = (appId, roomId) => {
    const S = G.S;
    const a = S.applicants.find(x => x.id === appId), r = S.rooms[roomId];
    if (!a || !r || r.tenant || r.status !== 'kosong') return null;
    const c = G.acceptChance(a, r);
    S.applicants = S.applicants.filter(x => x !== a);
    let res;
    if (Math.random() < c) { moveIn(a, r); res = { ok: true, who: a, line: pick(['Deal! Aku ambil kamarnya.', 'Oke, aku cocok! Kapan bisa pindah?', 'Sip, aku langsung transfer ya.', 'Akhirnya nemu kos yang pas. Makasih!']) }; }
    else { log(`${a.name} menolak Kamar ${r.num}.`, 'cross'); sfx('bad'); res = { ok: false, who: a, line: rejectReason(a, r) }; }
    changed();
    return res;
  };
  G.dismissApplicant = id => { G.S.applicants = G.S.applicants.filter(a => a.id !== id); changed(); };

  function moveIn(a, r) {
    const S = G.S, d = G.day();
    const met = a.prefs.filter(p => G.prefMet(p, r, a)).length / a.prefs.length;
    const tn = Object.assign({}, a, { room: r.id, since: d, due: d + 30, sat: Math.round(58 + met * 22), unhappy: 0, leaving: null, leaveReason: null, late: null, stayUntil: d + ri(150, 480), persuaded: false, lastTalk: -1, lastGift: -1, lastSeen: d });
    delete tn.until;
    S.tenants[tn.id] = tn; r.tenant = tn.id;
    earn(r.rent, 'sewa'); S.stats.rentTotal += r.rent; S.stats.tenantsTotal++;
    S.stats.maxTenants = Math.max(S.stats.maxTenants, G.tenantCount());
    addXp(25);
    log(`${a.name} (${G.jobTitle(a)}, dari ${a.from}) masuk Kamar ${r.num}.`, 'key');
    postChat(tn.id, `Halo semua! Aku ${first(a.name)}, penghuni baru Kamar ${r.num}. Salam kenal ya`, [{ label: `Selamat datang, ${first(a.name)}!`, fp: 10, reply: 'Makasih! Seneng banget dapet kos di sini.' }, { label: 'Jangan lupa baca aturan kos ya', fp: 3, reply: 'Siap, udah dibaca kok.' }]);
    float(r.id, '+' + D.rp(r.rent)); sfx('coin');
  }
  function moveOut(tn) { const r = G.roomOf(tn); if (r) r.tenant = null; delete G.S.tenants[tn.id]; emit('moveout', tn); changed(); }

  G.evict = (tid, fromEvent) => {
    const tn = G.S.tenants[tid]; if (!tn) return;
    const r = G.roomOf(tn);
    moveOut(tn); repAdd(fromEvent ? -0.08 : -0.12); G.S.stats.evictions++;
    G.tenantList().forEach(t => { t.sat = clamp(t.sat - 2, 0, 100); });
    toast(`${tn.name} diminta keluar dari Kamar ${r.num}.`, 'door', 'bad');
    log(`${tn.name} diminta keluar dari Kamar ${r.num}.`, 'door');
  };
  G.persuade = tid => {
    const tn = G.S.tenants[tid]; if (!tn || tn.persuaded || tn.leaveReason !== 'selesai') return null;
    tn.persuaded = true;
    const p = clamp((tn.sat - 40) / 50 + G.hearts(tn) * 0.05, 0.1, 0.95);
    let res;
    if (Math.random() < p) {
      tn.leaving = null; tn.leaveReason = null; tn.stayUntil = G.day() + ri(150, 300); tn.sat = clamp(tn.sat + 5, 0, 100);
      sfx('coin'); addXp(15);
      res = { ok: true, line: G.hearts(tn) >= 5 ? 'Kalau kamu yang minta, mana bisa aku nolak. Aku perpanjang!' : 'Hmm... oke deh, aku perpanjang setahun lagi.' };
    } else { sfx('bad'); res = { ok: false, line: 'Maaf ya, aku udah keterima kerja di luar kota. Harus pindah.' }; }
    changed();
    return res;
  };

  /* =========================================================
     PERTEMANAN: NGOBROL & HADIAH
     ========================================================= */
  const LINES = {
    mhs: ['Tadi naik bikun, penuhnya kayak KRL jam tujuh pagi.', 'Besok kuis Kalkulus. Doain ya.', 'Deadline tugas besar tiga biji, tidurku nol jam.', 'Lewat jembatan Teksas tiap pagi, lumayan olahraga.', 'Sore-sore duduk di pinggir Danau Kenanga itu healing banget.', 'Dosen pembimbingku susah banget ditemui.', 'Kantin Takor lagi rame banget, antre 20 menit.', 'Perpus UI kalau malam bagus, kayak kapal.', 'Lagi ikut kepanitiaan, rapatnya sampai jam 11 malam.'],
    kary: ['KRL dari Stasiun UI tadi pagi padat banget, nggak bisa gerak.', 'Margonda macet parah. Mending jalan ke stasiun.', 'Kerjaan di Sudirman lagi gila-gilaan.', 'Weekend mau ke Margo City cari diskon.', 'Untung kos ini dekat stasiun, hemat ongkos ojol.'],
    kreatif: ['Klien minta revisi kesepuluh. Kesepuluh!', 'Lagi cari spot foto senja di Depok. Ada saran?', 'Kerja remote dari kamar enak, asal WiFi aman.', 'Barusan selesai render, kipas laptopku kayak mau terbang.'],
    nakes: ['Baru pulang jaga malam di RSUI. Ngantuk berat.', 'Shift padat, untung kos dekat rumah sakit.', 'Kalau ada yang sakit di kos, panggil aku aja.'],
    bos: ['Lagi rintis usaha kopi di Margonda.', 'Investor minta pitching ulang minggu depan.', 'Lagi lihat-lihat ruko di Depok, harganya naik terus.'],
    hujan: ['Hujannya deras banget, Margonda pasti macet.', 'Jemuran nggak kering-kering, untung ada laundry.', 'Enaknya hujan begini makan mi rebus.'],
    kemarau: ['Panas banget hari ini, kipas angin nyerah.', 'Debu jalanan Depok lagi parah-parahnya.'],
    maba: ['Lihat maba pakai jaket kuning baru, jadi inget dulu.', 'Gang depan rame banget sama maba cari kos.'],
    uas: ['Lagi UAS. Tolong yang sebelah jangan genjrengan dulu ya.', 'Begadang belajar, kopi sudah gelas ketiga.'],
    libur: ['Libur semester, sebagian teman pada mudik.', 'Liburan tapi tetap di Depok, magang soalnya.'],
    sad: ['Jujur, aku agak kecewa sama kamarnya akhir-akhir ini...', 'Hmm. Lagi kurang betah aja sih.', 'Kadang kepikiran cari kos lain.'],
    close: ['Makasih ya. Di sini rasanya kayak rumah sendiri.', 'Kalau nanti pindah, aku pasti kangen kos ini.', 'Kamu baik banget sih jadi ibu-bapak kos.', 'Kemarin aku cerita ke ibu soal kos ini. Katanya titip salam!'],
  };
  G.talk = tid => {
    const S = G.S, tn = S.tenants[tid]; if (!tn) return null;
    const d = G.day(), dt = G.date(), r = G.roomOf(tn);
    if (tn.lastTalk === d) return { line: pick(['Hehe, tadi kan udah ngobrol.', 'Aku lanjut ngerjain tugas dulu ya.', 'Nanti sambung lagi ya!']), gain: 0, again: true };
    tn.lastTalk = d; tn.lastSeen = d;
    const gain = 20 + (tn.trait === 'ramah' ? 12 : 0);
    tn.fp = clamp((tn.fp || 0) + gain, 0, 1000);
    tn.sat = clamp(tn.sat + 2, 0, 100);
    S.stats.talks++; addXp(3);
    let pool;
    if (r && r.broken) pool = [`Oh iya, ${r.broken.toLowerCase()} di kamarku belum dibenerin. Tolong ya.`];
    else if (tn.sat < 35) pool = LINES.sad;
    else if (G.hearts(tn) >= 6 && chance(0.5)) pool = LINES.close;
    else if (G.isRain() && chance(0.35)) pool = LINES.hujan;
    else if (dt.season === 'kemarau' && !G.isRain() && chance(0.15)) pool = LINES.kemarau;
    else if (tn.job === 'mhs' && ['uas', 'uts'].includes(dt.acad.id) && chance(0.5)) pool = LINES.uas;
    else if (dt.acad.id === 'maba' && chance(0.4)) pool = LINES.maba;
    else if (tn.job === 'mhs' && dt.acad.id === 'libur' && chance(0.4)) pool = LINES.libur;
    else pool = LINES[tn.job] || LINES.mhs;
    sfx('talk'); changed();
    return { line: pick(pool), gain };
  };
  G.giftTaste = (tn, key) => {
    const j = G.jobDef(tn.job);
    if (j.love.includes(key)) return 'love';
    if (j.hate.includes(key)) return 'hate';
    if (j.like.includes(key) || key === 'belimbing') return 'like';
    return 'neutral';
  };
  const GIFT_PTS = { love: 80, like: 45, neutral: 20, hate: -25 };
  G.gift = (tid, key) => {
    const S = G.S, tn = S.tenants[tid]; if (!tn || !S.inv[key]) return null;
    const d = G.day();
    if (tn.lastGift === d) return { line: 'Eh, tadi kan udah dikasih. Jangan repot-repot!', again: true };
    S.inv[key]--; if (S.inv[key] <= 0) delete S.inv[key];
    tn.lastGift = d; tn.lastSeen = d;
    const taste = G.giftTaste(tn, key), bday = G.isBirthday(tn);
    const pts = GIFT_PTS[taste] * (bday ? 4 : 1);
    tn.fp = clamp((tn.fp || 0) + pts, 0, 1000);
    tn.sat = clamp(tn.sat + (taste === 'hate' ? -3 : taste === 'love' ? 8 : 4) * (bday ? 2 : 1), 0, 100);
    S.stats.gifts++; addXp(taste === 'love' ? 8 : 4);
    const L = {
      love: ['Hah?! Ini favoritku banget! Makasih!!', 'Kok kamu tahu aku suka ini? Makasih banget!'],
      like: ['Makasih ya, enak nih.', 'Wah, pas banget lagi pengen.'],
      neutral: ['Oh, makasih.', 'Makasih ya.'],
      hate: ['Eh... makasih. Tapi aku kurang suka ini, hehe.', 'Hmm, bukan seleraku sih. Tapi makasih.'],
    };
    let line = pick(L[taste]);
    if (key === 'belimbing' && taste !== 'love') line = 'Belimbing Depok! Khas banget. Makasih!';
    if (bday) line = (taste === 'hate' ? 'Kamu ingat ulang tahunku... ' : 'Kamu ingat ulang tahunku?! ') + line;
    sfx(taste === 'hate' ? 'bad' : 'gift'); changed();
    return { line, taste, pts, bday };
  };
  G.buyGift = (key, n = 1) => {
    const g = D.GIFTS[key]; if (!g) return;
    if (!spend(g.price * n, 'hadiah')) return;
    G.S.inv[key] = (G.S.inv[key] || 0) + n; sfx('coin'); changed();
  };

  /* ---------- obrolan bertopik ---------- */
  const KAMPUNG = {
    Medan: 'Aku dari Medan. Kangen bika ambon sama mi gomak.', Padang: 'Dari Padang. Rendang di sini kurang pedas, hehe.', Palembang: 'Palembang! Kangen pempek kapal selam.',
    Bandung: 'Bandung, deket. Tapi tetap aja kangen batagor Kingsley.', Yogyakarta: 'Jogja. Di sini semuanya kerasa cepet banget.', Surabaya: 'Suroboyo, rek! Kangen rujak cingur.',
    Makassar: 'Makassar. Coto di Depok belum ada yang nyamain.', Denpasar: 'Bali. Kalau libur pengen pulang, liat pantai.', Manado: 'Manado. Kangen tinutuan pagi-pagi.',
    Semarang: 'Semarang. Lumpianya juara.', Malang: 'Malang. Di sini panas banget dibanding Batu.', Pontianak: 'Pontianak, kota khatulistiwa. Jauh ya, hehe.',
  };
  G.TOPICS = [['kabar', 'Gimana kabarnya?'], ['kamar', 'Kamarnya gimana?'], ['kegiatan', 'Lagi sibuk apa?'], ['kampung', 'Cerita soal kampung halaman dong'], ['keluhan', 'Ada keluhan nggak?']];
  G.talkTopic = (tid, topic) => {
    const S = G.S, tn = S.tenants[tid]; if (!tn) return null;
    const d = G.day(), r = G.roomOf(tn), dt = G.date();
    let gain = 0;
    if (tn.lastTalk !== d) { tn.lastTalk = d; tn.lastSeen = d; gain = 20 + (tn.trait === 'ramah' ? 12 : 0); tn.fp = clamp((tn.fp || 0) + gain, 0, 1000); tn.sat = clamp(tn.sat + 2, 0, 100); S.stats.talks++; addXp(3); }
    tn.topics = tn.topics || {};
    if (gain === 0 && !tn.topics[topic + d]) { tn.fp = clamp((tn.fp || 0) + 4, 0, 1000); }
    tn.topics = { [topic + d]: true, ...Object.fromEntries(Object.entries(tn.topics).filter(([k]) => k.endsWith(String(d)))) };
    let line;
    if (topic === 'kabar') line = tn.sat >= 75 ? pick(['Baik banget! Lagi semangat.', 'Alhamdulillah sehat, kosnya bikin betah.']) : tn.sat >= 50 ? pick(['Biasa aja sih, lumayan.', 'Capek dikit, tapi aman.']) : pick(['Jujur lagi kurang mood...', 'Hmm, lagi banyak pikiran.']);
    else if (topic === 'kamar') {
      const miss = tn.prefs.filter(p => !G.prefMet(p, r, tn)).map(p => D.PREFS[p].label.toLowerCase());
      if (r.broken) line = `${r.broken} itu loh, ganggu banget.`;
      else if (r.rent > tn.budget) line = 'Kamarnya oke, cuma harganya agak berat buat aku.';
      else if (miss.length) line = `Enak kok. Cuma kalau ada ${miss.join(' sama ')}, pasti lebih betah.`;
      else if (r.clean < 45) line = 'Lagi agak kotor sih, nanti aku beresin. Atau... ada petugas kebersihan? Hehe.';
      else line = pick(['Udah pas banget sama yang aku cari!', 'Nyaman. Tidurku jadi nyenyak.']);
    } else if (topic === 'kegiatan') {
      if (tn.job === 'mhs' && tn.campus === 'Gunadarma') line = pick(['Lagi ngerjain tugas praktikum di Kampus D, yang gedung UFO itu.', 'Tadi naik angkot ke Kampus E Kelapa Dua, macetnya parah.', 'Lagi siapin PI, deadline-nya mepet.']);
      else if (tn.job === 'mhs' && ['uas', 'uts'].includes(dt.acad.id)) line = pick(LINES.uas);
      else line = pick(LINES[tn.job] || LINES.mhs);
    } else if (topic === 'kampung') line = KAMPUNG[tn.from] || `Aku dari ${tn.from}. Masih sering kangen masakan ibu.`;
    else {
      const noisy = G.tenantList().some(t => t !== tn && t.trait === 'berisik' && G.roomOf(t) && G.roomOf(t).b === r.b && G.roomOf(t).floor === r.floor);
      if (r.broken) line = `${r.broken} di kamarku, tolong dibenerin ya.`;
      else if (r.rent > tn.budget * 1.05) line = 'Sewanya kemahalan buat aku. Kalau bisa diturunin dikit...';
      else if (noisy) line = 'Tetangga sebelah suka berisik malam-malam. Bisa ditegur nggak?';
      else if (r.clean < 45) line = 'Kamar sama lorongnya mulai kotor.';
      else if (G.security() < 45) line = 'Agak was-was sama keamanan parkiran. CCTV atau satpam gitu?';
      else line = 'Nggak ada sih. Aman, aman.';
    }
    sfx('talk'); changed();
    return { line, gain };
  };

  /* ---------- grup WA kos ---------- */
  const BANTER = {
    mhs: ['Ada yang punya charger type-C? Pinjem bentar', 'Yang tadi pagi masak mi di dapur, gasnya lupa dimatiin wkwk', 'Bikun hari ini lama banget dateng', 'Info: perpus pusat buka sampai jam 9', 'Ada yang mau patungan pesen martabak?'],
    kary: ['KRL gangguan lagi guys, hati-hati yang ke Jakarta', 'Ada yang tahu servis laptop deket Margonda?', 'Titip paket ya kalau ada kurir'],
    kreatif: ['Yang punya tripod boleh pinjem?', 'WiFi lagi lemot nggak sih?'],
    nakes: ['Baru pulang jaga, maaf kalau berisik', 'Kalau ada yang demam, aku ada paracetamol'],
    bos: ['Ada yang minat magang di startup-ku?', 'Weekend ini aku traktir kopi deh'],
  };
  function postChat(from, text, replies, extra) {
    const S = G.S;
    const tn = from && S.tenants[from];
    S.chat.push(Object.assign({ id: uid(), t: S.t, from: from || 'system', name: tn ? tn.name : from === 'owner' ? S.owner : 'Info', text, replies: replies || null, answered: false }, extra || {}));
    if (S.chat.length > 80) S.chat.splice(0, S.chat.length - 80);
    S.chatUnread = (S.chatUnread || 0) + 1;
    changed();
  }
  G.postChat = postChat;
  G.replyChat = (mid, idx) => {
    const S = G.S, m = S.chat.find(x => x.id === mid); if (!m || m.answered || !m.replies) return;
    const rp = m.replies[idx]; if (!rp) return;
    m.answered = true;
    postChat('owner', rp.label);
    const tn = S.tenants[m.target || m.from];
    if (tn && rp.fp) tn.fp = clamp((tn.fp || 0) + rp.fp, 0, 1000);
    if (tn && rp.sat) tn.sat = clamp(tn.sat + rp.sat, 0, 100);
    if (rp.all) bumpAll(rp.all);
    if (tn) tn.lastSeen = G.day();
    if (rp.reply && tn) setTimeout(() => { if (G.S && G.S.tenants[tn.id]) postChat(tn.id, rp.reply); }, 900);
    S.chatUnread = 0; sfx('talk'); changed();
  };
  G.readChat = () => { G.S.chatUnread = 0; };

  /* ---------- aksi massal ---------- */
  G.maintainCost = () => G.roomList().filter(r => r.status === 'kosong' && (r.cond < 95 || r.broken) && !G.jobFor(r.id)).reduce((s, r) => s + G.repairCost(r) * 0.9, 0);
  G.maintainAll = () => {
    const rs = G.roomList().filter(r => r.status === 'kosong' && (r.cond < 95 || r.broken) && !G.jobFor(r.id)); if (!rs.length) return;
    if (!spend(G.maintainCost(), 'perbaikan')) return;
    rs.forEach(r => { r.cond = 100; if (r.broken) { r.broken = null; const t = G.tenantOf(r); if (t) t.sat = clamp(t.sat + 4, 0, 100); } });
    toast(`Kontraktor merawat ${rs.length} kamar sekaligus.`, 'wrench', 'good'); sfx('build'); addXp(5); changed();
  };
  G.cleanAllCost = () => G.roomList().filter(r => r.status === 'kosong' && r.clean < 90).length * 60e3;
  G.cleanAll = () => {
    const rs = G.roomList().filter(r => r.status === 'kosong' && r.clean < 90); if (!rs.length) return;
    if (!spend(G.cleanAllCost(), 'kebersihan')) return;
    rs.forEach(r => { r.clean = 100; }); toast(`${rs.length} kamar dibersihkan jasa cleaning.`, 'broom', 'good'); sfx('clean'); changed();
  };
  G.kerjaBakti = () => {
    const S = G.S; if (S.lastBakti === G.day()) { toast('Kerja bakti sudah dilakukan hari ini.', 'broom', 'bad'); return; }
    if (!spend(300e3, 'kebersihan')) return;
    S.lastBakti = G.day();
    G.roomList().forEach(r => { if (r.status !== 'gudang') r.clean = Math.min(100, r.clean + 30); });
    bumpAll(-3); fpAll(8); repAdd(0.02);
    postChat(null, 'Kerja bakti selesai! Makasih semuanya, kos jadi kinclong.');
    toast('Kerja bakti! Semua kamar lebih bersih, penghuni agak capek.', 'broom', 'good'); sfx('clean'); changed();
  };
  G.massUpgradeInfo = (bid, key) => {
    const u = D.UPGRADES[key], b = G.bld(bid); if (!u || !b) return { rooms: [], cost: 0 };
    const rooms = b.rooms.flat().map(id => G.S.rooms[id]).filter(r => r.status === 'kosong' && !r.ups[key] && !G.jobFor(r.id) && (!u.req || r.ups[u.req]));
    return { rooms, cost: Math.round(rooms.length * u.cost * 1.1) };
  };
  G.massUpgrade = (bid, key) => {
    const u = D.UPGRADES[key]; if (!u || (u.level || 1) > G.S.level) return;
    const info = G.massUpgradeInfo(bid, key); if (!info.rooms.length) return;
    if (!spend(info.cost, 'upgrade')) return;
    info.rooms.forEach(r => addJob({ type: 'install', room: r.id, up: key, hours: u.hours + 2, tukang: false, label: `${u.name} (${r.num})` }));
    toast(`Kontraktor memasang ${u.name} di ${info.rooms.length} kamar.`, u.icon, 'good'); sfx('build');
  };

  /* =========================================================
     PEKERJAAN
     ========================================================= */
  function addJob(o) { o.id = uid(); o.start = G.S.t; o.end = G.S.t + Math.round(o.hours * 60); G.S.jobs.push(o); changed(); }
  function needTukang() {
    if (G.freeTukang() < 1) { toast('Semua tukang sedang sibuk. Rekrut tukang lagi atau tunggu.', 'hammer', 'bad'); sfx('bad'); return false; }
    return true;
  }
  G.renovCost = r => Math.round(2.5e6 * G.roomLot(r).mult);
  G.renovate = roomId => {
    const r = G.S.rooms[roomId]; if (!r || r.status !== 'gudang') return;
    if (!needTukang() || !spend(G.renovCost(r), 'renovasi')) return;
    r.status = 'renov';
    addJob({ type: 'renov', room: r.id, hours: 12, tukang: true, label: 'Renovasi ' + r.num });
    toast(`Tukang mulai merenovasi Kamar ${r.num}.`, 'hammer'); sfx('build');
  };
  G.repairCost = r => Math.round(150e3 + (100 - r.cond) * 15e3 + (r.broken ? 400e3 : 0));
  G.repair = roomId => {
    const r = G.S.rooms[roomId]; if (!r || G.jobFor(roomId)) return;
    if (!needTukang() || !spend(G.repairCost(r), 'perbaikan')) return;
    addJob({ type: 'repair', room: r.id, hours: r.broken ? 3 : 2, tukang: true, label: 'Perbaiki ' + r.num });
    sfx('build');
  };
  G.install = (roomId, key) => {
    const r = G.S.rooms[roomId], u = D.UPGRADES[key];
    if (!r || !u || r.ups[key] || r.status !== 'kosong' || G.jobFor(roomId)) return;
    if ((u.level || 1) > G.S.level) return;
    if (u.req && !r.ups[u.req]) { toast(`Butuh ${D.UPGRADES[u.req].name} dulu.`, 'warn', 'bad'); return; }
    if (!needTukang() || !spend(u.cost, 'upgrade')) return;
    addJob({ type: 'install', room: r.id, up: key, hours: u.hours, tukang: true, label: `Pasang ${u.name} (${r.num})` });
    sfx('build');
  };
  G.cleanCost = 75e3;
  G.clean = roomId => {
    const r = G.S.rooms[roomId]; if (!r || r.status === 'gudang' || r.clean >= 99) return;
    if (!spend(G.cleanCost, 'kebersihan')) return;
    r.clean = 100; sfx('clean'); changed();
  };
  G.setRent = (roomId, v) => { const r = G.S.rooms[roomId]; if (!r) return; r.rent = roundRent(v); changed(); };

  G.floorInfo = b => {
    const next = b.floors + 1, F = D.FLOORS[next];
    if (!F) return null;
    return { next, cost: Math.round(F.cost * G.lotDef(b.lot).mult), days: F.days, level: F.level, busy: G.S.jobs.find(j => j.type === 'floor' && j.b === b.id) };
  };
  G.buildFloor = bid => {
    const b = G.bld(bid); const f = b && G.floorInfo(b);
    if (!f || f.busy) return;
    if (f.level > G.S.level) { toast(`Butuh Level ${f.level}.`, 'lock', 'bad'); return; }
    if (!spend(f.cost, 'bangunan')) return;
    addJob({ type: 'floor', b: b.id, hours: f.days * 24, tukang: false, label: `Lantai ${f.next} ${b.name}` });
    toast(`Kontraktor mulai membangun lantai ${f.next}. Selesai ${f.days} hari lagi.`, 'hammer'); sfx('build');
    log(`Mulai bangun lantai ${f.next} di ${b.name}.`, 'hammer');
  };
  G.lotValue = ls => { const d = G.lotDef(ls.id); return d.price * (1 + 0.006 * Math.floor((G.day() - ls.boughtDay) / 30)); };
  G.buyLot = id => {
    const d = G.lotDef(id), ls = G.lotState(id);
    if (!d || ls.owned) return;
    if (d.level > G.S.level) { toast(`Butuh Level ${d.level}.`, 'lock', 'bad'); return; }
    if (!spend(d.price, 'tanah')) return;
    ls.owned = true; ls.boughtDay = G.day(); G.S.stats.lotsBought++;
    addXp(80); toast(`Tanah ${d.name} resmi milikmu!`, 'scroll', 'good'); sfx('level');
    log(`Membeli tanah ${d.name} (${d.area}) seharga ${D.rp(d.price)}.`, 'scroll');
  };
  G.buildCost = id => Math.round(D.BUILD.cost * G.lotDef(id).mult);
  G.buildKos = id => {
    const d = G.lotDef(id);
    if (!G.ownsLot(id) || G.S.buildings.some(b => b.lot === id) || G.S.jobs.some(j => j.type === 'build' && j.lot === id)) return;
    if (!spend(G.buildCost(id), 'bangunan')) return;
    const used = G.S.buildings.map(b => b.name).concat(G.S.jobs.filter(j => j.type === 'build').map(j => j.name));
    const name = D.KOS_NAMES.find(n => !used.includes(n)) || ('Kos ' + (G.S.buildings.length + 1));
    addJob({ type: 'build', lot: id, name, hours: D.BUILD.days * 24, tukang: false, label: `${name} (${d.name})` });
    toast(`${name} mulai dibangun di ${d.name}. Selesai ${D.BUILD.days} hari lagi.`, 'hammer'); sfx('build');
  };
  function completeJob(j) {
    const S = G.S, r = j.room ? S.rooms[j.room] : null;
    switch (j.type) {
      case 'renov':
        r.status = 'kosong'; r.cond = 95; r.clean = 95; r.rent = roundRent(G.marketRent(r));
        S.stats.renov++; addXp(20);
        toast(`Kamar ${r.num} selesai direnovasi dan siap disewakan!`, 'hammer', 'good'); log(`Kamar ${r.num} selesai direnovasi.`, 'hammer');
        break;
      case 'repair':
        r.cond = 100; r.broken = null; addXp(5);
        toast(`Kamar ${r.num} sudah diperbaiki.`, 'wrench', 'good');
        { const tn = G.tenantOf(r); if (tn) tn.sat = clamp(tn.sat + 4, 0, 100); }
        break;
      case 'install':
        r.ups[j.up] = true; S.stats.upgrades++; addXp(8);
        toast(`${D.UPGRADES[j.up].name} terpasang di Kamar ${r.num}.`, D.UPGRADES[j.up].icon, 'good');
        { const tn = G.tenantOf(r); if (tn) tn.sat = clamp(tn.sat + 6, 0, 100); }
        break;
      case 'floor': {
        const b = G.bld(j.b); addFloor(b); S.stats.floorsBuilt++; addXp(60);
        toast(`Lantai ${b.floors} ${b.name} selesai! ${b.rpf} kamar baru siap.`, 'house', 'good'); log(`Lantai ${b.floors} ${b.name} selesai dibangun.`, 'house'); sfx('level');
        break;
      }
      case 'build': {
        const b = addBuilding(j.lot, j.name); addFloor(b); S.stats.buildingsBuilt++; addXp(120);
        toast(`${b.name} selesai dibangun!`, 'house', 'good'); log(`${b.name} resmi berdiri di ${G.lotDef(j.lot).name}.`, 'house'); sfx('level');
        emit('building', b.id);
        break;
      }
    }
  }
  G.jobProgress = j => clamp((G.S.t - j.start) / (j.end - j.start), 0, 1);

  /* ---------- fasilitas & staf ---------- */
  G.buyFacility = (k, quiet) => {
    const f = D.FACILITIES[k]; if (!f || G.S.facilities[k]) return false;
    if ((f.level || 1) > G.S.level) { toast(`Butuh Level ${f.level}.`, 'lock', 'bad'); return false; }
    if (!spend(f.cost, 'fasilitas')) return false;
    G.S.facilities[k] = true; addXp(15);
    G.tenantList().forEach(t => { t.sat = clamp(t.sat + (t.prefs.some(p => D.PREFS[p].fac === k) ? 10 : 3), 0, 100); });
    if (!quiet) { toast(`${f.name} sudah tersedia!`, f.icon, 'good'); sfx('level'); }
    log(`Fasilitas baru: ${f.name}.`, f.icon); changed();
    return true;
  };
  G.hire = k => {
    const s = D.STAFF[k]; if (!s) return;
    if ((s.level || 1) > G.S.level) { toast(`Butuh Level ${s.level}.`, 'lock', 'bad'); return; }
    if (G.S.staff[k] >= s.max) { toast('Sudah maksimal.', 'warn', 'bad'); return; }
    G.S.staff[k]++; toast(`${s.name} baru bergabung. Gaji ${D.rp(s.salary)}/bln.`, 'people', 'good'); sfx('click'); changed();
  };
  G.fire = k => {
    if (G.S.staff[k] <= 0) return;
    if (k === 'tukang' && G.freeTukang() < 1) { toast('Tukang sedang bekerja semua. Tunggu selesai dulu.', 'hammer', 'bad'); return; }
    G.S.staff[k]--; toast(`${D.STAFF[k].name} diberhentikan.`, 'scroll'); changed();
  };

  /* ---------- keuangan ---------- */
  G.loanBalance = l => l.monthly * l.left;
  G.takeLoan = id => {
    const d = D.LOANS.find(l => l.id === id); if (!d || d.level > G.S.level) return;
    if (G.S.loans.length >= 2) { toast('Maksimal 2 pinjaman aktif.', 'coin', 'bad'); return; }
    const monthly = Math.round(d.amount * (1 + d.rate * d.months) / d.months);
    G.S.loans.push({ id: uid(), name: d.name, amount: d.amount, monthly, left: d.months });
    earn(d.amount, 'pinjaman'); toast(`Pinjaman ${D.rp(d.amount)} cair. Cicilan ${D.rp(monthly)}/bln.`, 'coin', 'good'); sfx('coin');
    log(`Ambil ${d.name} ${D.rp(d.amount)}.`, 'coin'); changed();
  };
  G.payoffCost = l => Math.round(G.loanBalance(l) * 0.93);
  G.payLoan = lid => {
    const l = G.S.loans.find(x => x.id === lid); if (!l) return;
    if (!spend(G.payoffCost(l), 'cicilan')) return;
    G.S.loans = G.S.loans.filter(x => x !== l); toast('Pinjaman lunas!', 'check', 'good'); sfx('level'); changed();
  };
  G.depoIn = n => { n = Math.min(n, G.S.money); if (n <= 0) return; G.S.money -= n; G.S.depo += n; sfx('coin'); changed(); };
  G.depoOut = n => { n = Math.min(n, G.S.depo); if (n <= 0) return; G.S.depo -= n; G.S.money += n; sfx('coin'); changed(); };
  G.stockBuy = n => { const st = G.S.stock; n = Math.min(n, G.S.money); if (n <= 0) return; G.S.money -= n; st.units += n / st.price; st.cost += n; sfx('coin'); changed(); };
  G.stockSell = frac => {
    const st = G.S.stock; if (st.units <= 0) return;
    const u = st.units * frac, val = u * st.price;
    st.cost -= st.cost * frac; st.units -= u; if (st.units < 1e-6) { st.units = 0; st.cost = 0; }
    G.S.money += Math.round(val); sfx('coin'); changed();
  };
  G.assets = () => {
    const S = G.S;
    let a = S.money + S.depo + S.stock.units * S.stock.price;
    S.lots.forEach(l => { if (l.owned && G.lotDef(l.id).price) a += G.lotValue(l); });
    S.buildings.forEach(b => { a += b.floors * 25e6 * G.lotDef(b.lot).mult; });
    G.roomList().forEach(r => { for (const k in r.ups) if (r.ups[k]) a += D.UPGRADES[k].cost * 0.5; });
    for (const k in S.facilities) a += D.FACILITIES[k].cost * 0.5;
    S.loans.forEach(l => { a -= G.loanBalance(l); });
    return Math.round(a);
  };
  G.billBreakdown = () => {
    const S = G.S; let util = 0;
    G.roomList().forEach(r => {
      if (r.status === 'gudang') return;
      if (r.tenant) { util += 120e3; for (const k in r.ups) if (r.ups[k] && D.UPGRADES[k].bill) util += D.UPGRADES[k].bill; }
      else util += 25e3;
    });
    const pajak = S.buildings.reduce((s, b) => s + 250e3 * G.lotDef(b.lot).mult * b.floors, 0);
    let gaji = 0; for (const k in S.staff) gaji += S.staff[k] * D.STAFF[k].salary;
    let fas = 0; for (const k in S.facilities) fas += D.FACILITIES[k].upkeep;
    const cicilan = S.loans.reduce((s, l) => s + l.monthly, 0);
    return { tagihan: util, pajak, gaji, fasilitas: fas, cicilan, total: util + pajak + gaji + fas + cicilan };
  };
  G.monthlyEstimate = () => {
    const S = G.S;
    const rent = G.tenantList().reduce((s, t) => s + (G.roomOf(t) ? G.roomOf(t).rent : 0), 0);
    const n = G.tenantCount();
    let side = 0;
    for (const k in S.facilities) { const f = D.FACILITIES[k]; if (f.income) side += n * (f.income[0] + f.income[1]) / 2 * 30; }
    const bills = G.billBreakdown();
    return { income: rent + side, rent, side, bills: bills.total, net: rent + side - bills.total };
  };

  /* =========================================================
     LOOP WAKTU
     ========================================================= */
  G.paused = () => !G.S || G.S.speed === 0 || G.queue.length > 0 || G.hold;
  G.setSpeed = i => { G.S.speed = clamp(i, 0, D.SPEEDS.length - 1); changed(); };
  G.tick = () => {
    if (G.paused()) return;
    const steps = D.SPEEDS[G.S.speed];
    for (let i = 0; i < steps; i++) { step(); if (G.queue.length) break; }
  };
  function step() {
    const S = G.S;
    S.t += D.STEP_MIN;
    for (const j of S.jobs.slice()) if (S.t >= j.end) { S.jobs.splice(S.jobs.indexOf(j), 1); completeJob(j); changed(); }
    if (S.t % 60 === 0) { onHour(); G.hooks.hour.forEach(f => f(G.hour())); }
    if (S.t % 1440 === 0) { onDay(); G.hooks.day.forEach(f => f(G.day())); }
  }

  function onHour() {
    const S = G.S, h = G.hour(), d = G.day();
    const before = S.applicants.length;
    S.applicants = S.applicants.filter(a => a.until > S.t);
    if (before !== S.applicants.length) changed();

    if (h >= 7 && h <= 21) {
      const cap = Math.min(9, 3 + Math.floor(G.roomCount() / 5));
      if (S.applicants.length < cap) {
        const empty = G.emptyRooms().length, acad = G.date().acad;
        let p = 0.06 + (S.rep - 3) * 0.03 + Object.keys(S.facilities).length * 0.006 + Math.min(empty, 8) * 0.012 + (S.boostUntil > S.t ? 0.2 : 0);
        if (acad.id === 'maba') p += 0.08;
        if (G.isRain()) p *= S.weather === 'badai' ? 0.4 : 0.7;
        if (empty === 0) p *= 0.35;
        if (chance(clamp(p, 0.02, 0.5))) spawnApplicant();
      }
    }
    if (h >= 8 && h <= 23 && !G.silent && G.tenantCount() && chance(0.1)) {
      const t = pick(G.tenantList()), pool = BANTER[t.job] || BANTER.mhs;
      const msg = G.isRain() && chance(0.3) ? pick(['Hujan deres banget, jemuran udah diangkat belum?', 'Ada yang mau titip gorengan? Mumpung hujan']) : pick(pool);
      postChat(t.id, msg, chance(0.5) ? [{ label: pick(['Wkwk siap', 'Mantap!', 'Noted ya']), fp: 4, reply: pick(['Hehe', 'Sip!', 'Makasih']) }] : null);
    }
    if (h === 8) { collectRent(); birthdays(); }
    if (h === 9) festivals();
    if (h === 10 && d >= S.nextEventDay && G.tenantCount() > 0) { S.nextEventDay = d + ri(2, 4); if (!G.silent) randomEvent(); }
    if (h === 20) dailyIncome();
  }

  function payRent(tn) {
    const S = G.S, r = G.roomOf(tn); if (!r) return;
    earn(r.rent, 'sewa'); S.stats.rentTotal += r.rent;
    tn.due += 30; tn.late = null; addXp(8);
    float(r.id, '+' + D.rp(r.rent)); sfx('coin');
    if (tn.trait === 'royal' && chance(0.2)) { const b = roundRent(r.rent * 0.1); earn(b, 'bonus'); log(`${tn.name} kasih bonus ${D.rp(b)}. Baik banget!`, 'gift'); }
    changed();
  }
  function collectRent() {
    const S = G.S, d = G.day();
    for (const tn of G.tenantList()) {
      if (tn.late) {
        if (tn.late.grace && d >= tn.late.grace) {
          if (G.silent || chance(0.85)) { payRent(tn); log(`${tn.name} akhirnya bayar sewa.`, 'coin'); }
          else if (S.staff.admin) { payRent(tn); tn.sat = clamp(tn.sat - 4, 0, 100); }
          else { tn.late.grace = null; G.queue.push(lateEvent(tn, true)); }
        }
        continue;
      }
      if (d < tn.due) continue;
      let p = tn.trait === 'telat' ? 0.4 : 0.05;
      if (tn.sat < 35) p += 0.15;
      p *= Math.max(0.3, 1 - G.hearts(tn) * 0.07);
      if (!G.silent && chance(p)) {
        if (S.staff.admin) { payRent(tn); tn.sat = clamp(tn.sat - 3, 0, 100); log(`Admin menagih sewa ${tn.name} yang telat lewat WA.`, 'chat'); }
        else { tn.late = { since: d, grace: null }; G.queue.push(lateEvent(tn, false)); }
      } else payRent(tn);
    }
  }
  function birthdays() {
    G.tenantList().filter(G.isBirthday).forEach(tn => {
      toast(`Hari ini ${first(tn.name)} (Kamar ${G.roomOf(tn).num}) ulang tahun! Hadiah hari ini nilainya 4×.`, 'cake', 'good');
      log(`${tn.name} berulang tahun.`, 'cake');
      postChat(null, `Hari ini ${first(tn.name)} (Kamar ${G.roomOf(tn).num}) ulang tahun!`, [{ label: `Selamat ulang tahun, ${first(tn.name)}!`, fp: 30, sat: 4, reply: 'Makasih banyak!! Terharu banget diinget.' }, { label: 'Nanti malam tiup lilin bareng di gazebo!', fp: 45, sat: 6, all: 2, reply: 'Seriusan?! Kalian terbaik!' }], { target: tn.id });
    });
  }
  function dailyIncome() {
    const S = G.S, n = G.tenantCount(); if (!n) return;
    let total = 0;
    for (const k in S.facilities) {
      const f = D.FACILITIES[k]; if (!f.income) continue;
      let v = n * rnd(f.income[0], f.income[1]);
      if (G.isRain()) v *= k === 'laundry' ? 1.6 : 1.25;
      earn(v, k); total += v;
    }
    if (total) changed();
  }

  function targetSat(tn, r) {
    const S = G.S;
    let s = 55;
    tn.prefs.forEach(p => { s += G.prefMet(p, r, tn) ? 9 : -9; });
    s += (r.cond - 70) * 0.35;
    s += (r.clean - 60) * 0.3;
    s += Math.min(Object.keys(S.facilities).length * 2, 14);
    s += clamp((tn.budget - r.rent) / tn.budget * 70, -45, 15);
    s += G.hearts(tn) * 1.2;
    if (r.broken) s -= 18;
    if (S.staff.satpam) s += 3;
    if (S.facilities.taman) s += 3;
    if (tn.trait === 'cerewet') s -= 6;
    if (tn.trait === 'santai') s += 6;
    return clamp(s, 0, 100);
  }
  G.targetSat = targetSat;

  function rollWeather() {
    const S = G.S, dt = G.date(), season = dt.season;
    const rain = chance(D.RAIN_CHANCE[season]);
    if (rain) S.weather = season === 'hujan' && chance(0.22) ? 'badai' : 'hujan';
    else S.weather = chance(0.3) ? 'mendung' : 'cerah';
  }

  function onDay() {
    const S = G.S, d = G.day(), dt = G.date();
    rollWeather();
    const rooms = G.roomList();
    for (const r of rooms) {
      if (r.status === 'gudang') continue;
      const tn = G.tenantOf(r);
      if (tn) { r.clean -= rnd(5, 10) * (tn.trait === 'rapi' ? 0.5 : 1); r.cond -= rnd(0.4, 1.1); }
      else { r.clean -= rnd(0.5, 2); r.cond -= rnd(0.05, 0.25); }
      if (S.weather === 'badai') r.cond -= rnd(0, 0.8);
      r.clean = clamp(r.clean, 0, 100); r.cond = clamp(r.cond, 0, 100);
      if (tn && !r.broken) {
        if (r.ups.ac && chance(dt.season === 'kemarau' ? 0.018 : 0.01)) r.broken = 'AC mati';
        else if (r.ups.kmdalam && chance(0.01)) r.broken = 'Kran bocor';
        else if (chance(0.004 + (100 - r.cond) / 5000 + (S.weather === 'badai' ? 0.01 : 0))) r.broken = pick(['Lampu mati', 'Pintu macet', 'Stop kontak rusak', 'Plafon rembes']);
        if (r.broken) {
          toast(`Kamar ${r.num}: ${r.broken}! Panggil tukang.`, 'wrench', 'bad'); log(`Kamar ${r.num}: ${r.broken}.`, 'wrench');
          postChat(tn.id, `Permisi, ${r.broken.toLowerCase()} di kamar ${r.num}. Bisa tolong dicek?`, [{ label: 'Siap, aku panggilin tukang', fp: 8, sat: 2, reply: 'Makasih banyak!' }, { label: 'Sabar ya, lagi repot', fp: -6, sat: -3, reply: 'Oke deh...' }]);
        }
      }
    }
    const cap = S.staff.cleaner * 8;
    if (cap) rooms.filter(r => r.status !== 'gudang').sort((a, b) => a.clean - b.clean).slice(0, cap).forEach(r => { r.clean = Math.min(100, r.clean + 50); });

    const quiet = dt.acad.quiet;
    const noisy = G.tenantList().filter(t => t.trait === 'berisik');
    for (const tn of G.tenantList()) {
      const r = G.roomOf(tn); if (!r) { delete S.tenants[tn.id]; continue; }
      if (d - (tn.lastSeen == null ? tn.since : tn.lastSeen) > 6) tn.fp = Math.max(0, (tn.fp || 0) - 4);
      const t = targetSat(tn, r);
      tn.sat = clamp(tn.sat + (t - tn.sat) * (tn.trait === 'cerewet' ? 0.35 : 0.22), 0, 100);
      if (noisy.some(n => n !== tn && G.roomOf(n) && G.roomOf(n).b === r.b && G.roomOf(n).floor === r.floor)) tn.sat = clamp(tn.sat - (quiet ? 2.5 : 1), 0, 100);

      if (tn.leaving != null) {
        if (tn.leaveReason === 'kecewa' && tn.sat >= 50) { tn.leaving = null; tn.leaveReason = null; tn.unhappy = 0; toast(`${first(tn.name)} batal pindah. Dia mulai betah lagi.`, 'heart', 'good'); }
        else if (d >= tn.leaving) {
          const why = tn.leaveReason;
          moveOut(tn);
          if (why === 'kecewa') { repAdd(-0.1); toast(`${tn.name} pindah dari Kamar ${r.num} karena kecewa.`, 'door', 'bad'); }
          else { if (tn.sat > 70) repAdd(0.05); toast(`${tn.name} pamit dari Kamar ${r.num}. ${G.hearts(tn) >= 6 ? 'Dia memelukmu sebelum pergi.' : 'Terima kasih!'}`, 'door'); }
          log(`${tn.name} pindah dari Kamar ${r.num}.`, 'door');
        }
        continue;
      }
      if (tn.sat < 25) tn.unhappy++; else tn.unhappy = Math.max(0, tn.unhappy - 1);
      if (tn.unhappy >= 3) {
        tn.leaving = d + 5; tn.leaveReason = 'kecewa';
        toast(`${tn.name} (Kamar ${r.num}) kecewa dan akan pindah 5 hari lagi!`, 'warn', 'bad'); sfx('bad');
        log(`${tn.name} mengancam pindah.`, 'warn');
      } else if (d >= tn.stayUntil) {
        tn.leaving = d + 7; tn.leaveReason = 'selesai';
        toast(`${first(tn.name)} akan ${tn.job === 'mhs' ? 'wisuda dan ' : ''}pindah dalam 7 hari.`, tn.job === 'mhs' ? 'cap' : 'door');
      }
    }

    const tns = G.tenantList();
    if (tns.length) {
      const avg = tns.reduce((s, t) => s + t.sat, 0) / tns.length;
      const target = 1 + avg / 25 + (S.facilities.taman ? 0.15 : 0);
      S.rep = clamp(S.rep + (target - S.rep) * 0.04, 1, 5);
    }

    const st = S.stock;
    st.price = Math.max(50, st.price * Math.exp(0.0006 + 0.02 * gauss()));
    st.hist.push(Math.round(st.price * 100) / 100); if (st.hist.length > 90) st.hist.shift();

    if (d % 30 === 0) monthEnd();
    G.save(); changed();
  }

  function monthEnd() {
    const S = G.S;
    const b = G.billBreakdown();
    pay(b.tagihan, 'tagihan'); pay(b.pajak, 'pajak'); pay(b.gaji, 'gaji'); pay(b.fasilitas, 'fasilitas');
    if (b.cicilan) pay(b.cicilan, 'cicilan');
    S.loans.forEach(l => { l.left--; });
    S.loans.filter(l => l.left <= 0).forEach(l => log(`${l.name} lunas.`, 'check'));
    S.loans = S.loans.filter(l => l.left > 0);
    let bunga = 0;
    if (S.depo > 0) { bunga = Math.round(S.depo * 0.004); S.depo += bunga; }
    const inc = sum(S.month.inc), exp = sum(S.month.exp);
    const dt = G.date(S.t - 1440);
    const report = { label: `${dt.month} Tahun ${dt.y}`, inc: Object.assign({}, S.month.inc), exp: Object.assign({}, S.month.exp), bunga, net: inc - exp, money: S.money, tenants: G.tenantCount(), rooms: G.roomCount(), rep: S.rep };
    S.history.push({ label: dt.mshort, inc, exp });
    if (S.history.length > 24) S.history.shift();
    S.month = { inc: {}, exp: {} };
    log(`Tutup buku ${report.label}: ${report.net >= 0 ? 'untung' : 'rugi'} ${D.rp(Math.abs(report.net))}.`, 'scroll');
    if (S.money < 0) {
      S.debtMonths++; repAdd(-0.2);
      toast('Kas minus! Segera cari pemasukan atau ambil pinjaman.', 'warn', 'bad'); sfx('bad');
      if (S.debtMonths >= 3 && !S.sandbox && !G.silent) G.queue.push(bankruptEvent());
    } else S.debtMonths = 0;
    if (S.settings.report && !G.silent) G.queue.push({ type: 'report', data: report });
  }

  /* =========================================================
     FESTIVAL & KALENDER
     ========================================================= */
  const bumpAll = v => G.tenantList().forEach(t => { t.sat = clamp(t.sat + v, 0, 100); });
  const fpAll = v => G.tenantList().forEach(t => { t.fp = clamp((t.fp || 0) + v, 0, 1000); t.lastSeen = G.day(); });
  const bump = (tn, v) => { if (G.S.tenants[tn.id]) tn.sat = clamp(tn.sat + v, 0, 100); };
  function festivals() {
    const S = G.S, dt = G.date(), n = G.tenantCount();
    const once = key => { const k = key + dt.y; if (S.festDone[k]) return false; S.festDone[k] = true; return true; };
    if (G.silent) return;
    if (dt.m === 8 && dt.d === 1 && once('maba')) {
      G.queue.push({ type: 'event', npc: 'rt', name: 'Pak RT', title: 'Musim maba dimulai', text: 'Gang Kukusan mulai ramai sama maba berjaket kuning yang bawa koper ke mana-mana. Mau pasang spanduk "TERIMA KOS" di mulut gang?', choices: [
        { label: 'Pasang spanduk besar', cost: 1e6, hint: 'Calon penghuni membanjir 10 hari', fn: () => { pay(1e6, 'promosi'); S.boostUntil = S.t + 10 * 1440; } },
        { label: 'Tempel brosur di Stasiun UI', cost: 250e3, hint: 'Calon penghuni bertambah 4 hari', fn: () => { pay(250e3, 'promosi'); S.boostUntil = S.t + 4 * 1440; } },
        { label: 'Nggak usah', hint: 'Musim maba tetap bikin ramai', fn: () => { } },
      ] });
    }
    if (dt.m === 8 && dt.d === 17 && once('17an')) {
      G.queue.push({ type: 'event', npc: 'rt', name: 'Pak RT', title: 'Lomba 17 Agustus', text: 'Dirgahayu RI! Warga gang mengadakan lomba makan kerupuk, balap karung, dan panjat pinang. Kos kita mau ikut nyumbang?', choices: [
        { label: 'Sponsori hadiah lomba', cost: 1.5e6, hint: 'Penghuni senang, reputasi naik, akrab dengan semua', fn: () => { pay(1.5e6, 'lainnya'); bumpAll(8); fpAll(40); repAdd(0.12); } },
        { label: 'Kirim penghuni ikut lomba', hint: 'Sedikit lebih akrab', fn: () => { bumpAll(3); fpAll(15); } },
        { label: 'Absen dulu', hint: 'Pak RT agak kecewa', fn: () => repAdd(-0.05) },
      ] });
    }
    if (dt.m === 4 && dt.d === 10 && once('lebaran') && n) {
      const cost = 150e3 * n;
      G.queue.push({ type: 'event', npc: 'owner', name: S.owner, title: 'Mudik Lebaran', text: 'Penghuni pada siap-siap mudik. Koper berjejer di lorong. Mau kasih bingkisan Lebaran sebelum mereka pulang kampung?', choices: [
        { label: 'Kasih parsel ke semua', cost, hint: 'Semua senang & makin akrab', fn: () => { pay(cost, 'hadiah'); bumpAll(8); fpAll(60); } },
        { label: 'Kirim ucapan di grup WA', hint: 'Sedikit lebih akrab', fn: () => fpAll(10) },
      ] });
    }
    if (dt.m === 12 && dt.d === 30 && once('tahunbaru') && n) {
      const cost = 100e3 * n + 500e3;
      G.queue.push({ type: 'event', npc: 'owner', name: S.owner, title: 'Malam tahun baru', text: 'Penghuni ngajak bakar-bakar jagung di halaman kos sambil nunggu kembang api dari arah Margonda.', choices: [
        { label: 'Siapkan jagung & sate', cost, hint: 'Pesta seru, semua akrab', fn: () => { pay(cost, 'lainnya'); bumpAll(7); fpAll(50); repAdd(0.05); } },
        { label: 'Izinkan, tapi patungan', hint: 'Cukup seru', fn: () => { bumpAll(3); fpAll(15); } },
        { label: 'Larang, takut berisik', hint: 'Penghuni kecewa', fn: () => bumpAll(-6) },
      ] });
    }
    if ((dt.m === 2 || dt.m === 8) && dt.d === 22 && once('wisuda' + dt.m)) {
      const grads = G.tenantList().filter(t => t.job === 'mhs' && G.day() - t.since > 240 && t.leaving == null);
      grads.slice(0, 2).forEach(t => { t.leaving = G.day() + 7; t.leaveReason = 'selesai'; });
      if (grads.length) toast(`Musim wisuda UI! ${grads.slice(0, 2).map(t => first(t.name)).join(' & ')} lulus dan akan pindah minggu depan.`, 'cap', 'good');
    }
  }

  /* =========================================================
     EVENT ACAK
     ========================================================= */
  const tenantAlive = tn => () => !!G.S.tenants[tn.id];
  const numOf = tn => (G.roomOf(tn) ? G.roomOf(tn).num : '?');

  function lateEvent(tn, second) {
    const r = G.roomOf(tn);
    const choices = [
      { label: 'Tagih dengan tegas', hint: 'Biasanya langsung bayar, tapi dia kesal', fn: () => {
        if (chance(second ? 0.6 : 0.8)) { payRent(tn); bump(tn, -8); toast(`${first(tn.name)} membayar sewa.`, 'coin', 'good'); }
        else { bump(tn, -12); tn.late = { since: G.day(), grace: G.day() + 3 }; toast(`${first(tn.name)} belum bisa bayar, janji 3 hari lagi.`, 'clock', 'bad'); }
      } },
    ];
    if (!second) choices.push({ label: 'Kasih waktu 5 hari', hint: 'Dia berterima kasih', fn: () => { tn.late = { since: G.day(), grace: G.day() + 5 }; bump(tn, 5); tn.fp = clamp((tn.fp || 0) + 15, 0, 1000); } });
    choices.push({ label: 'Minta keluar', hint: 'Kamar kosong lagi, reputasi turun sedikit', danger: true, fn: () => G.evict(tn.id, true) });
    return { type: 'event', who: tn.id, name: tn.name, title: second ? 'Masih belum bayar' : 'Sewa telat', valid: tenantAlive(tn),
      text: second ? `Maaf banget... sewa ${D.rp(r.rent)} belum bisa aku bayar. Batas waktunya udah lewat, aku tahu.` : `Bu/Pak, sewa ${D.rp(r.rent)} bulan ini boleh telat dikit? Kiriman dari ${tn.from || 'rumah'} belum masuk.`, choices };
  }
  function bankruptEvent() {
    return { type: 'event', npc: 'owner', name: G.S.owner, title: 'Hampir bangkrut', text: 'Kas kos sudah minus 3 bulan berturut-turut. Bank mulai menelepon tiap pagi.', choices: [
      { label: 'Jual aset & mulai lagi', hint: 'Game baru', danger: true, fn: () => emit('restart') },
      { label: 'Lanjut pakai Mode Sandbox', hint: 'Kas +Rp50jt, save ditandai sandbox', fn: () => { G.S.sandbox = true; earn(50e6, 'sandbox'); G.S.debtMonths = 0; } },
      { label: 'Coba bertahan', hint: 'Kalau terus minus, peringatan ini muncul lagi', fn: () => { } },
    ] };
  }

  function randomEvent() {
    const S = G.S, tns = G.tenantList(); if (!tns.length) return;
    const A = pick(tns), dt = G.date();
    const pool = [];
    const noisy = tns.filter(t => t.trait === 'berisik');
    if (noisy.length && tns.length >= 2) pool.push([dt.acad.quiet ? 8 : 3, () => {
      const n = pick(noisy), c = pick(tns.filter(t => t !== n));
      return { who: c.id, name: c.name, title: 'Tetangga berisik', valid: () => tenantAlive(n)() && tenantAlive(c)(),
        text: `${dt.acad.quiet ? 'Lagi ' + dt.acad.name.toLowerCase() + ' nih. ' : ''}${G.util.first(n.name)} di Kamar ${numOf(n)} genjrengan gitar sampai jam 2 pagi. Aku nggak bisa tidur.`,
        choices: [
          { label: `Tegur ${first(n.name)}`, hint: 'Pelapor senang, yang ditegur agak kesal', fn: () => { bump(c, 10); bump(n, -10); } },
          { label: 'Pasang peredam suara', cost: 1.5e6, hint: 'Dua-duanya senang', fn: () => { pay(1.5e6, 'perbaikan'); bump(c, 8); bump(n, 4); } },
          { label: 'Biarkan saja', hint: 'Pelapor kecewa', fn: () => bump(c, -14) },
        ] };
    }]);
    if (!S.facilities.cctv && !S.staff.satpam) pool.push([3, () => ({
      who: A.id, name: A.name, title: 'Helm hilang!', valid: tenantAlive(A),
      text: 'Helmku hilang dari parkiran semalam! Padahal baru beli bulan lalu.',
      choices: [
        { label: 'Ganti rugi', cost: 350e3, hint: 'Penghuni lega', fn: () => { pay(350e3, 'lainnya'); bump(A, 8); } },
        ...(S.level >= 3 ? [{ label: 'Pasang CCTV sekarang', cost: D.FACILITIES.cctv.cost, hint: 'Mencegah kejadian berikutnya', fn: () => { G.buyFacility('cctv', true); bump(A, 5); } }] : []),
        { label: 'Minta maaf saja', hint: 'Penghuni kesal, reputasi turun', fn: () => { bump(A, -12); repAdd(-0.08); } },
      ] })]);
    pool.push([G.isRain() ? 6 : 0.5, () => {
      const b = pick(S.buildings);
      return { npc: 'owner', name: S.owner, title: 'Atap bocor', text: `Hujan deras khas Depok semalam bikin atap ${b.name} bocor di beberapa titik. Ember sudah dipasang di lorong.`, choices: [
        { label: 'Panggil tukang atap', cost: 2e6, hint: 'Kondisi kamar aman', fn: () => pay(2e6, 'perbaikan') },
        { label: 'Tambal seadanya', cost: 400e3, hint: 'Kondisi kamar turun sedikit', fn: () => { pay(400e3, 'perbaikan'); G.roomList().filter(r => r.b === b.id).forEach(r => { r.cond = clamp(r.cond - 6, 0, 100); }); } },
        { label: 'Nanti saja', hint: 'Kamar rusak, penghuni kesal', fn: () => { G.roomList().filter(r => r.b === b.id).forEach(r => { r.cond = clamp(r.cond - 18, 0, 100); const t = G.tenantOf(r); if (t) bump(t, -8); }); } },
      ] };
    }]);
    pool.push([2, () => ({ npc: 'rt', name: 'Pak RT', title: 'Iuran warga', text: 'Assalamualaikum. Mau minta iuran keamanan dan kebersihan lingkungan bulan ini, buat gaji hansip sama tukang sampah.', choices: [
      { label: 'Bayar iuran', cost: 500e3, hint: 'Hubungan dengan warga baik', fn: () => { pay(500e3, 'lainnya'); repAdd(0.05); } },
      { label: 'Tolak', hint: 'Reputasi turun', fn: () => repAdd(-0.15) },
    ] })]);
    pool.push([2, () => ({ who: A.id, name: A.name, title: 'Oleh-oleh', valid: tenantAlive(A), text: `Aku baru balik dari ${A.from || 'kampung'}. Ini ada oleh-oleh buat kamu!`, choices: [
      { label: 'Terima dengan senang hati', hint: 'Makin akrab', fn: () => { bump(A, 5); A.fp = clamp((A.fp || 0) + 30, 0, 1000); } },
      { label: 'Bagikan ke semua penghuni', hint: 'Semua sedikit lebih senang', fn: () => bumpAll(3) },
    ] })]);
    pool.push([1.5, () => ({ npc: 'influencer', name: 'Mbak Kirana', title: 'Tawaran konten', text: 'Halo! Aku bikin konten "kos estetik Depok" di TikTok, followers-ku 200 ribu. Mau dibikinin review kos?', choices: [
      { label: 'Ambil paket promosi', cost: 2e6, hint: 'Calon penghuni membanjir 5 hari', fn: () => { pay(2e6, 'promosi'); S.boostUntil = S.t + 5 * 1440; repAdd(0.05); } },
      { label: 'Nggak dulu, makasih', hint: '—', fn: () => { } },
    ] })]);
    pool.push([2, () => ({ npc: 'pln', name: 'Petugas PLN', title: 'Listrik padam', text: 'Permisi, ada perbaikan gardu di Jalan Kukusan. Listrik padam sampai sore ya.', choices: [
      { label: 'Sewa genset', cost: 800e3, hint: 'Penghuni tetap nyaman', fn: () => { pay(800e3, 'lainnya'); bumpAll(2); } },
      { label: 'Bagikan lilin', cost: 100e3, hint: 'Semua agak kesal', fn: () => { pay(100e3, 'lainnya'); bumpAll(-5); } },
    ] })]);
    if (!S.flags.cat) pool.push([1.2, () => ({ npc: 'owner', name: S.owner, title: 'Kucing oranye', text: 'Seekor kucing oranye gendut tidur di keset depan pintu kos. Sudah tiga hari dia balik terus. Penghuni manggil dia "Oyen".', choices: [
      { label: 'Adopsi jadi maskot kos', cost: 300e3, hint: 'Oyen tinggal di halaman. Penghuni gemas.', fn: () => { pay(300e3, 'lainnya'); S.flags.cat = true; bumpAll(4); } },
      { label: 'Kasih makan sesekali', cost: 50e3, hint: 'Oyen tetap kucing jalanan', fn: () => pay(50e3, 'lainnya') },
    ] })]);
    pool.push([1.5, () => {
      const cost = 150e3 * tns.length;
      return { who: A.id, name: A.name, title: 'Makan bareng', valid: tenantAlive(A), text: 'Anak-anak kos pengen makan bareng akhir pekan ini. Pecel lele depan gang, gimana?', choices: [
        { label: 'Traktir semua', cost, hint: 'Semua senang & akrab, reputasi naik', fn: () => { pay(cost, 'lainnya'); bumpAll(7); fpAll(25); repAdd(0.05); } },
        { label: 'Patungan bareng', hint: 'Sedikit lebih akrab', fn: () => { bumpAll(2); fpAll(8); } },
        { label: 'Lain kali', hint: '—', fn: () => { } },
      ] };
    }]);
    const happy = tns.filter(t => t.sat > 75 || G.hearts(t) >= 5);
    if (happy.length) pool.push([2.5, () => {
      const h = pick(happy);
      return { who: h.id, name: h.name, title: 'Rekomendasi teman', valid: tenantAlive(h), text: 'Aku cerita soal kos ini di grup angkatan. Ada dua temanku yang mau lihat-lihat!', choices: [
        { label: 'Boleh banget!', hint: '2 calon penghuni datang', fn: () => { spawnApplicant(null, true); spawnApplicant(); repAdd(0.03); } },
      ] };
    }]);
    if (S.level >= 3) pool.push([1, () => ({ npc: 'rt', name: 'Pak RT', title: 'Kos baru di ujung gang', text: 'Ada kos baru di ujung gang. Promonya gila-gilaan: gratis WiFi plus laundry tiga bulan.', choices: [
      { label: 'Pasang spanduk & promo', cost: 1.5e6, hint: 'Calon penghuni tetap datang', fn: () => { pay(1.5e6, 'promosi'); S.boostUntil = S.t + 3 * 1440; } },
      { label: 'Fokus kualitas saja', hint: 'Penghuni lama dapat perhatian lebih', fn: () => bumpAll(2) },
    ] })]);
    if (dt.season === 'hujan') pool.push([2, () => ({ npc: 'rt', name: 'Pak RT', title: 'Got mampet', text: 'Hujan terus, got depan gang mampet dan air mulai naik ke jalan. Warga mau kerja bakti Minggu pagi.', choices: [
      { label: 'Ikut & sumbang konsumsi', cost: 400e3, hint: 'Reputasi naik, kamar aman', fn: () => { pay(400e3, 'lainnya'); repAdd(0.08); } },
      { label: 'Ajak penghuni ikut', hint: 'Penghuni sedikit capek tapi akrab', fn: () => { fpAll(10); bumpAll(-1); repAdd(0.04); } },
      { label: 'Nggak ikut', hint: 'Air masuk ke lantai 1', fn: () => { G.roomList().filter(r => r.floor === 0).forEach(r => { r.cond = clamp(r.cond - 10, 0, 100); r.clean = clamp(r.clean - 25, 0, 100); }); repAdd(-0.06); } },
    ] })]);

    // ---- event dadakan ----
    const avgSat = tns.reduce((s, t) => s + t.sat, 0) / tns.length;
    if (avgSat > 62 && S.rep >= 3.3) pool.push([1.6, () => {
      const h = pick(tns);
      const plat = pick(['Threads', 'TikTok', 'X', 'Instagram']);
      return { who: h.id, name: h.name, title: `Kosmu viral di ${plat}!`, valid: tenantAlive(h), text: `Aku iseng posting "kos paling nyaman deket UI" di ${plat}, eh tembus ${ri(120, 900)} ribu views! Kolom komentar penuh yang nanya alamat.`, choices: [
        { label: 'Bikin promo "viral" 10% off bulan pertama', cost: 0, hint: 'Calon membanjir 7 hari, reputasi naik', fn: () => { S.boostUntil = S.t + 7 * 1440; repAdd(0.15); S.stats.viral = (S.stats.viral || 0) + 1; S.viralUntil = S.t + 7 * 1440; postChat(null, `Kos kita viral di ${plat}! Yang nanya-nanya, langsung DM ya.`); } },
        { label: `Kasih ${first(h.name)} hadiah terima kasih`, cost: 500e3, hint: 'Calon membanjir 5 hari, dia makin akrab', fn: () => { pay(500e3, 'hadiah'); S.boostUntil = S.t + 5 * 1440; h.fp = clamp((h.fp || 0) + 80, 0, 1000); repAdd(0.1); S.stats.viral = (S.stats.viral || 0) + 1; S.viralUntil = S.t + 5 * 1440; } },
      ] };
    }]);
    if (avgSat < 45 && tns.length >= 2) pool.push([2.2, () => {
      const h = tns.slice().sort((a, b) => a.sat - b.sat)[0];
      return { npc: 'influencer', name: 'Admin akun gosip', title: 'Review buruk viral', valid: tenantAlive(h), text: `Ada thread "kos deket UI yang bikin nyesel" dan yang ditag kos kamu. Katanya ditulis penghuni Kamar ${numOf(h)}. Udah 3.000 retweet.`, choices: [
        { label: 'Klarifikasi & janji perbaikan', cost: 1e6, hint: 'Reputasi turun sedikit, penghuni lebih tenang', fn: () => { pay(1e6, 'promosi'); repAdd(-0.1); bumpAll(4); } },
        { label: 'Kasih diskon sebulan ke yang protes', hint: 'Dia senang, reputasi aman', fn: () => { bump(h, 15); const r = G.roomOf(h); if (r) pay(r.rent, 'promosi'); repAdd(-0.04); } },
        { label: 'Diamkan saja', hint: 'Reputasi anjlok, calon berkurang', danger: true, fn: () => { repAdd(-0.35); S.boostUntil = 0; } },
      ] };
    }]);
    pool.push([0.8, () => ({ npc: 'influencer', name: 'Reporter TV lokal', title: 'Diliput media', text: 'Kami dari TV lokal mau bikin liputan "Geliat kos-kosan di sekitar kampus UI dan Gunadarma". Boleh syuting sebentar di kos Anda?', choices: [
      { label: 'Boleh, silakan!', hint: 'Reputasi naik, calon bertambah 4 hari', fn: () => { repAdd(0.12); S.boostUntil = Math.max(S.boostUntil, S.t + 4 * 1440); postChat(null, 'Kos kita masuk TV malam ini, jangan lupa nonton!'); } },
      { label: 'Maaf, penghuni butuh privasi', hint: 'Penghuni menghargai', fn: () => bumpAll(3) },
    ] })]);
    pool.push([0.7, () => ({ npc: 'influencer', name: 'Kru FTV', title: 'Lokasi syuting FTV', text: 'Kami lagi cari lokasi buat FTV "Cinta di Kos Belakang Kampus". Kos Anda pas banget. Sewa lokasi 2 hari ya.', choices: [
      { label: 'Terima sewa lokasi', hint: '+Rp5jt, penghuni agak terganggu', fn: () => { earn(5e6, 'bonus'); bumpAll(-4); repAdd(0.05); } },
      { label: 'Tolak', hint: '—', fn: () => { } },
    ] })]);
    const sec = G.security();
    if (sec < 70 && S.level >= 2) pool.push([(75 - sec) / 18, () => {
      const v = pick(tns);
      return { who: v.id, name: v.name, title: 'Kemalingan!', valid: tenantAlive(v), text: pick(['Motorku hilang dari parkiran tadi subuh! Kuncinya padahal udah dobel.', 'Laptopku diambil orang pas kamar nggak dikunci sebentar. Isinya skripsi semua!']) + ` (Keamanan kos: ${sec}/100)`, choices: [
        { label: 'Bantu lapor polisi & ganti sebagian', cost: 2e6, hint: 'Penghuni lega, reputasi aman', fn: () => { pay(2e6, 'lainnya'); bump(v, 6); } },
        ...(S.level >= 4 ? [{ label: 'Rekrut satpam sekarang', hint: 'Gaji Rp2,2jt/bln, keamanan naik', fn: () => { G.hire('satpam'); bump(v, 3); } }] : []),
        { label: 'Itu tanggung jawab masing-masing', hint: 'Semua penghuni was-was, reputasi turun', danger: true, fn: () => { bump(v, -20); bumpAll(-5); repAdd(-0.15); } },
      ] };
    }]);
    const cheapLots = D.LOTS.filter(l => l.price && !G.ownsLot(l.id) && l.level <= S.level + 3);
    if (cheapLots.length) pool.push([0.9, () => {
      const l = pick(cheapLots), price = Math.round(l.price * 0.65 / 1e6) * 1e6;
      return { npc: 'rt', name: 'Pak RT', title: 'Lelang tanah murah', text: `Ada warga butuh uang cepat, tanahnya di ${l.name} (${l.area}) mau dilepas ${D.rp(price)}. Harga normal ${D.rp(l.price)}. Tawarannya cuma hari ini.${l.level > S.level ? ' Kalau dibeli sekarang, bisa langsung kamu pakai.' : ''}`, choices: [
        { label: `Beli seharga ${D.rp(price)}`, cost: price, hint: 'Tanah langsung jadi milikmu', fn: () => { pay(price, 'tanah'); const ls = G.lotState(l.id); ls.owned = true; ls.boughtDay = G.day(); S.stats.lotsBought++; addXp(80); log(`Membeli tanah ${l.name} lewat lelang.`, 'scroll'); emit('lot', l.id); } },
        { label: 'Lewatkan', hint: '—', fn: () => { } },
      ] };
    }]);
    const idleLots = S.lots.filter(ls => ls.owned && G.lotDef(ls.id).price && !S.buildings.some(b => b.lot === ls.id) && !S.jobs.some(j => j.lot === ls.id));
    if (idleLots.length) pool.push([1.5, () => {
      const ls = pick(idleLots), l = G.lotDef(ls.id), offer = Math.round(G.lotValue(ls) * (1.3 + Math.random() * 0.3) / 1e6) * 1e6;
      return { npc: 'influencer', name: 'Developer apartemen', title: 'Tanahmu ditawar', text: `Kami dari developer properti tertarik membeli tanah ${l.name}. Penawaran kami ${D.rp(offer)}, tunai.`, choices: [
        { label: `Jual ${D.rp(offer)}`, hint: 'Untung besar, tanah lepas', fn: () => { earn(offer, 'bonus'); ls.owned = false; log(`Menjual tanah ${l.name} ke developer.`, 'coin'); } },
        { label: 'Tidak dijual', hint: 'Simpan untuk bangun kos', fn: () => { } },
      ] };
    }]);

    const chosen = weighted(pool.map(p => p[1]), pool.map(p => p[0]))();
    chosen.type = 'event';
    G.queue.push(chosen);
    changed();
  }

  G._randomEvent = randomEvent; // untuk pengujian
  // kait untuk systems.js (fitur lanjutan) — tanpa mengubah logika inti
  G.hooks = G.hooks || { hour: [], day: [], load: [] };
  Object.assign(G, { earn, pay, spend, payRent, repAdd, emit, log, toast, sfx, uid, moveOut, migrate });
  G.resolveEvent = idx => {
    const ev = G.queue[0]; if (!ev) return;
    G.queue.shift();
    if (ev.type === 'event' && ev.choices && ev.choices[idx]) {
      const c = ev.choices[idx];
      if (c.cost && G.S.money < c.cost) { G.queue.unshift(ev); toast('Uang tidak cukup.', 'coin', 'bad'); return; }
      if (!ev.valid || ev.valid()) c.fn();
    }
    G.tenantList().forEach(t => { t.sat = clamp(t.sat, 0, 100); });
    dropStale(); sfx('click'); changed();
  };
  function dropStale() { while (G.queue.length && G.queue[0].valid && !G.queue[0].valid()) G.queue.shift(); }
  G.dropStale = dropStale;

  /* ---------- misi ---------- */
  G.missionState = m => {
    if (G.S.missions[m.id]) return { claimed: true, cur: 1, target: 1, done: true };
    const [cur, target] = m.check(G);
    return { claimed: false, cur, target, done: cur >= target };
  };
  G.claimable = () => D.MISSIONS.filter(m => { const s = G.missionState(m); return s.done && !s.claimed; }).length;
  G.claimMission = id => {
    const m = D.MISSIONS.find(x => x.id === id); if (!m) return;
    const s = G.missionState(m); if (!s.done || s.claimed) return;
    G.S.missions[id] = true; earn(m.reward, 'misi'); addXp(m.xp);
    toast(`Misi "${m.name}" selesai! +${D.rp(m.reward)}`, 'scroll', 'good'); sfx('level');
    log(`Misi selesai: ${m.name}.`, 'scroll'); changed();
  };

  /* ---------- sandbox (cheat resmi untuk game sendiri) ---------- */
  G.cheat = {
    enable() { G.S.sandbox = true; changed(); },
    money(n) { G.S.sandbox = true; earn(n, 'sandbox'); sfx('coin'); changed(); },
    setMoney(n) { G.S.sandbox = true; G.S.money = Math.round(n); changed(); },
    rep() { G.S.sandbox = true; G.S.rep = 5; bumpAll(100); changed(); },
    hearts() { G.S.sandbox = true; G.tenantList().forEach(t => { t.fp = 1000; }); changed(); },
    level() { G.S.sandbox = true; addXp(D.xpNeed(G.S.level) - G.S.xp); changed(); },
    applicants() { G.S.sandbox = true; for (let i = 0; i < 5; i++) spawnApplicant(); },
    finishJobs() { G.S.sandbox = true; const js = G.S.jobs.slice(); G.S.jobs = []; js.forEach(completeJob); changed(); },
    weather(w) { G.S.sandbox = true; G.S.weather = w; changed(); },
    skip(days) {
      G.S.sandbox = true; G.silent = true;
      try { for (let i = 0; i < days * 1440 / D.STEP_MIN; i++) step(); }
      finally { G.silent = false; }
      G.queue = G.queue.filter(e => e.type === 'levelup');
      changed();
    },
  };
})(window.KS);
