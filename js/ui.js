'use strict';
/* =========================================================
   KOS DEPOK — tampilan & interaksi
   ========================================================= */
(function (D) {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rp = D.rp;
  const pct = v => Math.round(v * 100) + '%';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const I = (n, s = 18, c = '') => Pixel.icon(n, s, c);
  const first = n => n.split(' ')[0];

  const UI = window.UI = { panel: null, dirty: true, lastPanel: 0, pointerDown: false, local: null, modalObj: undefined, sel: {}, cache: {}, giftFor: null, calOffset: 0, mapSel: null };

  /* =========================================================
     SUARA (WebAudio, chiptune kecil)
     ========================================================= */
  const Sound = {
    ctx: null, last: {},
    ensure() {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(freq, dur, type = 'square', vol = 0.04, delay = 0, slide) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.03);
    },
    play(n) {
      if (!G.S || !G.S.settings.sound || !this.ctx) return;
      const now = performance.now(); if (this.last[n] && now - this.last[n] < 140) return; this.last[n] = now;
      switch (n) {
        case 'coin': this.tone(988, 0.07, 'square', 0.025); this.tone(1319, 0.14, 'square', 0.025, 0.06); break;
        case 'bad': this.tone(196, 0.14, 'square', 0.03); this.tone(147, 0.2, 'square', 0.025, 0.11); break;
        case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'square', 0.03, i * 0.09)); break;
        case 'build': this.tone(130, 0.05, 'square', 0.035); this.tone(130, 0.05, 'square', 0.035, 0.11); break;
        case 'clean': this.tone(1600, 0.05, 'triangle', 0.03); this.tone(2100, 0.06, 'triangle', 0.03, 0.05); break;
        case 'click': this.tone(700, 0.035, 'square', 0.02); break;
        case 'talk': for (let i = 0; i < 4; i++) this.tone(420 + Math.random() * 180, 0.04, 'square', 0.015, i * 0.06); break;
        case 'gift': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.035, i * 0.07)); break;
        case 'blip': this.tone(520 + Math.random() * 120, 0.025, 'square', 0.01); break;
        case 'train': this.tone(392, 0.35, 'sawtooth', 0.012); this.tone(330, 0.5, 'sawtooth', 0.012, 0.36); break;
      }
    },
  };

  /* =========================================================
     TOAST & ANGKA MELAYANG
     ========================================================= */
  function showToast({ msg, icon, kind }) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast t-' + (kind || 'info');
    el.innerHTML = `${I(icon || 'info', 16)}<span>${esc(msg)}</span>`;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 4200);
  }
  function showFloat({ room, text, kind }) {
    const p = Scene.roomScreen(room); if (!p) return;
    const el = document.createElement('div');
    el.className = 'float f-' + kind; el.textContent = text;
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    $('#floats').appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }

  /* =========================================================
     HUD
     ========================================================= */
  function setText(id, v) { if (UI.cache[id] !== v) { UI.cache[id] = v; const e = document.getElementById(id); if (e) e.textContent = v; } }
  function setHTML(id, v) { if (UI.cache[id] !== v) { UI.cache[id] = v; const e = document.getElementById(id); if (e) e.innerHTML = v; } }
  const WEATHER = { cerah: ['sun', 'Cerah'], mendung: ['cloud', 'Mendung'], hujan: ['rain', 'Hujan'], badai: ['storm', 'Hujan badai'] };
  const repStars = rep => { let h = ''; for (let i = 1; i <= 5; i++) h += I(rep >= i - 0.25 ? 'star' : 'star0', 12, rep >= i - 0.25 ? '' : 'dim'); return h; };

  function renderHUD() {
    const S = G.S, dt = G.date();
    setText('hud-kos', S.kosName);
    setText('hud-level', 'Lv ' + S.level);
    const xpw = (S.xp / D.xpNeed(S.level) * 100).toFixed(1) + '%';
    if (UI.cache.xp !== xpw) { UI.cache.xp = xpw; $('#hud-xp').style.width = xpw; }
    setHTML('hud-rep', repStars(S.rep));
    setText('hud-date', `${dt.dow}. ${dt.d} ${dt.mshort}`);
    const w = G.isNight() && S.weather === 'cerah' ? ['moon', 'Cerah'] : WEATHER[S.weather];
    setHTML('hud-weather', I(w[0], 16) + `<span>${w[1]}</span>`);
    setText('hud-season', `${D.SEASON_NAME[dt.season]} · ${dt.acad.name}`);
    const vir = S.viralUntil && S.viralUntil > S.t ? Math.ceil((S.viralUntil - S.t) / 1440) : 0;
    $('#hud-viral').hidden = !vir;
    if (vir) setText('hud-viral', `VIRAL! Calon membanjir · ${vir} hari`);
    setBadge('b-chat', S.chatUnread ? Math.min(S.chatUnread, 99) : '');
    setText('hud-clock', G.clock());
    setText('hud-money', D.rpFull(S.money));
    $('#hud-money').classList.toggle('neg', S.money < 0);
    const est = G.monthlyEstimate();
    setHTML('hud-net', `${I(est.net >= 0 ? 'chart' : 'warn', 12)} ${(est.net >= 0 ? '+' : '') + rp(est.net)}/bln`);
    $('#hud-net').classList.toggle('neg', est.net < 0);
    $('#hud-sandbox').hidden = !S.sandbox;
    const sp = String(S.speed);
    if (UI.cache.speed !== sp) { UI.cache.speed = sp; document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.speed === S.speed)); }
    const nA = S.applicants.length, nE = G.emptyRooms().length;
    setBadge('b-app', nA && nE ? nA : '');
    const warn = G.tenantList().filter(t => t.late || t.leaving != null || (G.roomOf(t) && G.roomOf(t).broken) || G.isBirthday(t)).length;
    setBadge('b-ten', warn || '');
    setBadge('b-mis', G.claimable() || '');
    const last = S.log[0];
    setHTML('feed', last ? `${I(last.icon, 14)}<span>${esc(last.msg)}</span>` : '');
    renderTabs(); renderJobs();
  }
  function setBadge(id, v) { const e = document.getElementById(id); const s = String(v); if (e.textContent !== s) { e.textContent = s; e.classList.toggle('show', !!s); } }

  function renderTabs() {
    const S = G.S, cur = Scene.current();
    const builds = S.jobs.filter(j => j.type === 'build');
    let h = '';
    if (S.buildings.length > 1 || builds.length) {
      h = S.buildings.map(b => `<button class="tab ${b.id === cur ? 'on' : ''}" data-act="pick-bld" data-id="${b.id}">${esc(b.name)}</button>`).join('');
      h += builds.map(j => `<button class="tab" disabled>${I('hammer', 12)} ${esc(j.name)} ${pct(G.jobProgress(j))}</button>`).join('');
    }
    setHTML('bld-tabs', h);
  }
  const fmtDur = m => m >= 1440 ? Math.ceil(m / 1440) + ' hari' : m >= 60 ? Math.ceil(m / 60) + ' jam' : Math.max(1, Math.ceil(m)) + ' mnt';
  function renderJobs() {
    const S = G.S;
    const h = S.jobs.filter(j => j.tukang).slice(0, 4).map(j => `<div class="job">${I('hammer', 12)}<span>${esc(j.label)}</span><small>${fmtDur(j.end - S.t)}</small><i style="width:${G.jobProgress(j) * 100}%"></i></div>`).join('');
    setHTML('jobs-strip', h);
  }

  /* =========================================================
     PANEL
     ========================================================= */
  const PANELS = {};
  UI.open = (type, arg) => {
    if (!(UI.panel && UI.panel.type === type && UI.panel.arg === arg)) UI.giftFor = null;
    UI.panel = { type, arg };
    $('#panel').classList.add('open'); $('#panel').setAttribute('aria-hidden', 'false');
    document.body.classList.add('panel-open');
    renderPanel(true, true);
  };
  UI.close = () => {
    UI.panel = null; UI.giftFor = null;
    $('#panel').classList.remove('open'); $('#panel').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('panel-open');
  };
  function renderPanel(force, resetScroll) {
    if (!UI.panel) return;
    const now = performance.now();
    if (!force) {
      if (!UI.dirty || now - UI.lastPanel < 600 || UI.pointerDown) return;
      const a = document.activeElement;
      if (a && $('#panel').contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.type !== 'checkbox') return;
    }
    UI.lastPanel = now; UI.dirty = false;
    const p = PANELS[UI.panel.type]; if (!p) return;
    const out = p(UI.panel.arg);
    if (!out) { UI.close(); return; }
    const body = $('#panel-body'), st = body.scrollTop;
    $('#panel-title').innerHTML = (out.icon ? I(out.icon, 20) : '') + `<span>${esc(out.title)}</span>`;
    body.innerHTML = out.html;
    body.scrollTop = resetScroll ? 0 : st;
    if (out.after) out.after();
  }

  /* ---------- komponen ---------- */
  const satWord = s => s >= 75 ? ['smile', 'Betah banget'] : s >= 55 ? ['smile', 'Senang'] : s >= 35 ? ['meh', 'Biasa saja'] : s >= 20 ? ['sad', 'Kurang betah'] : ['sad', 'Kecewa'];
  const bar = (label, v, cls = '') => `<div class="meter ${cls}"><div class="meter-top"><span>${label}</span><b>${Math.round(v)}</b></div><div class="meter-bar"><i style="width:${clamp(v, 0, 100)}%" class="${v < 35 ? 'low' : v < 60 ? 'mid' : 'hi'}"></i></div></div>`;
  const chip = (t, cls = '', icon) => `<span class="chip ${cls}">${icon ? I(icon, 12) : ''}${t}</span>`;
  const traitChip = k => k ? `<span class="chip chip-trait" title="${esc(D.TRAITS[k].desc)}">${esc(D.TRAITS[k].name)}</span>` : '';
  const lock = lv => `<span class="lock">${I('lock', 12)} Lv ${lv}</span>`;
  const btn = (label, act, attrs = '', cls = 'btn') => `<button class="${cls}" data-act="${act}" ${attrs}>${label}</button>`;
  const section = (title, inner, extra = '') => `<section class="psec"><h3>${title}${extra}</h3>${inner}</section>`;
  const hearts = (tn, size = 12) => { const h = G.hearts(tn); let s = ''; for (let i = 0; i < 10; i++) s += I(i < h ? 'heart' : 'heart0', size, i < h ? '' : 'dim'); return `<span class="hearts" title="${h}/10 hati">${s}</span>`; };
  const portrait = (L, s = 3) => `<span class="portrait">${Pixel.avatar(L, s)}</span>`;

  /* ---------- KAMAR ---------- */
  PANELS.room = id => {
    const S = G.S, r = S.rooms[id]; if (!r) return null;
    const b = G.bld(r.b), job = G.jobFor(r.id), tn = G.tenantOf(r);
    const statusTxt = r.status === 'gudang' ? 'Gudang' : r.status === 'renov' ? 'Sedang direnovasi' : tn ? 'Terisi' : 'Kosong, siap disewakan';
    let h = `<div class="sub">${esc(b.name)} · Lantai ${r.floor + 1} · ${statusTxt}</div>`;

    if (r.status === 'gudang') {
      const free = G.freeTukang() > 0;
      h += `<div class="paper"><p>Ruangan ini masih jadi gudang: kasur bekas, kardus, sepeda tua. Renovasi supaya bisa disewakan.</p>
        <div class="facts">${chip(rp(G.renovCost(r)), '', 'coin')}${chip('12 jam', '', 'clock')}${chip('1 tukang' + (free ? '' : ' (sibuk semua)'), free ? '' : 'chip-no', 'hammer')}</div>
        ${btn(I('hammer', 14) + ' Renovasi sekarang', 'renov', `data-id="${r.id}" ${free && S.money >= G.renovCost(r) ? '' : 'disabled'}`, 'btn btn-go btn-block')}</div>`;
      return { title: 'Kamar ' + r.num, icon: 'door', html: h };
    }
    if (r.status === 'renov') {
      h += `<div class="paper"><p>Tukang sedang bekerja. Selesai dalam <b>${job ? fmtDur(job.end - S.t) : '—'}</b>.</p><div class="progress"><i style="width:${(job ? G.jobProgress(job) : 0) * 100}%"></i></div></div>`;
      return { title: 'Kamar ' + r.num, icon: 'door', html: h };
    }

    // penghuni
    if (tn) {
      const dueIn = tn.due - G.day(), sw = satWord(tn.sat), target = G.targetSat(tn, r);
      const notes = [];
      if (tn.late) notes.push(chip('Telat bayar', 'chip-no', 'coin'));
      if (tn.leaving != null) notes.push(chip(`Pindah ${Math.max(0, tn.leaving - G.day())} hari lagi`, 'chip-no', 'door'));
      if (G.isBirthday(tn)) notes.push(chip('Ulang tahun hari ini!', 'chip-ok', 'cake'));
      const talked = tn.lastTalk === G.day(), gifted = tn.lastGift === G.day();
      h += `<div class="person-card">
        ${portrait(tn.look, 4)}
        <div class="p-info">
          <b class="p-name">${esc(tn.name)}</b>
          <small>${esc(G.jobTitle(tn))}</small>
          <small>Asal ${esc(tn.from || '—')} · ultah ${tn.bday ? tn.bday.d + ' ' + D.MONTHS_S[tn.bday.m - 1] : '—'}</small>
          <div class="row-chips">${traitChip(tn.trait)}${notes.join('')}</div>
          ${hearts(tn)}
        </div></div>
        <div class="sat-line">${I(sw[0], 16)}<b>${sw[1]}</b><span class="trend">${target > tn.sat + 3 ? '▲ naik' : target < tn.sat - 3 ? '▼ turun' : '— stabil'}</span><span class="due">${tn.late ? '' : `Bayar ${dueIn <= 0 ? 'hari ini' : dueIn + ' hari lagi'}`}</span></div>
        <div class="meter-bar big"><i style="width:${tn.sat}%" class="${tn.sat < 35 ? 'low' : tn.sat < 60 ? 'mid' : 'hi'}"></i></div>
        <div class="chips">${tn.prefs.map(p => chip(D.PREFS[p].label, G.prefMet(p, r, tn) ? 'chip-ok' : 'chip-no', D.PREFS[p].icon)).join('')}</div>
        <div class="row-btns">
          ${btn(I('chat', 14) + (talked ? ' Ngobrol lagi' : ' Ngobrol'), 'talk', `data-id="${tn.id}"`, talked ? 'btn' : 'btn btn-go')}
          ${btn(I('gift', 14) + (gifted ? ' Sudah dikasih' : ' Kasih hadiah'), 'gift-open', `data-id="${tn.id}" ${gifted ? 'disabled' : ''}`, 'btn')}
        </div>`;
      if (UI.giftFor === tn.id) {
        const inv = Object.entries(S.inv).filter(([, n]) => n > 0);
        tn.known = tn.known || {};
        h += `<div class="gift-pick paper"><b>Pilih hadiah</b>${inv.length ? `<div class="slots">${inv.map(([k, n]) => {
          const kn = tn.known[k];
          return `<button class="slot" data-act="gift" data-id="${tn.id}" data-k="${k}" title="${esc(D.GIFTS[k].name)}">${I(D.GIFTS[k].icon, 22)}<i class="qty">${n}</i>${kn ? `<i class="taste t-${kn}">${kn === 'love' ? '♥' : kn === 'like' ? '+' : kn === 'hate' ? '×' : '·'}</i>` : ''}</button>`;
        }).join('')}</div><small>♥ suka banget · + suka · × tidak suka (muncul setelah pernah dikasih)</small>` : `<p class="empty">Tas kosong. Beli dulu di Warung.</p>${btn(I('bag', 14) + ' Ke Warung', 'open', 'data-p="shop"', 'btn btn-sm')}`}</div>`;
      }
      h += `<div class="row-btns">
          ${tn.leaveReason === 'selesai' && !tn.persuaded ? btn(I('heart', 14) + ' Bujuk perpanjang', 'persuade', `data-id="${tn.id}"`, 'btn btn-go') : ''}
          ${btn(I('door', 14) + ' Minta keluar', 'evict', `data-id="${tn.id}"`, 'btn btn-danger')}
        </div>`;
    }

    // kondisi
    h += section('Kondisi kamar', `<div class="grid2">${bar('Kondisi', r.cond)}${bar('Kebersihan', r.clean)}</div>
      ${r.broken ? `<div class="alert">${I('wrench', 14)} <b>${esc(r.broken)}</b>. Penghuni tidak nyaman sampai diperbaiki.</div>` : ''}
      ${job ? `<div class="paper small">${I('hammer', 12)} ${esc(job.label)} · ${fmtDur(job.end - S.t)}<div class="progress"><i style="width:${G.jobProgress(job) * 100}%"></i></div></div>` : ''}
      <div class="row-btns">
        ${btn(`${I('broom', 14)} Bersihkan <small>${rp(G.cleanCost)}</small>`, 'clean', `data-id="${r.id}" ${r.clean >= 99 ? 'disabled' : ''}`)}
        ${btn(`${I('wrench', 14)} Perbaiki <small>${rp(G.repairCost(r))}</small>`, 'repair', `data-id="${r.id}" ${job || (r.cond > 97 && !r.broken) ? 'disabled' : ''}`)}
      </div>`);

    // harga
    const market = G.roundRent(G.marketRent(r));
    const max = Math.max(3e6, Math.ceil(market * 2.2 / 1e5) * 1e5);
    h += section('Harga sewa', `<div class="paper rent-box">
        <div class="rent-top"><span>per bulan</span><b id="rent-val">${D.rpFull(r.rent)}</b></div>
        <input type="range" data-rent="${r.id}" min="200000" max="${max}" step="25000" value="${r.rent}">
        <div class="rent-meta"><span>Harga pasar <b>${rp(market)}</b></span>${btn('Samakan', 'rent-market', `data-id="${r.id}"`, 'btn btn-sm')}</div>
        <p class="hint">${tn ? `Budget ${esc(first(tn.name))} sekitar <b>${rp(tn.budget)}</b>. Sewa di atas budget bikin dia kecewa.` : 'Harga lebih murah = peluang diterima lebih tinggi.'}</p>
      </div>`);

    // calon penghuni untuk kamar kosong
    if (!tn) {
      const apps = S.applicants.map(a => ({ a, c: G.acceptChance(a, r) })).sort((x, y) => y.c - x.c);
      h += section('Tawarkan ke calon penghuni', apps.length ? apps.map(({ a, c }) => `
          <div class="row-card">${portrait(a.look, 2)}
            <div class="p-info"><b>${esc(a.name)}</b><small>${esc(G.jobTitle(a))} · budget ${rp(a.budget)}</small>
              <div class="chips">${a.prefs.map(p => chip('', G.prefMet(p, r, a) ? 'chip-ok mini' : 'chip-no mini', D.PREFS[p].icon)).join('')}</div></div>
            <div class="offer"><span class="odds ${c >= 0.6 ? 'hi' : c >= 0.35 ? 'mid' : 'low'}">${pct(c)}</span>${btn('Tawarkan', 'offer', `data-app="${a.id}" data-id="${r.id}"`, 'btn btn-sm btn-go')}</div>
          </div>`).join('') : '<p class="empty">Belum ada calon penghuni. Mereka datang jam 07:00–21:00.</p>');
    }

    // upgrade
    const ups = Object.entries(D.UPGRADES).map(([k, u]) => {
      const has = r.ups[k], lv = (u.level || 1) > S.level, needReq = u.req && !r.ups[u.req];
      const installing = job && job.type === 'install' && job.up === k;
      let act;
      if (has) act = `<span class="owned">${I('check', 12)} Ada</span>`;
      else if (installing) act = `<span class="owned">${pct(G.jobProgress(job))}</span>`;
      else if (lv) act = lock(u.level);
      else if (needReq) act = `<span class="lock">Butuh ${esc(D.UPGRADES[u.req].name)}</span>`;
      else act = btn(rp(u.cost), 'install', `data-id="${r.id}" data-up="${k}" ${job || S.money < u.cost ? 'disabled' : ''}`, 'btn btn-sm');
      return `<div class="row-card ${has ? 'has' : ''}"><span class="slot sm">${I(u.icon, 20)}</span><div class="p-info"><b>${u.name}</b><small>+${rp(u.rent)}/bln${u.bill ? ` · listrik +${rp(u.bill)}` : ''} · ${u.hours} jam</small></div>${act}</div>`;
    }).join('');
    h += section('Upgrade kamar', ups + '<p class="hint">Pemasangan butuh 1 tukang yang bebas. Pot bunga dan AC kelihatan dari luar.</p>');
    return { title: 'Kamar ' + r.num, icon: 'door', html: h };
  };

  /* ---------- CALON ---------- */
  PANELS.applicants = () => {
    const S = G.S, empty = G.emptyRooms();
    if (!S.applicants.length) return { title: 'Calon penghuni', icon: 'people', html: `<div class="empty-state">${I('people', 40)}<p>Belum ada yang datang.</p><small>Calon penghuni datang jam 07:00–21:00. Musim maba (Agustus) paling ramai. Reputasi tinggi dan fasilitas lengkap juga bikin ramai.</small></div>` };
    let h = empty.length ? '' : `<div class="alert">${I('warn', 14)} Semua kamar terisi. Renovasi gudang atau bangun lantai baru dulu.</div>`;
    h += S.applicants.map(a => {
      const opts = empty.map(r => ({ r, c: G.acceptChance(a, r) })).sort((x, y) => y.c - x.c);
      let sel = UI.sel[a.id]; if (!opts.some(o => o.r.id === sel)) sel = opts[0] && opts[0].r.id;
      const cur = opts.find(o => o.r.id === sel), left = a.until - S.t;
      return `<article class="card">
        <div class="person-card">${portrait(a.look, 3)}
          <div class="p-info"><b class="p-name">${esc(a.name)}</b><small>${esc(G.jobTitle(a))} · dari ${esc(a.from)}</small>
            <small>Budget <b>${rp(a.budget)}</b>/bln</small>
            <div class="row-chips">${traitChip(a.trait)}${chip(fmtDur(left), left < 600 ? 'chip-no' : '', 'clock')}</div></div>
          <button class="x-btn" data-act="dismiss" data-id="${a.id}" title="Tolak">${I('cross', 12)}</button></div>
        <div class="chips"><span class="chips-label">Nyari:</span>${a.prefs.map(p => chip(D.PREFS[p].label, '', D.PREFS[p].icon)).join('')}</div>
        ${opts.length ? `<div class="offer-row">
          <select data-sel="${a.id}">${opts.map(o => `<option value="${o.r.id}" ${o.r.id === sel ? 'selected' : ''}>Kamar ${o.r.num} · ${rp(o.r.rent)} · ${pct(o.c)}</option>`).join('')}</select>
          <span class="odds ${cur.c >= 0.6 ? 'hi' : cur.c >= 0.35 ? 'mid' : 'low'}">${pct(cur.c)}</span>
          ${btn('Tawarkan', 'offer-sel', `data-app="${a.id}"`, 'btn btn-go')}
        </div>` : ''}
      </article>`;
    }).join('');
    h += '<p class="hint center">Kalau ditolak, calon langsung pergi. Persen = peluang diterima.</p>';
    return { title: `Calon penghuni (${S.applicants.length})`, icon: 'people', html: h };
  };

  /* ---------- PENGHUNI ---------- */
  PANELS.tenants = () => {
    const S = G.S, list = G.tenantList();
    const avg = list.length ? list.reduce((s, t) => s + t.sat, 0) / list.length : 0;
    let h = `<div class="kpis">
      <div><small>Penghuni</small><b>${list.length}/${G.roomCount()}</b></div>
      <div><small>Rata-rata puas</small><b>${list.length ? Math.round(avg) : '—'}</b></div>
      <div><small>Reputasi</small><b>${S.rep.toFixed(1).replace('.', ',')}</b></div></div>`;
    const sec = G.security(), cl = G.avgClean();
    h += `<div class="grid2" style="margin-top:6px">${bar('Kebersihan rata-rata', cl)}${bar('Keamanan', sec)}</div>
      <p class="hint">Peluang kemalingan: ${sec >= 70 ? 'kecil' : sec >= 50 ? 'sedang' : 'tinggi'}. ${S.facilities.cctv ? '' : 'Pasang CCTV atau '}${S.staff.satpam ? '' : 'rekrut satpam untuk menaikkan keamanan.'}</p>
      <div class="row-btns">${btn(I('broom', 14) + ' Kerja bakti Rp300rb', 'bakti', S.lastBakti === G.day() ? 'disabled' : '', 'btn btn-sm')}${btn(I('chat', 14) + ' Grup WA', 'open', 'data-p="chat"', 'btn btn-sm')}</div>`;
    if (!list.length) return { title: 'Penghuni', icon: 'heart', html: h + `<div class="empty-state">${I('house', 40)}<p>Belum ada penghuni.</p><small>Buka Calon untuk menawarkan kamar.</small></div>` };
    list.sort((a, b) => (G.isBirthday(b) - G.isBirthday(a)) || ((b.late ? 1 : 0) - (a.late ? 1 : 0)) || ((b.leaving != null) - (a.leaving != null)) || a.sat - b.sat);
    h += '<div class="t-list">' + list.map(t => {
      const r = G.roomOf(t);
      const flags = (G.isBirthday(t) ? I('cake', 14) : '') + (t.late ? I('coin', 14) : '') + (t.leaving != null ? I('door', 14) : '') + (r.broken ? I('wrench', 14) : '') + (r.clean < 35 ? I('fly', 14) : '');
      const sw = satWord(t.sat);
      return `<button class="t-row" data-room="${r.id}">${portrait(t.look, 2)}
        <span class="p-info"><b>${esc(t.name)}</b><small>Kamar ${r.num} · ${rp(r.rent)}</small>${hearts(t, 8)}</span>
        <span class="t-flags">${flags}</span>
        <span class="t-sat">${I(sw[0], 16)}<span class="mini-bar"><i class="${t.sat < 35 ? 'low' : t.sat < 60 ? 'mid' : 'hi'}" style="width:${t.sat}%"></i></span></span></button>`;
    }).join('') + '</div>';
    h += `<p class="hint">Ajak ngobrol tiap hari dan kasih hadiah supaya makin akrab. Hati tinggi bikin penghuni lebih sabar, jarang telat bayar, dan betah lebih lama.</p>`;
    return { title: 'Penghuni', icon: 'heart', html: h };
  };

  /* ---------- BANGUN ---------- */
  PANELS.build = () => {
    const S = G.S;
    let h = section('Bangunan', S.buildings.map(b => {
      const fi = G.floorInfo(b);
      let act;
      if (!fi) act = '<span class="owned">Maksimal</span>';
      else if (fi.busy) act = `<span class="owned">${pct(G.jobProgress(fi.busy))}</span>`;
      else if (fi.level > S.level) act = lock(fi.level);
      else act = btn(`Lantai ${fi.next} · ${rp(fi.cost)}`, 'build-floor', `data-id="${b.id}" ${S.money < fi.cost ? 'disabled' : ''}`, 'btn btn-sm btn-go');
      return `<div class="row-card"><span class="slot sm">${I('house', 20)}</span><div class="p-info"><b>${esc(b.name)}</b><small>${esc(G.lotDef(b.lot).name)} · ${b.floors} lantai · ${b.floors * b.rpf} kamar</small></div>${act}</div>`;
    }).join(''));
    const facs = Object.entries(D.FACILITIES).map(([k, f]) => {
      const has = S.facilities[k], lv = (f.level || 1) > S.level;
      const act = has ? `<span class="owned">${I('check', 12)} Aktif</span>` : lv ? lock(f.level) : btn(rp(f.cost), 'facility', `data-id="${k}" ${S.money < f.cost ? 'disabled' : ''}`, 'btn btn-sm');
      const eff = [f.rent ? `+${rp(f.rent)} harga pasar/kamar` : '', f.income ? `±${rp((f.income[0] + f.income[1]) / 2)}/penghuni/hari` : '', `biaya ${rp(f.upkeep)}/bln`].filter(Boolean).join(' · ');
      return `<div class="row-card ${has ? 'has' : ''}"><span class="slot sm">${I(f.icon, 20)}</span><div class="p-info"><b>${f.name}</b><small>${f.desc}</small><small class="eff">${eff}</small></div>${act}</div>`;
    }).join('');
    // rawat massal
    const mc = G.maintainCost(), cc = G.cleanAllCost();
    h += section('Rawat semua kamar', `
      <div class="row-card"><span class="slot sm">${I('wrench', 20)}</span><div class="p-info"><b>Rawat semua kamar</b><small>Kontraktor perbaiki semua kamar yang kondisinya turun atau rusak. Langsung beres.</small></div>${btn(mc ? rp(mc) : 'Beres', 'maintain-all', `${!mc || S.money < mc ? 'disabled' : ''}`, 'btn btn-sm btn-go')}</div>
      <div class="row-card"><span class="slot sm">${I('broom', 20)}</span><div class="p-info"><b>Jasa cleaning semua kamar</b><small>Rp60rb per kamar yang kotor.</small></div>${btn(cc ? rp(cc) : 'Bersih', 'clean-all', `${!cc || S.money < cc ? 'disabled' : ''}`, 'btn btn-sm')}</div>
      <div class="row-card"><span class="slot sm">${I('people', 20)}</span><div class="p-info"><b>Kerja bakti</b><small>Rp300rb. Semua kamar +30 kebersihan, penghuni agak capek tapi makin akrab.</small></div>${btn('Mulai', 'bakti', S.lastBakti === G.day() || S.money < 300e3 ? 'disabled' : '', 'btn btn-sm')}</div>`);
    // upgrade massal
    const curB = G.bld(UI.massB) || G.bld(Scene.current()) || S.buildings[0];
    UI.massB = curB.id;
    const tabs = S.buildings.length > 1 ? `<div class="row-chips">${S.buildings.map(b => btn(esc(b.name), 'mass-b', `data-id="${b.id}"`, 'btn btn-sm' + (b.id === curB.id ? ' btn-go' : ''))).join('')}</div>` : '';
    const mass = Object.entries(D.UPGRADES).map(([k, u]) => {
      const info = G.massUpgradeInfo(curB.id, k), lv = (u.level || 1) > S.level;
      const act = lv ? lock(u.level) : !info.rooms.length ? `<span class="owned">${I('check', 12)} Semua</span>` : btn(`${info.rooms.length} kamar · ${rp(info.cost)}`, 'mass-up', `data-id="${curB.id}" data-up="${k}" ${S.money < info.cost ? 'disabled' : ''}`, 'btn btn-sm');
      return `<div class="row-card"><span class="slot sm">${I(u.icon, 20)}</span><div class="p-info"><b>${u.name}</b><small>+${rp(u.rent)}/bln per kamar</small></div>${act}</div>`;
    }).join('');
    h += section('Upgrade massal', tabs + mass + `<p class="hint">Dikerjakan kontraktor (tanpa tukang), biaya +10%. Hasilnya langsung kelihatan di dalam kamar.</p>`);
    return { title: 'Bangun & fasilitas', icon: 'hammer', html: h };
  };

  /* ---------- STAF ---------- */
  PANELS.staff = () => {
    const S = G.S;
    let h = Object.entries(D.STAFF).map(([k, s]) => {
      const lv = (s.level || 1) > S.level, n = S.staff[k];
      return `<article class="card staff ${lv ? 'locked' : ''}">${portrait(G.NPC[s.look], 3)}
        <div class="p-info"><b>${s.name}</b><small>${s.desc}</small><small class="eff">Gaji ${rp(s.salary)}/bln per orang</small></div>
        <div class="stepper">${lv ? lock(s.level) : `${btn(I('minus', 10), 'fire', `data-id="${k}" ${n ? '' : 'disabled'}`, 'btn btn-sq')}<b>${n}</b>${btn(I('plus', 10), 'hire', `data-id="${k}" ${n >= s.max ? 'disabled' : ''}`, 'btn btn-sq btn-go')}`}</div>
      </article>`;
    }).join('');
    h += section(`Pekerjaan berjalan <small>(${G.freeTukang()} tukang bebas)</small>`, S.jobs.length ? S.jobs.map(j => `<div class="paper small job-row"><span>${I('hammer', 12)} ${esc(j.label)}</span><small>${fmtDur(j.end - S.t)}</small><div class="progress"><i style="width:${G.jobProgress(j) * 100}%"></i></div></div>`).join('') : '<p class="empty">Tidak ada pekerjaan.</p>');
    return { title: 'Staf', icon: 'broom', html: h };
  };

  /* ---------- GRUP WA ---------- */
  PANELS.chat = () => {
    const S = G.S; G.readChat();
    const msgs = S.chat.slice(-40);
    const tm = t => { const m = t % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
    let h = `<div class="wa"><div class="wa-head">${I('chat', 16)}<div><b>Grup ${esc(S.kosName)}</b><br><small>${G.tenantCount()} penghuni + kamu</small></div></div>`;
    if (!msgs.length) h += '<p class="empty center">Belum ada pesan. Grup akan ramai setelah ada penghuni.</p>';
    msgs.forEach(m => {
      if (m.from === 'system') h += `<div class="msg sys"><div class="bub">${esc(m.text)}<small>${tm(m.t)}</small></div></div>`;
      else if (m.from === 'owner') h += `<div class="msg me"><div class="bub">${esc(m.text)}<small>${tm(m.t)}</small></div></div>`;
      else { const t = S.tenants[m.from]; h += `<div class="msg">${t ? `<img class="av" src="${Pixel.avatarURL(t.look)}" alt="">` : '<span class="av"></span>'}<div class="bub"><b>${esc(m.name.split(' ')[0])}${t ? ' · ' + G.roomOf(t).num : ''}</b>${esc(m.text)}<small>${tm(m.t)}</small></div></div>`; }
      if (m.replies && !m.answered && (m.from === 'system' ? S.tenants[m.target] : S.tenants[m.from])) h += `<div class="quick">${m.replies.map((r, i) => btn(esc(r.label), 'wa-reply', `data-id="${m.id}" data-i="${i}"`, 'btn btn-sm')).join('')}</div>`;
    });
    h += '</div><p class="hint">Balas pesan penghuni supaya makin akrab. Pesan yang dicuekin nggak bikin marah, tapi kesempatan akrab hilang.</p>';
    return { title: 'Grup WA kos', icon: 'chat', html: h, after: () => { const b = $('#panel-body'); b.scrollTop = b.scrollHeight; } };
  };

  /* ---------- WARUNG (hadiah) ---------- */
  PANELS.shop = () => {
    const S = G.S;
    const h = `<div class="shop-head">${portrait(G.NPC.rt, 3)}<div class="paper speech">"Mau beli apa, ${esc(S.owner)}? Belimbing Depok baru datang, manis-manis."</div></div>` +
      Object.entries(D.GIFTS).map(([k, g]) => `<div class="row-card"><span class="slot sm">${I(g.icon, 22)}${S.inv[k] ? `<i class="qty">${S.inv[k]}</i>` : ''}</span>
        <div class="p-info"><b>${g.name}</b><small>${g.desc}</small><small class="eff">${rp(g.price)}</small></div>
        <div class="buy">${btn('×1', 'buy', `data-k="${k}" data-n="1" ${S.money < g.price ? 'disabled' : ''}`, 'btn btn-sm')}${btn('×5', 'buy', `data-k="${k}" data-n="5" ${S.money < g.price * 5 ? 'disabled' : ''}`, 'btn btn-sm')}</div></div>`).join('') +
      '<p class="hint">Tiap penghuni punya selera sendiri. Mahasiswa suka gorengan & nasi padang, karyawan butuh kopi. Hadiah di hari ulang tahun nilainya 4×.</p>';
    return { title: 'Warung Bu Tini', icon: 'bag', html: h };
  };

  /* ---------- KEUANGAN ---------- */
  const CAT = { sewa: 'Sewa', warung: 'Warmindo', laundry: 'Laundry', bonus: 'Bonus', misi: 'Misi', pinjaman: 'Pinjaman cair', sandbox: 'Sandbox', tagihan: 'Listrik & air', pajak: 'PBB', gaji: 'Gaji staf', fasilitas: 'Fasilitas', cicilan: 'Cicilan', renovasi: 'Renovasi', perbaikan: 'Perbaikan', upgrade: 'Upgrade', kebersihan: 'Kebersihan', bangunan: 'Bangunan', tanah: 'Tanah', promosi: 'Promosi', hadiah: 'Hadiah', lainnya: 'Lainnya' };
  const catRows = o => { const e = Object.entries(o).filter(([, v]) => v).sort((a, b) => b[1] - a[1]); return e.length ? e.map(([k, v]) => `<div class="kv"><span>${CAT[k] || k}</span><b>${rp(v)}</b></div>`).join('') : '<p class="empty">Belum ada.</p>'; };
  function chartSVG(hist) {
    if (!hist.length) return '<p class="empty">Grafik muncul setelah tutup buku bulan pertama.</p>';
    const data = hist.slice(-12), W = 320, H = 120, pad = 6;
    const max = Math.max(1, ...data.map(d => Math.max(d.inc, d.exp)));
    const bw = (W - pad) / data.length;
    let bars = '';
    data.forEach((d, i) => {
      const x = pad + i * bw, hi = Math.round((d.inc / max) * (H - 26)), he = Math.round((d.exp / max) * (H - 26));
      bars += `<rect x="${Math.round(x + bw * 0.12)}" y="${H - 14 - hi}" width="${Math.max(2, Math.round(bw * 0.36))}" height="${hi}" class="b-inc"><title>Masuk ${rp(d.inc)}</title></rect>`;
      bars += `<rect x="${Math.round(x + bw * 0.5)}" y="${H - 14 - he}" width="${Math.max(2, Math.round(bw * 0.36))}" height="${he}" class="b-exp"><title>Keluar ${rp(d.exp)}</title></rect>`;
      bars += `<text x="${x + bw / 2}" y="${H - 2}" class="b-lbl">${esc(d.label)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"><line x1="0" x2="${W}" y1="${H - 14}" y2="${H - 14}" class="axis"/>${bars}</svg>
      <div class="legend"><span><i class="b-inc"></i>Pemasukan</span><span><i class="b-exp"></i>Pengeluaran</span></div>`;
  }
  function sparkSVG(arr) {
    const W = 300, H = 60, min = Math.min(...arr), max = Math.max(...arr), span = max - min || 1;
    const pts = arr.map((v, i) => `${(i / Math.max(1, arr.length - 1)) * W},${H - 4 - ((v - min) / span) * (H - 8)}`).join(' ');
    return `<svg class="spark ${arr[arr.length - 1] >= arr[0] ? 'up' : 'down'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`;
  }
  PANELS.finance = () => {
    const S = G.S, est = G.monthlyEstimate(), bills = G.billBreakdown();
    let h = `<div class="kpis">
      <div><small>Kas</small><b class="${S.money < 0 ? 'neg' : ''}">${rp(S.money)}</b></div>
      <div><small>Total aset</small><b>${rp(G.assets())}</b></div>
      <div><small>Laba/bln</small><b class="${est.net < 0 ? 'neg' : 'pos'}">${(est.net >= 0 ? '+' : '') + rp(est.net)}</b></div></div>`;
    const daysLeft = 30 - (G.day() % 30);
    h += section(`Tagihan akhir bulan <small>(${daysLeft} hari lagi)</small>`, `<div class="paper">
      <div class="kv"><span>Listrik & air</span><b>${rp(bills.tagihan)}</b></div>
      <div class="kv"><span>PBB</span><b>${rp(bills.pajak)}</b></div>
      <div class="kv"><span>Gaji staf</span><b>${rp(bills.gaji)}</b></div>
      <div class="kv"><span>Perawatan fasilitas</span><b>${rp(bills.fasilitas)}</b></div>
      ${bills.cicilan ? `<div class="kv"><span>Cicilan</span><b>${rp(bills.cicilan)}</b></div>` : ''}
      <div class="kv total"><span>Total</span><b>${rp(bills.total)}</b></div></div>`);
    h += section('Bulan ini', `<div class="grid2 top paper"><div><h4>Pemasukan</h4>${catRows(S.month.inc)}</div><div><h4>Pengeluaran</h4>${catRows(S.month.exp)}</div></div>`);
    h += section('Riwayat 12 bulan', chartSVG(S.history));
    const active = S.loans.map(l => `<div class="row-card"><span class="slot sm">${I('coin', 18)}</span><div class="p-info"><b>${esc(l.name)}</b><small>Cicilan ${rp(l.monthly)}/bln · sisa ${l.left} bln</small></div>${btn(`Lunasi ${rp(G.payoffCost(l))}`, 'payloan', `data-id="${l.id}" ${S.money < G.payoffCost(l) ? 'disabled' : ''}`, 'btn btn-sm')}</div>`).join('');
    const offers = D.LOANS.map(l => {
      const monthly = Math.round(l.amount * (1 + l.rate * l.months) / l.months);
      return `<div class="row-card"><span class="slot sm">${I('scroll', 18)}</span><div class="p-info"><b>${l.name} · ${rp(l.amount)}</b><small>${l.months} bln · cicilan ${rp(monthly)}/bln</small></div>${l.level > S.level ? lock(l.level) : btn('Ajukan', 'loan', `data-id="${l.id}" ${S.loans.length >= 2 ? 'disabled' : ''}`, 'btn btn-sm')}</div>`;
    }).join('');
    h += section('Pinjaman bank', active + offers + '<p class="hint">Maksimal 2 pinjaman. Lunas lebih cepat dapat potongan 7%.</p>');
    h += section('Deposito <small>(bunga 0,4%/bln)</small>', `<div class="paper"><div class="kv big"><span>Saldo</span><b>${rp(S.depo)}</b></div>
      <div class="row-btns wrap">${[1e6, 10e6, 50e6].map(v => btn('+' + rp(v), 'depo-in', `data-v="${v}" ${S.money < v ? 'disabled' : ''}`, 'btn btn-sm')).join('')}${btn('Setor semua', 'depo-in', `data-v="all" ${S.money <= 0 ? 'disabled' : ''}`, 'btn btn-sm')}</div>
      <div class="row-btns wrap">${btn('Tarik 10jt', 'depo-out', `data-v="10000000" ${S.depo <= 0 ? 'disabled' : ''}`, 'btn btn-sm')}${btn('Tarik semua', 'depo-out', `data-v="all" ${S.depo <= 0 ? 'disabled' : ''}`, 'btn btn-sm')}</div></div>`);
    const st = S.stock, val = st.units * st.price, pl = val - st.cost;
    const p30 = st.hist[Math.max(0, st.hist.length - 31)], ch = (st.price / p30 - 1) * 100;
    h += S.level >= 3 ? section('Reksa dana properti', `<div class="paper">
        <div class="kv"><span>Harga/unit</span><b>${rp(st.price)} <span class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(1).replace('.', ',')}%</span></b></div>
        ${sparkSVG(st.hist)}
        <div class="kv"><span>Nilai milikmu</span><b>${rp(val)}</b></div>
        ${st.units ? `<div class="kv"><span>Untung/rugi</span><b class="${pl >= 0 ? 'pos' : 'neg'}">${(pl >= 0 ? '+' : '') + rp(pl)}</b></div>` : ''}
        <div class="row-btns wrap">${[1e6, 10e6, 50e6].map(v => btn('Beli ' + rp(v), 'stock-buy', `data-v="${v}" ${S.money < v ? 'disabled' : ''}`, 'btn btn-sm')).join('')}</div>
        <div class="row-btns wrap">${btn('Jual 50%', 'stock-sell', `data-v="0.5" ${st.units ? '' : 'disabled'}`, 'btn btn-sm')}${btn('Jual semua', 'stock-sell', `data-v="1" ${st.units ? '' : 'disabled'}`, 'btn btn-sm')}</div></div>`)
      : section('Reksa dana properti', `<p class="empty">${lock(3)} Terbuka di Level 3.</p>`);
    return { title: 'Keuangan', icon: 'chart', html: h };
  };

  /* ---------- PETA DEPOK ---------- */
  function drawMap(c) {
    // canvas peta dirender di resolusi layar: skala bulat k, teks minimal 12px CSS
    const g = c.getContext('2d'), W = 240, H = 200, dpr = window.devicePixelRatio || 1;
    const avail = Math.max(240, (c.parentElement ? c.parentElement.clientWidth - 16 : 240));
    const k = Math.max(1, Math.floor(avail * dpr / W));
    c.width = W * k; c.height = H * k;
    c.style.width = (W * k / dpr) + 'px'; c.style.height = (H * k / dpr) + 'px';
    g.setTransform(k, 0, 0, k, 0, 0);
    g.imageSmoothingEnabled = false;
    const R = Math.round, rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(R(x), R(y), R(w), R(h)); };
    const tx = (s, x, y, size, col, al = 'left') => {
      const fsDev = Math.max(R(size * k), R(12 * dpr));            // ukuran font di piksel layar, bulat
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      g.font = `600 ${fsDev}px "Pixelify Sans", monospace`; g.textAlign = al; g.textBaseline = 'top';
      g.lineJoin = 'round'; g.lineWidth = Math.max(2, R(2 * dpr)); g.strokeStyle = 'rgba(255,248,230,.9)'; g.strokeText(s, R(x * k), R(y * k));
      g.fillStyle = col; g.fillText(s, R(x * k), R(y * k)); g.restore();
    };
    rect(0, 0, W, H, '#86c25a');
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) rect(rnd() * W, rnd() * H, 2, 1, rnd() < 0.5 ? '#79b54f' : '#94cd66');
    // kampus UI
    rect(4, 4, 118, 62, '#5e9e43');
    for (let i = 0; i < 160; i++) { const x = 6 + rnd() * 114, y = 6 + rnd() * 58; rect(x, y, 3, 3, rnd() < 0.5 ? '#3f7f35' : '#4f8f3e'); }
    g.fillStyle = '#4a9fd0'; g.beginPath(); g.ellipse(46, 34, 20, 9, -0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(80, 22, 12, 6, 0.2, 0, 7); g.fill();
    rect(58, 40, 8, 14, '#d5d9de'); rect(58, 40, 8, 2, '#9aa0a6'); rect(60, 34, 4, 6, '#d5d9de');
    rect(18, 50, 24, 9, '#f2c230'); rect(18, 50, 24, 1, '#c98a1b');
    tx('KAMPUS UI', 63, 6, 8, '#fff3d6', 'center');
    tx('Danau Kenanga', 46, 45, 5, '#ffffff', 'center');
    // sungai Ciliwung
    g.strokeStyle = '#4a9fd0'; g.lineWidth = 4; g.beginPath(); g.moveTo(226, 0); for (let y = 0; y <= H; y += 10) g.lineTo(222 + Math.sin(y / 18) * 8, y); g.stroke();
    tx('Ciliwung', 214, 92, 5, '#2b4f8f', 'center');
    // Margonda
    rect(170, 30, 9, H - 30, '#6b6f78'); for (let y = 32; y < H; y += 8) rect(174, y, 1, 4, '#f2e6b0');
    g.save(); g.translate(186, 150); g.rotate(-Math.PI / 2); tx('JL. MARGONDA', 0, 0, 6, '#3b2316'); g.restore();
    // Juanda
    rect(150, 112, 70, 7, '#6b6f78'); tx('Jl. Juanda', 200, 120, 5, '#3b2316', 'center');
    // rel KRL
    rect(150, 0, 5, H, '#8a7f73'); for (let y = 0; y < H; y += 4) rect(149, y, 7, 1, '#6b4a2f'); rect(151, 0, 1, H, '#c9ccd1'); rect(153, 0, 1, H, '#c9ccd1');
    [['St. UI', 58], ['St. Pondok Cina', 96], ['St. Depok Baru', 158]].forEach(([n, y]) => { rect(144, y, 17, 6, '#d33b3b'); rect(144, y, 17, 1, '#f2c230'); tx(n, 141, y, 5, '#3b2316', 'right'); });
    // jalan kampung
    rect(60, 66, 4, 70, '#b8a98e'); rect(60, 80, 90, 4, '#b8a98e'); rect(90, 120, 60, 3, '#b8a98e');
    tx('Kukusan', 74, 86, 6, '#3b2316'); tx('Beji', 98, 126, 6, '#3b2316'); tx('Kober', 158, 70, 6, '#3b2316');
    // Situ & Margo
    g.fillStyle = '#4a9fd0'; g.beginPath(); g.ellipse(132, 178, 16, 8, 0, 0, 7); g.fill(); tx('Situ Rawa Besar', 132, 188, 5, '#2b4f8f', 'center');
    rect(186, 140, 22, 14, '#d5d9de'); rect(186, 140, 22, 3, '#9aa0a6'); tx('Margo City', 197, 155, 5, '#3b2316', 'center');
    // Gunadarma: Kampus D (UFO) di Margonda, Kampus E di Kelapa Dua
    rect(190, 92, 14, 10, '#e6e2da'); rect(186, 89, 22, 3, '#c9ccd1'); rect(193, 86, 8, 3, '#7fb0d8');
    tx('Gunadarma D', 197, 103, 5, '#5a2f8a', 'center'); tx('"UFO"', 197, 82, 5, '#5a2f8a', 'center');
    rect(204, 24, 22, 12, '#7a4fb0'); tx('Gunadarma E', 215, 37, 5, '#5a2f8a', 'center');
    tx('U', 232, 186, 7, '#3b2316', 'center'); rect(231, 194, 2, 4, '#3b2316');
    // pin tanah
    D.LOTS.forEach(l => {
      const ls = G.lotState(l.id), [x, y] = l.map;
      const icon = ls.owned ? 'house' : l.level > G.S.level ? 'lock' : 'pin';
      const ic = Pixel.iconCanvas(icon);
      if (UI.mapSel === l.id) { rect(x - 8, y - 8, 16, 16, 'rgba(255,240,170,.75)'); }
      g.drawImage(ic, R(x - ic.width / 2), R(y - ic.height / 2));
    });
  }
  PANELS.map = () => {
    const S = G.S;
    const cards = D.LOTS.map(l => {
      const ls = G.lotState(l.id), b = S.buildings.find(x => x.lot === l.id), job = S.jobs.find(j => j.type === 'build' && j.lot === l.id);
      let act, sub;
      const look = btn(I('map', 12) + ' Lihat', 'look-lot', `data-id="${l.id}"`, 'btn btn-sm');
      if (b) { sub = `${esc(b.name)} · ${b.floors} lantai · ${b.floors * b.rpf} kamar`; act = ''; }
      else if (job) { sub = `${esc(job.name)} sedang dibangun`; act = `<span class="owned">${pct(G.jobProgress(job))}</span>`; }
      else if (ls.owned) { sub = `Tanah kosong milikmu · nilai ${rp(G.lotValue(ls))}`; act = btn(`Bangun ${rp(G.buildCost(l.id))}`, 'build-kos', `data-id="${l.id}" ${S.money < G.buildCost(l.id) ? 'disabled' : ''}`, 'btn btn-sm btn-go'); }
      else if (l.level > S.level) { sub = l.perk; act = lock(l.level); }
      else { sub = l.perk; act = btn(rp(l.price), 'buy-lot', `data-id="${l.id}" ${S.money < l.price ? 'disabled' : ''}`, 'btn btn-sm btn-go'); }
      return `<article class="card lot ${ls.owned ? 'owned' : ''} ${UI.mapSel === l.id ? 'sel' : ''}" id="lot-${l.id}"><span class="slot sm">${I(ls.owned ? 'house' : l.level > S.level ? 'lock' : 'pin', 20)}</span>
        <div class="p-info"><b>${l.name}</b><small class="area">${esc(l.area)}</small><small>${sub}</small><small class="eff">${l.rpf} kamar/lantai · sewa ×${l.mult.toFixed(2).replace('.', ',')}</small></div><div class="lot-acts">${act}${look}</div></article>`;
    }).join('');
    const marks = [['ui', 'Kampus UI'], ['gunadarma', 'Gunadarma'], ['stasiun', 'Stasiun UI'], ['mall', 'Margo City'], ['masjid', 'Masjid']];
    return {
      title: 'Peta kawasan', icon: 'map',
      html: `<div class="map-wrap paper"><canvas id="minimap" aria-label="Minimap kawasan"></canvas>
        <div class="legend map-legend"><span><i style="background:#e8772e"></i>Kos kamu</span><span><i style="background:#5aa83a"></i>Tanahmu</span><span><i style="background:#d9b25a"></i>Dijual</span><span><i style="background:#8d939a"></i>Terkunci</span><span><i style="border:2px solid #fff;background:transparent"></i>Kamera</span></div></div>
        <p class="hint center">Ketuk minimap untuk lompat ke sana. Di peta besar: geser (drag / WASD / panah), zoom (scroll / + −).</p>
        <div class="row-chips">${marks.map(([id, n]) => btn(n, 'look-seg', `data-id="${id}"`, 'btn btn-sm')).join('')}</div>
        ${section('Tanah & kos', cards)}<p class="hint">Nilai tanah naik sedikit tiap bulan. Kos baru dibangun kontraktor (${D.BUILD.days} hari) dan mulai dengan 1 lantai.</p>`,
      after: () => {
        const c = $('#minimap'); if (!c) return;
        c.dataset.w = Math.floor(c.parentElement.clientWidth - 16);
        Scene.drawMinimap(c, +c.dataset.w);
        c.onclick = e => { Scene.minimapJump(c, e.clientX, e.clientY); Scene.drawMinimap(c, +c.dataset.w); Sound.play('click'); };
      },
    };
  };

  /* ---------- KALENDER ---------- */
  function calMarks(m, d) {
    const out = [];
    if (m === 8 && d === 1) out.push(['cap', 'Musim maba dimulai']);
    if (m === 8 && d === 17) out.push(['flag', 'Lomba 17 Agustus']);
    if (m === 4 && d === 10) out.push(['dome', 'Mudik Lebaran']);
    if (m === 12 && d === 30) out.push(['star', 'Malam tahun baru']);
    if ((m === 2 || m === 8) && d === 22) out.push(['cap', 'Wisuda UI']);
    if (d === 30) out.push(['coin', 'Tutup buku & bayar tagihan']);
    const a = D.academic(m, d), prev = d > 1 ? D.academic(m, d - 1) : D.academic(m === 1 ? 12 : m - 1, 30);
    if ((a.id === 'uas' || a.id === 'uts') && prev.id !== a.id) out.push(['book', a.name + ' mulai']);
    return out;
  }
  PANELS.calendar = () => {
    const S = G.S, now = G.date();
    const absMonth = (now.y - 1) * 12 + now.m - 1 + UI.calOffset;
    const y = Math.floor(absMonth / 12) + 1, m = absMonth % 12 + 1;
    const startDay = (y - 1) * 360 + (m - 1) * 30;
    let cells = D.DAYS.map(d => `<div class="cal-h">${d}</div>`).join('');
    const lead = startDay % 7;
    for (let i = 0; i < lead; i++) cells += '<div class="cal-c empty"></div>';
    const legend = [];
    for (let d = 1; d <= 30; d++) {
      const marks = calMarks(m, d);
      const bdays = G.tenantList().filter(t => t.bday && t.bday.m === m && t.bday.d === d);
      const today = UI.calOffset === 0 && d === now.d;
      marks.forEach(mk => legend.push(`<div class="kv"><span>${I(mk[0], 14)} ${d} ${D.MONTHS_S[m - 1]}</span><b>${mk[1]}</b></div>`));
      bdays.forEach(t => legend.push(`<div class="kv"><span>${I('cake', 14)} ${d} ${D.MONTHS_S[m - 1]}</span><b>Ultah ${esc(first(t.name))} (${G.roomOf(t).num})</b></div>`));
      cells += `<div class="cal-c ${today ? 'today' : ''} ${D.academic(m, d).quiet ? 'quiet' : ''}"><span class="cal-n">${d}</span><span class="cal-m">${marks.map(mk => I(mk[0], 9)).join('')}${bdays.slice(0, 2).map(t => `<img class="pi cal-av" src="${Pixel.avatarURL(t.look)}" width="12" height="18" alt="">`).join('')}</span></div>`;
    }
    const h = `<div class="cal-nav">${btn('◀', 'cal', 'data-v="-1"', 'btn btn-sq')}<b>${D.MONTHS[m - 1]} · Tahun ${y}</b>${btn('▶', 'cal', 'data-v="1"', 'btn btn-sq')}</div>
      <div class="paper"><div class="cal-sub">${D.SEASON_NAME[D.season(m)]}</div><div class="cal-grid">${cells}</div></div>
      ${section('Agenda', legend.length ? `<div class="paper">${legend.join('')}</div>` : '<p class="empty">Tidak ada agenda khusus.</p>')}
      <p class="hint">Kotak bergaris = pekan ujian (UTS/UAS). Penghuni lebih sensitif dengan suara berisik.</p>`;
    return { title: 'Kalender', icon: 'calendar', html: h };
  };

  /* ---------- MISI ---------- */
  PANELS.missions = () => {
    const list = D.MISSIONS.map(m => ({ m, s: G.missionState(m) }));
    list.sort((a, b) => (a.s.claimed - b.s.claimed) || ((b.s.done && !b.s.claimed) - (a.s.done && !a.s.claimed)));
    const h = list.map(({ m, s }) => {
      const p = s.claimed ? 1 : clamp(s.cur / s.target, 0, 1);
      const prog = s.claimed ? '' : (m.money ? `${rp(s.cur)} / ${rp(s.target)}` : m.dec ? `${String(s.cur).replace('.', ',')} / ${s.target}` : `${Math.min(s.cur, s.target)} / ${s.target}`);
      const act = s.claimed ? `<span class="owned">${I('check', 12)}</span>` : s.done ? btn('Klaim', 'claim', `data-id="${m.id}"`, 'btn btn-sm btn-go pulse') : `<span class="reward">${rp(m.reward)}</span>`;
      return `<article class="card mission ${s.claimed ? 'done' : s.done ? 'ready' : ''}"><span class="slot sm">${I(s.claimed ? 'check' : 'scroll', 18)}</span>
        <div class="p-info"><b>${m.name}</b><small>${m.desc}</small>${s.claimed ? '' : `<div class="progress sm"><i style="width:${p * 100}%"></i></div><small class="eff">${prog} · +${m.xp} XP</small>`}</div>${act}</article>`;
    }).join('');
    return { title: 'Papan misi', icon: 'scroll', html: h };
  };

  /* ---------- MENU ---------- */
  PANELS.menu = () => {
    const S = G.S;
    const saved = G.lastSave ? Math.round((Date.now() - G.lastSave) / 1000) : null;
    let h = `<div class="person-card">${portrait(G.NPC.owner, 3)}<div class="p-info"><b class="p-name">${esc(S.owner)}</b><small>Juragan ${esc(S.kosName)} · Hari ke-${G.dayNo()}</small><small>${S.stats.tenantsTotal} penghuni pernah tinggal · total sewa ${rp(S.stats.rentTotal)}</small></div></div>`;
    h += section('Simpan', `<div class="row-btns wrap">${btn(I('save', 14) + ' Simpan', 'save')}${btn('Ekspor save', 'export')}${btn('Impor save', 'import')}</div>
      <input type="file" id="import-file" accept=".json,application/json" hidden>
      <p class="hint">Tersimpan otomatis tiap tengah malam${saved != null ? ` · terakhir ${saved < 60 ? saved + ' detik' : Math.round(saved / 60) + ' menit'} lalu` : ''}.</p>`);
    h += section('Pengaturan', `
      <label class="toggle"><input type="checkbox" data-setting="sound" ${S.settings.sound ? 'checked' : ''}><span>Efek suara</span></label>
      <label class="toggle"><input type="checkbox" data-setting="report" ${S.settings.report ? 'checked' : ''}><span>Laporan bulanan</span></label>
      <div class="row-btns">${btn('Cara main', 'guide')}${btn('Riwayat', 'open', 'data-p="log"')}${btn('Kalender', 'open', 'data-p="calendar"')}</div>`);
    if (!S.sandbox) h += section(I('flask', 14) + ' Mode Sandbox', `<p class="hint">Mau main santai tanpa batas uang? Mode Sandbox membuka menu cheat: tambah uang, hati penuh, naik level, ganti cuaca, lewati waktu. Save ini akan ditandai <b>SANDBOX</b>.</p>${btn('Aktifkan Mode Sandbox', 'sandbox-on', '', 'btn btn-block')}`);
    else h += section(I('flask', 14) + ' Mode Sandbox <span class="chip chip-sandbox">AKTIF</span>', `
        <div class="row-btns wrap">${btn('+Rp10jt', 'cheat-money', 'data-v="10000000"')}${btn('+Rp100jt', 'cheat-money', 'data-v="100000000"')}${btn('+Rp1M', 'cheat-money', 'data-v="1000000000"')}</div>
        <div class="offer-row"><input type="number" id="cheat-amount" min="0" step="1000000" placeholder="Atur kas jadi… (Rp)">${btn('Atur', 'cheat-set', '', 'btn btn-go')}</div>
        <div class="row-btns wrap">${btn('Naik level', 'cheat-level')}${btn('Reputasi penuh', 'cheat-rep')}${btn('Hati penuh', 'cheat-hearts')}${btn('+5 calon', 'cheat-app')}${btn('Selesaikan kerja', 'cheat-jobs')}</div>
        <div class="row-btns wrap">${btn(I('sun', 12) + ' Cerah', 'cheat-weather', 'data-v="cerah"')}${btn(I('rain', 12) + ' Hujan', 'cheat-weather', 'data-v="hujan"')}${btn(I('storm', 12) + ' Badai', 'cheat-weather', 'data-v="badai"')}</div>
        <div class="row-btns wrap">${btn('Lewati 1 hari', 'cheat-skip', 'data-v="1"')}${btn('Lewati 7 hari', 'cheat-skip', 'data-v="7"')}${btn('Lewati 30 hari', 'cheat-skip', 'data-v="30"')}</div>`);
    h += section('Zona bahaya', btn('Mulai game baru', 'new-game', '', 'btn btn-danger btn-block'));
    return { title: 'Menu', icon: 'menu', html: h };
  };
  PANELS.log = () => {
    const S = G.S;
    const h = S.log.length ? S.log.map(l => { const d = G.date(l.t); const m = l.t % 1440; return `<div class="log-row">${I(l.icon, 14)}<p>${esc(l.msg)}</p><small>${d.d} ${d.mshort} · ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}</small></div>`; }).join('') : '<p class="empty">Belum ada kejadian.</p>';
    return { title: 'Riwayat', icon: 'scroll', html: `<div class="paper">${h}</div>` };
  };

  /* =========================================================
     MODAL & DIALOG
     ========================================================= */
  UI.confirm = (o, fn) => { UI.local = { type: 'confirm', ...o, onYes: fn }; G.hold = true; renderModal(true); };
  UI.info = o => { UI.local = { type: 'info', ...o }; G.hold = true; renderModal(true); };
  UI.say = o => { UI.local = { type: 'say', ...o }; G.hold = true; renderModal(true); };
  function closeLocal() { const next = UI.local && UI.local.then; UI.local = null; G.hold = false; if (next) next(); renderModal(true); }

  let typer = null;
  function typeText(el, full) {
    clearInterval(typer);
    if (!el) return;
    el.textContent = ''; let i = 0;
    el.dataset.full = full;
    typer = setInterval(() => {
      i += 2; el.textContent = full.slice(0, i);
      if (i % 6 === 0) Sound.play('blip');
      if (i >= full.length) { clearInterval(typer); typer = null; el.textContent = full; }
    }, 22);
  }
  function finishTyping() { if (!typer) return false; clearInterval(typer); typer = null; const el = document.querySelector('.dlg-text p'); if (el) el.textContent = el.dataset.full; return true; }

  function lookFor(m) {
    if (m.look) return m.look;
    if (m.who) { const t = G.S.tenants[m.who] || G.S.applicants.find(a => a.id === m.who); if (t) return t.look; }
    if (m.npc && G.NPC[m.npc]) return G.NPC[m.npc];
    return G.NPC.owner;
  }
  function dialogHTML(m, choicesHTML) {
    const look = lookFor(m);
    return `<div class="dlg" role="dialog" aria-modal="true">
      <div class="dlg-box">
        <div class="dlg-text">${m.title ? `<b class="dlg-title">${esc(m.title)}</b>` : ''}<p></p>${choicesHTML}</div>
        <div class="dlg-side"><div class="dlg-portrait">${Pixel.avatar(look, innerWidth <= 760 ? 3 : 5)}</div><div class="nameplate">${esc(m.name || '')}</div></div>
      </div></div>`;
  }
  function renderModal(force) {
    const root = $('#modal-root');
    if (!UI.local) G.dropStale();
    const m = UI.local || G.queue[0] || null;
    if (!force && m === UI.modalObj) {
      if (m && m.type === 'event') root.querySelectorAll('[data-cost]').forEach(b => { b.disabled = G.S.money < +b.dataset.cost; });
      return;
    }
    UI.modalObj = m;
    if (!m) { root.innerHTML = ''; root.className = ''; clearInterval(typer); return; }
    root.className = 'show ' + (m.type === 'event' || m.type === 'say' ? 'm-dlg' : 'm-win');
    if (m.type === 'event') {
      root.innerHTML = dialogHTML(m, `<div class="choices">${m.choices.map((c, i) => `<button class="choice ${c.danger ? 'danger' : ''}" data-choice="${i}" ${c.cost ? `data-cost="${c.cost}" ${G.S.money < c.cost ? 'disabled' : ''}` : ''}>
          <span class="ch-label">${esc(c.label)}${c.cost ? ` <span class="cost">${rp(c.cost)}</span>` : ''}</span><small>${esc(c.hint || '')}</small></button>`).join('')}
          ${G.deferEvent ? `<div class="later-row"><small>${m.deadline ? `Sisa waktu ${fmtDur(Math.max(0, m.deadline - G.S.t))}. ` : ''}Kalau dibiarkan: otomatis "${esc(m.choices[G.eventDefault(m)].label.replace(/^["“]|["”]$/g, ''))}".</small><button class="btn btn-sm" data-act="defer">Nanti dulu</button></div>` : ''}</div>`);
      typeText(root.querySelector('.dlg-text p'), m.text);
      return;
    }
    if (m.type === 'ask') {
      root.className = 'show m-dlg';
      root.innerHTML = dialogHTML(m, `<div class="choices">${m.choices.map((c, i) => `<button class="choice" data-choice="${i}"><span class="ch-label">${esc(c.label)}</span></button>`).join('')}</div>`);
      typeText(root.querySelector('.dlg-text p'), m.text);
      return;
    }
    if (m.type === 'say') {
      root.innerHTML = dialogHTML(m, `<div class="choices"><button class="choice primary" data-choice="0"><span class="ch-label">${esc(m.yes || 'Lanjut')}</span></button></div>`);
      typeText(root.querySelector('.dlg-text p'), m.text);
      return;
    }
    let inner = '';
    if (m.type === 'report') {
      const r = m.data;
      inner = `<h2>${I('scroll', 22)} Tutup buku ${esc(r.label)}</h2>
        <div class="big-net ${r.net >= 0 ? 'pos' : 'neg'}">${r.net >= 0 ? 'Untung' : 'Rugi'} ${D.rpFull(Math.abs(r.net))}</div>
        <div class="grid2 top paper"><div><h4>Pemasukan</h4>${catRows(r.inc)}</div><div><h4>Pengeluaran</h4>${catRows(r.exp)}</div></div>
        ${r.bunga ? `<p class="hint">Bunga deposito ${rp(r.bunga)} masuk ke saldo deposito.</p>` : ''}
        <div class="kpis small"><div><small>Kas</small><b class="${r.money < 0 ? 'neg' : ''}">${rp(r.money)}</b></div><div><small>Penghuni</small><b>${r.tenants}/${r.rooms}</b></div><div><small>Reputasi</small><b>${r.rep.toFixed(1).replace('.', ',')}</b></div></div>
        <div class="choices"><button class="choice primary" data-choice="0"><span class="ch-label">Lanjut</span></button></div>`;
    } else if (m.type === 'levelup') {
      inner = `<div class="lv-burst">${I('star', 54)}</div><h2 class="center">Level ${m.level}!</h2>
        <p class="center">Bonus naik level <b>${rp(m.reward)}</b> masuk kas.</p>
        ${m.unlocks.length ? `<h4>Baru terbuka</h4><div class="unlocks">${m.unlocks.map(u => `<span>${I(u[0], 14)} ${esc(u[1])}</span>`).join('')}</div>` : ''}
        <div class="choices"><button class="choice primary" data-choice="0"><span class="ch-label">Mantap!</span></button></div>`;
    } else if (m.type === 'confirm') {
      inner = `<h2>${m.icon ? I(m.icon, 22) : ''} ${esc(m.title)}</h2><p>${m.text}</p>
        <div class="choices row"><button class="choice" data-choice="1"><span class="ch-label">Batal</span></button><button class="choice ${m.danger ? 'danger' : 'primary'}" data-choice="0"><span class="ch-label">${esc(m.yes || 'Ya')}</span></button></div>`;
    } else if (m.type === 'info') {
      inner = `<h2>${m.icon ? I(m.icon, 22) : ''} ${esc(m.title)}</h2>${m.html}
        <div class="choices"><button class="choice primary" data-choice="0"><span class="ch-label">${esc(m.yes || 'Oke')}</span></button></div>`;
    }
    root.innerHTML = `<div class="win" role="dialog" aria-modal="true">${inner}</div>`;
  }
  function onChoice(i) {
    if (finishTyping()) return;
    const m = UI.local;
    if (m) {
      const fn = m.type === 'confirm' && i === 0 ? m.onYes : m.type === 'ask' && m.choices[i] ? m.choices[i].fn : null;
      closeLocal();
      if (fn) fn();
      Sound.play('click');
      UI.dirty = true; renderPanel(true);
      return;
    }
    const q = G.queue[0]; if (!q) return;
    if (q.type === 'event') G.resolveEvent(i);
    else { G.queue.shift(); G.dropStale(); Sound.play('click'); }
    renderModal(true); UI.dirty = true; renderPanel(true);
  }

  const GUIDE = `<ol class="guide">
    <li><b>Ketuk jendela</b> kamar untuk atur harga, pasang upgrade, atau ngobrol dengan penghuni. Geser layar untuk melihat sekeliling, cubit atau scroll untuk zoom.</li>
    <li>Buka <b>Calon</b> lalu tawarkan kamar kosong. Persen = peluang diterima.</li>
    <li>Ubah <b>gudang</b> jadi kamar baru lewat renovasi. Butuh 1 tukang yang bebas.</li>
    <li><b>Ngobrol</b> tiap hari dan <b>kasih hadiah</b> dari Warung supaya makin akrab. Cek kalender untuk ulang tahun penghuni.</li>
    <li>Sewa dibayar tiap 30 hari. Tagihan, gaji, dan PBB dipotong saat tutup buku tanggal 30.</li>
    <li>Agustus = <b>musim maba UI</b>, calon penghuni membanjir. Pekan UTS/UAS bikin penghuni sensitif sama suara berisik.</li>
    <li><kbd>Spasi</kbd> jeda · <kbd>1</kbd>–<kbd>4</kbd> kecepatan · <kbd>Esc</kbd> tutup panel.</li>
  </ol>`;

  /* =========================================================
     AKSI
     ========================================================= */
  const ACT = {
    'renov': d => G.renovate(d.id),
    'repair': d => G.repair(d.id),
    'clean': d => G.clean(d.id),
    'install': d => G.install(d.id, d.up),
    'rent-market': d => G.setRent(d.id, G.marketRent(G.S.rooms[d.id])),
    'offer': d => doOffer(d.app, d.id),
    'offer-sel': d => { const sel = document.querySelector(`select[data-sel="${d.app}"]`); if (sel && sel.value) { delete UI.sel[d.app]; doOffer(d.app, sel.value); } },
    'dismiss': d => G.dismissApplicant(d.id),
    'talk': d => talkMenu(d.id, true),
    'wa-reply': d => G.replyChat(d.id, +d.i),
    'gift-open': d => { UI.giftFor = UI.giftFor === d.id ? null : d.id; },
    'gift': d => {
      const t = G.S.tenants[d.id], r = G.gift(d.id, d.k); if (!r || !t) return;
      if (r.taste) { t.known = t.known || {}; t.known[d.k] = r.taste; }
      UI.giftFor = null;
      UI.say({ look: t.look, name: t.name, text: r.line, title: r.taste ? (r.taste === 'love' ? 'Suka banget!' : r.taste === 'like' ? 'Suka' : r.taste === 'hate' ? 'Kurang suka' : 'Biasa saja') + (r.bday ? ' · Ulang tahun ×4' : '') : '' });
    },
    'persuade': d => { const t = G.S.tenants[d.id], r = G.persuade(d.id); if (r && t) UI.say({ look: t.look, name: t.name, text: r.line, title: r.ok ? 'Perpanjang!' : 'Tetap pindah' }); },
    'evict': d => { const t = G.S.tenants[d.id]; if (t) UI.confirm({ icon: 'door', title: `Minta ${first(t.name)} keluar?`, text: 'Kamar jadi kosong, reputasi turun sedikit, dan penghuni lain ikut sedikit kesal.', yes: 'Ya, minta keluar', danger: true }, () => G.evict(d.id)); },
    'build-floor': d => { const b = G.bld(d.id), f = b && G.floorInfo(b); if (!f || f.busy) return; if (f.level > G.S.level) return showToast({ msg: `Lantai ${f.next} terbuka di Level ${f.level}.`, icon: 'lock', kind: 'bad' }); UI.confirm({ icon: 'hammer', title: `Bangun lantai ${f.next}?`, text: `${esc(b.name)} dapat ${b.rpf} kamar baru. Biaya <b>${rp(f.cost)}</b>, selesai ${f.days} hari.`, yes: 'Bangun' }, () => G.buildFloor(d.id)); },
    'facility': d => G.buyFacility(d.id),
    'maintain-all': () => G.maintainAll(),
    'clean-all': () => G.cleanAll(),
    'bakti': () => G.kerjaBakti(),
    'mass-b': d => { UI.massB = d.id; Scene.focus(d.id); },
    'mass-up': d => { const u = D.UPGRADES[d.up], info = G.massUpgradeInfo(d.id, d.up); UI.confirm({ icon: u.icon, title: `Pasang ${u.name} massal?`, text: `${info.rooms.length} kamar di ${esc(G.bld(d.id).name)}. Total <b>${rp(info.cost)}</b>.`, yes: 'Pasang semua' }, () => G.massUpgrade(d.id, d.up)); },
    'hire': d => G.hire(d.id),
    'fire': d => G.fire(d.id),
    'buy': d => G.buyGift(d.k, +d.n),
    'loan': d => { const l = D.LOANS.find(x => x.id === d.id); const m = Math.round(l.amount * (1 + l.rate * l.months) / l.months); UI.confirm({ icon: 'coin', title: `Ajukan ${l.name}?`, text: `Dana <b>${rp(l.amount)}</b> cair sekarang. Cicilan <b>${rp(m)}/bln</b> selama ${l.months} bulan (total ${rp(m * l.months)}).`, yes: 'Ajukan' }, () => G.takeLoan(d.id)); },
    'payloan': d => G.payLoan(d.id),
    'depo-in': d => G.depoIn(d.v === 'all' ? G.S.money : +d.v),
    'depo-out': d => G.depoOut(d.v === 'all' ? G.S.depo : +d.v),
    'stock-buy': d => G.stockBuy(+d.v),
    'stock-sell': d => G.stockSell(+d.v),
    'buy-lot': d => { const l = G.lotDef(d.id); UI.confirm({ icon: 'map', title: `Beli ${l.name}?`, text: `${esc(l.area)}. Harga <b>${rp(l.price)}</b>. Setelah dibeli kamu bisa bangun kos baru di sini.`, yes: 'Beli tanah' }, () => G.buyLot(d.id)); },
    'build-kos': d => { const l = G.lotDef(d.id); UI.confirm({ icon: 'house', title: `Bangun kos di ${l.name}?`, text: `Biaya <b>${rp(G.buildCost(d.id))}</b>, selesai ${D.BUILD.days} hari. Mulai dengan 1 lantai berisi ${l.rpf} kamar.`, yes: 'Bangun' }, () => G.buildKos(d.id)); },
    'pick-bld': d => { Scene.setBuilding(d.id); if (d.closepanel) UI.close(); },
    'look-lot': d => { Scene.focus(d.id); UI.mapSel = d.id; if (innerWidth <= 760) UI.close(); },
    'look-seg': d => { Scene.focusSeg(d.id); if (innerWidth <= 760) UI.close(); },
    'claim': d => G.claimMission(d.id),
    'open': d => UI.open(d.p),
    'cal': d => { UI.calOffset += +d.v; },
    'save': () => { G.save(); showToast({ msg: 'Game tersimpan.', icon: 'save', kind: 'good' }); },
    'export': () => {
      const blob = new Blob([G.exportSave()], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      const dt = G.date(); a.download = `kos-ui-${G.S.kosName.replace(/[^\w]+/g, '-').toLowerCase()}-th${dt.y}-${dt.mshort.toLowerCase()}.json`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    'import': () => { const f = $('#import-file'); if (f) f.click(); },
    'guide': () => UI.info({ icon: 'book', title: 'Cara main', html: GUIDE }),
    'sandbox-on': () => UI.confirm({ icon: 'flask', title: 'Aktifkan Mode Sandbox?', text: 'Menu cheat terbuka dan save ini ditandai <b>SANDBOX</b> selamanya.', yes: 'Aktifkan' }, () => G.cheat.enable()),
    'cheat-money': d => G.cheat.money(+d.v),
    'cheat-set': () => { const v = +($('#cheat-amount') || {}).value; if (isFinite(v) && v >= 0) G.cheat.setMoney(Math.min(v, 1e15)); },
    'cheat-level': () => G.cheat.level(),
    'cheat-rep': () => G.cheat.rep(),
    'cheat-hearts': () => G.cheat.hearts(),
    'cheat-app': () => G.cheat.applicants(),
    'cheat-jobs': () => G.cheat.finishJobs(),
    'cheat-weather': d => G.cheat.weather(d.v),
    'cheat-skip': d => G.cheat.skip(+d.v),
    'zoom': d => Scene.zoom(+d.v),
    'recenter': () => Scene.center(),
    'new-game': () => UI.confirm({ icon: 'warn', title: 'Mulai game baru?', text: 'Progres sekarang <b>dihapus permanen</b>. Ekspor save dulu kalau mau menyimpannya.', yes: 'Hapus & mulai baru', danger: true }, () => { G.wipe(); UI.close(); showStart(); }),
  };
  function talkMenu(tid, first_) {
    const t = G.S.tenants[tid]; if (!t) return;
    const hello = first_ ? (G.hearts(t) >= 6 ? `Eh, ${G.S.owner}! Sini duduk, ngobrol.` : t.sat < 35 ? 'Oh... iya, ada apa?' : pick(['Halo! Ada apa nih?', 'Eh, halo. Mau ngobrol?', 'Hai! Lagi santai kok.'])) : pick(['Mau ngobrolin apa lagi?', 'Terus, terus?', 'Ada lagi?']);
    UI.local = {
      type: 'ask', look: t.look, name: t.name, title: `${G.hearts(t)}/10 hati · ${satWord(t.sat)[1]}`, text: hello,
      choices: G.TOPICS.map(([k, label]) => ({ label, fn: () => { const r = G.talkTopic(tid, k); if (r) UI.say({ look: t.look, name: t.name, text: r.line, title: r.gain ? `+${r.gain} keakraban` : label, yes: 'Lanjut', then: () => talkMenu(tid, false) }); } }))
        .concat([{ label: 'Udah dulu ya', fn: () => {} }]),
    };
    G.hold = true; renderModal(true);
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function doOffer(appId, roomId) {
    const a = G.S.applicants.find(x => x.id === appId), r = G.S.rooms[roomId];
    const res = G.offer(appId, roomId); if (!res || !a) return;
    UI.say({ look: a.look, name: a.name, text: res.line, title: res.ok ? `Pindah ke Kamar ${r.num}! Sewa pertama ${rp(r.rent)} masuk.` : `Menolak Kamar ${r.num}` });
  }

  /* =========================================================
     INPUT
     ========================================================= */
  function bindInput() {
    document.addEventListener('pointerdown', () => { UI.pointerDown = true; Sound.ensure(); }, true);
    document.addEventListener('pointerup', () => { UI.pointerDown = false; }, true);
    document.addEventListener('pointercancel', () => { UI.pointerDown = false; }, true);
    document.addEventListener('click', e => {
      if (e.target.closest('#modal-root.m-dlg') && !e.target.closest('[data-choice]')) { if (finishTyping()) return; if (UI.local && UI.local.type === 'say') { onChoice(0); return; } }
      const t = e.target.closest('[data-choice],[data-act],[data-open],[data-close],[data-speed],[data-room]');
      if (!t || t.disabled) return;
      if (t.dataset.choice != null) { onChoice(+t.dataset.choice); return; }
      if (G.S == null) return;
      if (t.dataset.speed != null) { G.setSpeed(+t.dataset.speed); if (+t.dataset.speed) UI.prevSpeed = +t.dataset.speed; Sound.play('click'); return; }
      if (t.dataset.close != null) { UI.close(); return; }
      if (t.dataset.open) { const ty = t.dataset.open; if (UI.panel && UI.panel.type === ty) UI.close(); else { if (ty === 'calendar') UI.calOffset = 0; UI.open(ty); } Sound.play('click'); return; }
      if (t.dataset.act) { const f = ACT[t.dataset.act]; if (f) { f(t.dataset); UI.dirty = true; renderPanel(true); renderModal(); } return; }
      if (t.dataset.room) { UI.open('room', t.dataset.room); Sound.play('click'); }
    });
    document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.rent) { const v = $('#rent-val'); if (v) v.textContent = D.rpFull(+t.value); } });
    document.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.rent) { G.setRent(t.dataset.rent, +t.value); UI.dirty = true; renderPanel(true); t.blur(); }
      else if (t.dataset.sel) { UI.sel[t.dataset.sel] = t.value; UI.dirty = true; renderPanel(true); }
      else if (t.dataset.setting) { G.S.settings[t.dataset.setting] = t.checked; G.save(); }
      else if (t.id === 'import-file' && t.files && t.files[0]) {
        const reader = new FileReader();
        reader.onload = () => {
          try { G.importSave(String(reader.result)); Scene.setBuilding(G.S.buildings[0].id); UI.close(); showToast({ msg: 'Save berhasil diimpor.', icon: 'save', kind: 'good' }); }
          catch (err) { showToast({ msg: 'Gagal impor: ' + err.message, icon: 'warn', kind: 'bad' }); }
        };
        reader.readAsText(t.files[0]);
      }
    });
    document.addEventListener('keydown', e => {
      if (!G.S || !$('#start').hidden) return;
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
      if (e.key === 'Escape') { if (UI.local) closeLocal(); else if (UI.panel) UI.close(); }
      else if (e.code === 'Space' || e.key === 'Enter') {
        if (UI.local || G.queue.length) { if (UI.local && UI.local.type === 'say' || G.queue[0] && G.queue[0].type !== 'event') { e.preventDefault(); onChoice(0); } else if (finishTyping()) e.preventDefault(); return; }
        if (e.code === 'Space') { e.preventDefault(); if (G.S.speed) { UI.prevSpeed = G.S.speed; G.setSpeed(0); } else G.setSpeed(UI.prevSpeed || 1); }
      }
      else if (/^[1-4]$/.test(e.key)) G.setSpeed(+e.key);
    });
    window.addEventListener('beforeunload', () => G.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.S) G.save(); });
    Scene.onHit = h => {
      Sound.play('click');
      if (h.type === 'room') UI.open('room', h.id);
      else if (h.type === 'door') UI.open('applicants');
      else if (h.type === 'facility') UI.open('build');
      else if (h.type === 'build-floor') ACT['build-floor']({ id: h.id || Scene.current() });
      else if (h.type === 'lot') {
        UI.mapSel = h.id; UI.open('map');
        setTimeout(() => { const el = document.getElementById('lot-' + h.id); if (el) el.scrollIntoView({ block: 'center' }); }, 30);
      }
    };
    Scene.onTrain = () => { if (Math.random() < 0.5) Sound.play('train'); };
    Scene.onDpr = () => { if (window.paintStaticIcons) paintStaticIcons(); UI.cache = {}; UI.modalObj = undefined; renderPanel(true); drawStartArt(); };
  }

  /* =========================================================
     START
     ========================================================= */
  function showStart() {
    $('#start').hidden = false;
    document.body.classList.add('on-start');
    const info = G.peekSave(), cont = $('#start-continue');
    if (info) {
      const d = Math.floor(info.t / 1440);
      cont.innerHTML = `<button class="btn btn-go btn-lg btn-block" id="btn-continue">Lanjutkan ${esc(info.kosName)}<small>Lv ${info.level} · ${(d % 30) + 1} ${D.MONTHS[Math.floor((d % 360) / 30)]} Tahun ${Math.floor(d / 360) + 1}${info.sandbox ? ' · sandbox' : ''}</small></button><div class="or">atau mulai baru</div>`;
      $('#btn-continue').onclick = () => { if (G.load()) startGame(false); };
    } else cont.innerHTML = '';
    drawStartArt();
  }
  function drawStartArt() {
    const c = $('#start-art'); if (!c) return;
    const k = Math.max(1, Math.round(3 * (window.devicePixelRatio || 1)));
    c.style.width = (84 * k / (window.devicePixelRatio || 1)) + 'px'; c.style.height = (22 * k / (window.devicePixelRatio || 1)) + 'px';
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    const looks = [G.genLook('mhs', true), G.genLook('mhs', false), G.genLook('kary', true), G.genLook('kreatif', false), G.genLook('nakes', true)];
    looks[1].jacket = true; looks[1].shirt = '#f2c230';
    looks.forEach((L, i) => g.drawImage(Pixel.charCanvas(L, i % 2), 4 + i * 16, 2));
  }
  function startGame(isNew) {
    $('#start').hidden = true;
    document.body.classList.remove('on-start');
    UI.cache = {}; UI.modalObj = undefined;
    Scene.setBuilding(G.S.buildings[0].id);
    Sound.ensure();
    if (isNew || !G.S.welcomed) {
      G.S.welcomed = true;
      UI.say({ look: G.NPC.rt, name: 'Pak RT', title: `Selamat datang di Kukusan!`, text: `Jadi kamu yang meneruskan ${G.S.kosName}? Kosnya kecil: tiga kamar kosong, tiga gudang, satu tukang. Tapi lokasinya pas, tinggal jalan ke kampus UI. Dua minggu lagi musim maba, siap-siap ramai ya!`, yes: 'Siap, Pak!', then: () => UI.info({ icon: 'book', title: 'Cara main', html: GUIDE, yes: 'Ayo mulai!' }) });
    }
  }

  /* =========================================================
     LOOP
     ========================================================= */
  function frame() {
    if (!G.S || !$('#start').hidden) return;
    renderHUD(); renderModal(); renderPanel(false);
    if (UI.panel && UI.panel.type === 'map') { const c = $('#minimap'); if (c && c.dataset.w) Scene.drawMinimap(c, +c.dataset.w); } // kotak kamera ikut bergerak
  }
  function init() {
    G.on((type, data) => {
      if (type === 'change') UI.dirty = true;
      else if (type === 'toast') showToast(data);
      else if (type === 'sfx') Sound.play(data);
      else if (type === 'float') showFloat(data);
      else if (type === 'building') Scene.setBuilding(data);
      else if (type === 'restart') { G.wipe(); UI.close(); showStart(); }
    });
    Scene.init($('#world'), $('#stage'));
    bindInput();
    $('#start-form').addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target;
      const kos = f.kos.value.trim() || 'Kos Melati', owner = f.owner.value.trim() || 'Juragan';
      const go = () => { G.newGame({ kosName: kos, owner }); startGame(true); };
      if (G.hasSave()) UI.confirm({ icon: 'warn', title: 'Timpa save lama?', text: 'Save yang ada akan diganti dengan game baru.', yes: 'Mulai baru', danger: true }, go);
      else go();
    });
    showStart();
    setInterval(() => { if (G.S && $('#start').hidden) G.tick(); frame(); }, D.TICK_MS);
    const raf = now => { if (G.S && $('#start').hidden) Scene.frame(now); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    if (document.fonts) document.fonts.ready.then(drawStartArt);
  }
  UI._test = { renderPanel, renderModal, frame, PANELS };
  // dipakai panels.js untuk menambah panel & aksi baru
  UI.ext = { PANELS, ACT, renderPanel, renderModal, I, btn, chip, section, bar, lock, esc, rp, portrait, hearts, satWord, fmtDur, showToast, Sound, catRows, traitChip, clamp, pct };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window.KS);
