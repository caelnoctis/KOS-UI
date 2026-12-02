'use strict';
/* =========================================================
   KOS UNIVERSITAS INDONESIA — panel lanjutan
   ========================================================= */
(function (D, C) {
  const X = UI.ext, { PANELS, ACT, I, btn, chip, section, bar, lock, esc, rp, portrait, hearts, satWord, fmtDur, showToast, Sound, traitChip, clamp, pct } = X;
  const $ = s => document.querySelector(s);
  const first = n => n.split(' ')[0];
  const eff = s => `<small class="eff">${s}</small>`;
  const tabs = (cur, list, act, extra = '') => `<div class="tabs">${list.map(([k, n]) => `<button class="tabb ${k === cur ? 'on' : ''}" data-act="${act}" data-t="${k}" ${extra}>${n}</button>`).join('')}</div>`;
  const ORIG = { room: PANELS.room, tenants: PANELS.tenants, applicants: PANELS.applicants, shop: PANELS.shop, build: PANELS.build, staff: PANELS.staff, finance: PANELS.finance, map: PANELS.map };
  const S = () => G.S;
  const traits2 = t => traitChip(t.trait || t._trait) + (t.trait2 ? traitChip(t.trait2) : '');
  const statusPay = t => t.late ? chip('Nunggak', 'chip-no', 'coin') : chip('Lancar', 'chip-ok', 'check');

  /* ================= DETAIL KAMAR (tab) ================= */
  UI.roomTab = {};
  PANELS.room = id => {
    const s = S(), r = s.rooms[id]; if (!r) return null;
    if (r.status !== 'kosong') return ORIG.room(id);
    const tn = G.tenantOf(r), b = G.bld(r.b), job = G.jobFor(r.id);
    const cur = UI.roomTab[id] || (tn ? 'penghuni' : 'fasilitas');
    let h = `<div class="sub">${esc(b.name)} · Lantai ${r.floor + 1} · ${tn ? 'Terisi' : 'Kosong'} · sewa ${rp(r.rent)}</div>`;
    h += tabs(cur, [['penghuni', 'Penghuni'], ['fasilitas', 'Perabot'], ['harga', 'Harga'], ['rawat', 'Rawat']], 'room-tab', `data-id="${id}"`);
    const market = G.roundRent(G.marketRent(r));
    if (cur === 'penghuni') {
      if (tn) {
        const days = G.day() - tn.since, sw = satWord(tn.sat);
        h += `<div class="person-card">${portrait(tn.look, 4)}<div class="p-info"><b class="p-name">${esc(tn.name)}</b><small>${esc(G.jobTitle(tn))} · dari ${esc(tn.from || '—')}</small>
          <small>Tinggal ${days} hari · ultah ${tn.bday ? tn.bday.d + ' ' + D.MONTHS_S[tn.bday.m - 1] : '—'}</small>
          <div class="row-chips">${traits2(tn)}${statusPay(tn)}${tn.leaving != null ? chip(`Pindah ${Math.max(0, tn.leaving - G.day())} hr`, 'chip-no', 'door') : ''}</div>${hearts(tn)}</div></div>
          <div class="sat-line">${I(sw[0], 16)}<b>Happiness ${Math.round(tn.sat)}</b><span class="trend">${sw[1]}</span><span class="due">${tn.late ? 'Nunggak sejak ' + (G.day() - tn.late.since) + ' hr' : 'Bayar ' + Math.max(0, tn.due - G.day()) + ' hari lagi'}</span></div>
          <div class="meter-bar big"><i style="width:${tn.sat}%" class="${tn.sat < 35 ? 'low' : tn.sat < 60 ? 'mid' : 'hi'}"></i></div>
          <div class="chips">${tn.prefs.map(p => chip(D.PREFS[p].label, G.prefMet(p, r, tn) ? 'chip-ok' : 'chip-no', D.PREFS[p].icon)).join('')}</div>
          <div class="act-grid">
            ${btn(I('chat', 14) + ' Ngobrol', 'talk', `data-id="${tn.id}"`, 'btn btn-go')}
            ${btn(I('gift', 14) + ' Hadiah', 'gift-open', `data-id="${tn.id}" ${tn.lastGift === G.day() ? 'disabled' : ''}`)}
            ${btn(I('warn', 14) + ' Tegur', 'tegur', `data-id="${tn.id}" title="Happiness −6. Penghuni berisik diam 10 hari, yang jorok bersihin kamar."`)}
            ${tn.late ? btn(I('coin', 14) + ' Tagih', 'collect', `data-id="${tn.id}"`, 'btn btn-go') : ''}
            ${tn.leaveReason === 'selesai' && !tn.persuaded ? btn(I('heart', 14) + ' Bujuk', 'persuade', `data-id="${tn.id}"`) : ''}
            ${btn(I('door', 14) + ' Usir', 'evict', `data-id="${tn.id}"`, 'btn btn-danger')}
          </div>
          <p class="hint">Tegur: happiness −6 (yang berisik diam 10 hari, yang jorok bersihin kamar). Tagih: 70% langsung bayar, happiness −5. Usir: reputasi −3.</p>`;
        if (UI.giftFor === tn.id) {
          const inv = Object.entries(s.inv).filter(([, n]) => n > 0); tn.known = tn.known || {};
          h += `<div class="paper"><b>Pilih hadiah</b>${inv.length ? `<div class="slots">${inv.map(([k, n]) => `<button class="slot" data-act="gift" data-id="${tn.id}" data-k="${k}" title="${esc(D.GIFTS[k].name)}">${I(D.GIFTS[k].icon, 22)}<i class="qty">${n}</i>${tn.known[k] ? `<i class="taste t-${tn.known[k]}">${tn.known[k] === 'love' ? '♥' : tn.known[k] === 'like' ? '+' : tn.known[k] === 'hate' ? '×' : '·'}</i>` : ''}</button>`).join('')}</div>` : '<p class="empty">Belum punya hadiah. Beli di Warung → Hadiah.</p>'}</div>`;
        }
        const empties = G.emptyRooms().filter(x => x.id !== r.id);
        if (empties.length) h += section('Pindah kamar', `<div class="offer-row"><select id="move-sel">${empties.map(x => `<option value="${x.id}">Kamar ${x.num} · ${rp(x.rent)} · pasar ${rp(G.roundRent(G.marketRent(x)))}</option>`).join('')}</select>${btn('Pindahkan', 'move-room', `data-id="${tn.id}"`, 'btn btn-go')}</div><p class="hint">Ke kamar lebih bagus: happiness +6, sewa ikut harga kamar baru.</p>`);
      } else {
        const apps = s.applicants.map(a => ({ a, c: G.acceptChance(a, r) })).sort((x, y) => y.c - x.c);
        h += apps.length ? apps.map(({ a, c }) => `<div class="row-card">${portrait(a.look, 2)}<div class="p-info"><b>${esc(a.name)}</b><small>${esc(G.jobTitle(a))} · budget ${rp(a.budget)}</small><div class="row-chips">${traits2(a)}</div></div>
          <div class="offer"><span class="odds ${c >= 0.6 ? 'hi' : c >= 0.35 ? 'mid' : 'low'}">${pct(c)}</span>${btn('Tawarkan', 'offer', `data-app="${a.id}" data-id="${r.id}"`, 'btn btn-sm btn-go')}</div></div>`).join('') : '<p class="empty">Belum ada calon. Pasang iklan di menu Calon.</p>';
        h += `<div class="row-btns">${btn(I('door', 14) + ' Jadikan gudang', 'to-gudang', `data-id="${r.id}" ${job ? 'disabled' : ''}`)}</div><p class="hint">Gudang tidak kena tagihan listrik. Buka lagi lewat renovasi.</p>`;
      }
    } else if (cur === 'fasilitas') {
      h += Object.entries(D.UPGRADES).map(([k, u]) => {
        const lv = G.furnLv(r, k), lockLv = (u.level || 1) > s.level, needReq = u.req && !r.ups[u.req];
        const installing = job && job.type === 'install' && job.up === k;
        const stars = Array.from({ length: C.furniture.maxLv }, (_, i) => `<i class="lvdot ${i < lv ? 'on' : ''}"></i>`).join('');
        let act, info;
        if (installing) { act = `<span class="owned">${pct(G.jobProgress(job))}</span>`; info = 'Sedang dipasang tukang'; }
        else if (lockLv) { act = lock(u.level); info = ''; }
        else if (needReq) { act = `<span class="lock">Butuh ${esc(D.UPGRADES[u.req].name)}</span>`; info = ''; }
        else if (lv === 0) { act = btn('Pasang ' + rp(u.cost), 'install', `data-id="${r.id}" data-up="${k}" ${job || s.money < u.cost ? 'disabled' : ''}`, 'btn btn-sm btn-go'); info = `Lv1: sewa +${rp(u.rent)} · happiness +2 · ${u.hours} jam tukang`; }
        else if (lv >= C.furniture.maxLv) { act = `<span class="owned">${I('check', 12)} Lv maks</span>`; info = `Sewa +${rp(G.furnRent(k, lv))} · happiness +${G.furnHappy(lv)}`; }
        else {
          const nc = G.furnCost(k, lv + 1), mc = G.furnMaxCost(r, k);
          act = `<div class="lot-acts">${btn(`Lv${lv + 1} · ${rp(nc)}`, 'furn-up', `data-id="${r.id}" data-k="${k}" ${s.money < nc ? 'disabled' : ''}`, 'btn btn-sm btn-go')}${btn(`Lv maks · ${rp(mc)}`, 'furn-max', `data-id="${r.id}" data-k="${k}" ${s.money < mc ? 'disabled' : ''}`, 'btn btn-sm')}</div>`;
          info = `Sekarang: sewa +${rp(G.furnRent(k, lv))}, happiness +${G.furnHappy(lv)} → Lv${lv + 1}: sewa +${rp(G.furnRent(k, lv + 1) - G.furnRent(k, lv))}, happiness +${C.furniture.happyPerLv}`;
        }
        return `<div class="row-card ${lv ? 'has' : ''}"><span class="slot sm">${I(u.icon, 20)}</span><div class="p-info"><b>${u.name} <span class="lvdots">${stars}</span></b>${info ? eff(info) : ''}</div>${act}</div>`;
      }).join('') + '<p class="hint">Pasang pertama butuh tukang. Naik level langsung dikerjakan kontraktor. Perabot baru langsung kelihatan di dalam kamar.</p>';
    } else if (cur === 'harga') {
      const max = Math.max(3e6, Math.ceil(market * 2.2 / 1e5) * 1e5), over = r.rent > market * 1.05;
      h += `<div class="paper rent-box"><div class="rent-top"><span>sewa sekarang</span><b id="rent-val">${D.rpFull(r.rent)}</b></div>
        <input type="range" data-rent="${r.id}" min="200000" max="${max}" step="25000" value="${r.rent}">
        <div class="kv"><span>Harga pasaran maksimal</span><b>${rp(market)}</b></div>
        <div class="kv"><span>Selisih</span><b class="${over ? 'neg' : 'pos'}">${r.rent >= market ? '+' : ''}${rp(r.rent - market)}</b></div>
        ${btn('Samakan dengan pasaran', 'rent-market', `data-id="${r.id}"`, 'btn btn-sm btn-block')}</div>
        <p class="hint">${over ? '⚠ Sewa di atas pasaran: penghuni kurang senang, calon sering menolak, reputasi turun.' : 'Sewa wajar: calon lebih gampang terima, reputasi naik pelan.'} Pasaran naik dari perabot (tab Perabot), fasilitas kos, lokasi, dan reputasi.</p>
        ${tn ? `<div class="kv"><span>Budget ${esc(first(tn.name))}</span><b>${rp(tn.budget)}</b></div>` : ''}`;
    } else {
      const cost = G.repairCost(r);
      h += `<div class="grid2">${bar('Kondisi', r.cond)}${bar('Kebersihan', r.clean)}</div>
        ${r.broken ? `<div class="alert">${I('wrench', 14)} <b>${esc(r.broken)}</b> — happiness turun tiap hari sampai diperbaiki.</div>` : ''}
        ${job ? `<div class="paper small">${I('hammer', 12)} ${esc(job.label)} · ${fmtDur(job.end - s.t)}</div>` : ''}
        <div class="row-btns">${btn(`${I('broom', 14)} Bersihkan ${rp(G.cleanCost)}`, 'clean', `data-id="${r.id}" ${r.clean >= 99 ? 'disabled' : ''}`)}${btn(`${I('wrench', 14)} Rawat ${rp(cost)}`, 'repair', `data-id="${r.id}" ${job || (r.cond > 97 && !r.broken) ? 'disabled' : ''}`)}</div>
        <p class="hint">Kondisi turun pelan tiap hari. Rawat = kondisi 100 (butuh 1 tukang). Kondisi rendah menurunkan harga pasaran dan bikin perabot gampang rusak.</p>
        <div class="row-btns">${btn('Rawat semua kamar', 'open', 'data-p="build"')}${btn('Upgrade massal', 'open', 'data-p="build"')}</div>`;
    }
    return { title: 'Kamar ' + r.num, icon: 'door', html: h };
  };

  /* ================= PENGHUNI: filter & urut ================= */
  UI.tFilter = 'semua'; UI.tSort = 'kamar';
  PANELS.tenants = () => {
    const s = S();
    let list = G.tenantList();
    const avg = list.length ? list.reduce((a, t) => a + t.sat, 0) / list.length : 0, sec = G.security();
    let h = `<div class="kpis"><div><small>Terisi</small><b>${list.length}/${G.roomCount()}</b></div><div><small>Happiness</small><b>${list.length ? Math.round(avg) : '—'}</b></div><div><small>Nunggak</small><b class="${G.debtors().length ? 'neg' : ''}">${G.debtors().length}</b></div></div>
      <div class="grid2" style="margin-top:6px">${bar('Kebersihan kos', G.avgClean())}${bar('Keamanan', sec)}</div>
      <p class="hint">Peluang kemalingan bulan ini: <b>${Math.round(G.theftChance() * 100)}%</b>. Naik dari CCTV, parkir beratap, dan Tim Security.</p>
      <div class="row-btns">${btn(I('broom', 14) + ' Kerja bakti Rp300rb', 'bakti', s.lastBakti === G.day() ? 'disabled' : '', 'btn btn-sm')}${btn(I('star', 14) + ' Reputasi', 'open', 'data-p="rep"', 'btn btn-sm')}</div>`;
    h += tabs(UI.tFilter, [['semua', 'Semua'], ['nunggak', 'Nunggak'], ['kurang', 'Kurang senang'], ['kosong', 'Kosong']], 'tfilter');
    if (UI.tFilter === 'kosong') {
      const em = G.emptyRooms();
      h += em.length ? em.map(r => `<button class="t-row" data-room="${r.id}"><span class="slot sm">${I('bed', 18)}</span><span class="p-info"><b>Kamar ${r.num}</b><small>${esc(G.bld(r.b).name)} · ${rp(r.rent)} · pasar ${rp(G.roundRent(G.marketRent(r)))}</small></span></button>`).join('') : '<p class="empty">Semua kamar terisi.</p>';
      return { title: 'Penghuni', icon: 'heart', html: h };
    }
    if (UI.tFilter === 'nunggak') list = list.filter(t => t.late);
    if (UI.tFilter === 'kurang') list = list.filter(t => t.sat < 50);
    const so = { kamar: (a, b) => G.roomOf(a).num.localeCompare(G.roomOf(b).num), happiness: (a, b) => a.sat - b.sat, sewa: (a, b) => G.roomOf(b).rent - G.roomOf(a).rent }[UI.tSort];
    list.sort(so);
    h += `<div class="sortrow"><small>Urutkan:</small>${['kamar', 'happiness', 'sewa'].map(k => btn(k[0].toUpperCase() + k.slice(1), 'tsort', `data-t="${k}"`, 'btn btn-sm' + (UI.tSort === k ? ' btn-go' : ''))).join('')}</div>`;
    if (UI.tFilter === 'nunggak' && list.length) h += `<div class="paper small">${I('coin', 14)} Total tunggakan: <b>${rp(list.reduce((a, t) => a + G.roomOf(t).rent, 0))}</b> ${btn('Tagih semua', 'collect-all', '', 'btn btn-sm btn-go')}</div>`;
    h += list.length ? '<div class="t-list">' + list.map(t => {
      const r = G.roomOf(t), sw = satWord(t.sat);
      return `<button class="t-row" data-room="${r.id}">${portrait(t.look, 2)}<span class="p-info"><b>${esc(t.name)}</b><small>${r.num} · ${rp(r.rent)} · ${esc(G.jobDef(t.job).name)} · ${G.day() - t.since} hr</small><span class="row-chips">${statusPay(t)}${traits2(t)}</span></span>
        <span class="t-sat">${I(sw[0], 16)}<b>${Math.round(t.sat)}</b></span></button>`;
    }).join('') + '</div>' : '<p class="empty">Tidak ada.</p>';
    return { title: 'Penghuni', icon: 'heart', html: h };
  };

  /* ================= CALON: pendaftaran & iklan ================= */
  PANELS.applicants = () => {
    const s = S(), o = ORIG.applicants();
    const adRows = Object.entries(C.ads).map(([k, a]) => {
      const left = G.adDaysLeft(k);
      const st = a.permanent && s.ads[k] ? `<span class="owned">${I('check', 12)} Terpasang</span>` : btn(`${rp(a.cost)}${left ? ' (+' + a.days + ' hr)' : ''}`, 'buy-ad', `data-k="${k}" ${s.money < a.cost ? 'disabled' : ''}`, 'btn btn-sm btn-go');
      return `<div class="row-card ${left ? 'has' : ''}"><span class="slot sm">${I('tag', 18)}</span><div class="p-info"><b>${a.name}</b><small>${a.desc}</small>${eff(`+${Math.round(a.rate * 100)}% calon/jam × reputasi ${G.adMult().toString().replace('.', ',')}${a.permanent ? ' · permanen' : ` · ${a.days} hari`}${left && left !== Infinity ? ` · sisa ${left} hr` : ''}`)}</div>${st}</div>`;
    }).join('');
    const ctl = `<div class="paper"><label class="toggle"><input type="checkbox" data-reg="open" ${s.reg.open ? 'checked' : ''}><span>Pendaftaran dibuka</span></label>
      <div class="offer-row"><small>Tolak otomatis budget di bawah</small><select data-reg="min">${[0, 600e3, 800e3, 1e6, 1.5e6, 2e6].map(v => `<option value="${v}" ${s.reg.minBudget === v ? 'selected' : ''}>${v ? rp(v) : 'tidak ada'}</option>`).join('')}</select></div>
      ${s.stats.autoRejected ? `<p class="hint">${s.stats.autoRejected} calon sudah ditolak otomatis.</p>` : ''}</div>`;
    return { title: o.title, icon: 'people', html: ctl + section(`Iklan <small>(pengali reputasi ×${G.adMult().toString().replace('.', ',')})</small>`, adRows) + section('Calon yang datang', o.html) };
  };

  /* ================= WARUNG (bisnis) ================= */
  UI.wTab = 'ringkas';
  PANELS.shop = () => {
    const s = S(), W = s.warung, t = W.tier;
    if (!t && UI.wTab !== 'hadiah') {
      const c = G.wUpgradeCheck(), T = C.warung.tiers[1];
      return { title: 'Warung', icon: 'stall', html: `${tabs('ringkas', [['ringkas', 'Bisnis'], ['hadiah', 'Beli hadiah']], 'wtab')}<div class="paper"><p><b>Buka warung sendiri</b> di samping kos. Penghuni belanja tiap hari, kamu atur harga & stok.</p>
        <div class="kv"><span>Biaya bangun</span><b>${rp(T.cost)}</b></div><div class="kv"><span>Barang</span><b>${C.warung.items.filter(i => i.tier === 1).map(i => i.name).join(', ')}</b></div><div class="kv"><span>Kapasitas gudang</span><b>${T.capacity} barang</b></div>
        ${btn('Bangun ' + T.name, 'w-up', c.ok ? '' : 'disabled', 'btn btn-go btn-block')}</div>` };
    }
    let h = tabs(UI.wTab, [['ringkas', 'Ringkasan'], ['barang', 'Barang & stok'], ['upgrade', 'Upgrade'], ['hadiah', 'Beli hadiah']], 'wtab');
    if (UI.wTab === 'hadiah') return { title: 'Warung', icon: 'stall', html: h + ORIG.shop().html };
    const T = G.wTierDef(), last = W.reports[W.reports.length - 1];
    if (UI.wTab === 'ringkas') {
      const plan = G.wPlan();
      h += `<div class="kpis"><div><small>Untung bulan ini</small><b class="pos">${rp(W.month.laba)}</b></div><div><small>Pembeli/hari</small><b>${W.reports.length ? Math.round(W.reports.slice(-7).reduce((a, r) => a + r.buyers, 0) / Math.min(7, W.reports.length)) : 0}</b></div><div><small>Stok</small><b>${G.wStockTotal()}/${T.capacity}</b></div></div>
        <div class="paper"><b>${esc(T.name)}</b> · buka ${String(T.open[0]).padStart(2, '0')}:00–${T.open[1] === 24 ? '24:00' : String(T.open[1]).padStart(2, '0') + ':00'}${T.walkIns ? ` · ±${T.walkIns} warga sekitar ikut belanja` : ''}</div>`;
      h += section('Laporan kemarin', last ? `<div class="paper"><div class="kv"><span>Omzet</span><b>${rp(last.omzet)}</b></div><div class="kv"><span>Modal barang terjual</span><b>${rp(last.cogs)}</b></div><div class="kv total"><span>Laba</span><b class="pos">${rp(last.laba)}</b></div>
        <div class="kv"><span>Pembeli</span><b>${last.buyers}</b></div><div class="kv"><span>Terlaris</span><b class="wrap">${last.top ? esc(G.wItem(last.top).name) : '—'}</b></div><div class="kv"><span>Stok habis</span><b class="wrap ${last.habis.length ? 'neg' : ''}">${last.habis.length ? last.habis.map(id => esc(G.wItem(id).name)).join(', ') : 'tidak ada'}</b></div>
        ${last.angry > 2 ? '<p class="hint neg">Beberapa penghuni batal beli karena harga kemahalan.</p>' : ''}</div>` : '<p class="empty">Laporan muncul setelah warung tutup malam ini (21:00).</p>');
      h += section('Penjaga warung', s.staff.warung ? `<div class="paper small">${I('people', 14)} Penjaga belanja tiap pagi jam 07:00. <b>Besok pagi belanja:</b> ${plan.length ? plan.map(p => `${esc(G.wItem(p.id).name)} ×${p.n}`).join(', ') : 'tidak ada (stok aman)'}</div>` : `<div class="paper small">Belum ada penjaga, restock manual. ${btn('Rekrut penjaga ' + rp(D.STAFF.warung.salary) + '/bln', 'hire', 'data-id="warung"', 'btn btn-sm btn-go')}</div>`);
    } else if (UI.wTab === 'barang') {
      const cats = {};
      G.wItems().forEach(i => { (cats[i.cat] = cats[i.cat] || []).push(i); });
      h += Object.entries(cats).map(([cat, items]) => section(cat, items.map(i => {
        const st = W.stock[i.id] || 0, rate = G.wRate(i.id), price = W.price[i.id], unit = price - Math.round(i.cost * T.buyDisc), a = W.auto[i.id];
        const days = rate ? Math.floor(st / rate) : st ? '∞' : 0, ratio = price / i.ref;
        return `<div class="witem"><div class="witem-top"><span class="slot sm">${I(i.icon, 18)}</span><div class="p-info"><b>${esc(i.name)}</b><small>Sisa <b class="${st ? '' : 'neg'}">${st}</b> · laku ${rate.toFixed(1).replace('.', ',')}/hr · cukup ${days} hr · untung ${rp(unit)}/unit</small></div></div>
          <div class="witem-row"><small>Harga</small>${btn('−', 'w-price', `data-k="${i.id}" data-v="-500"`, 'btn btn-sq')}<b class="${ratio > C.warung.angryRatio ? 'neg' : ratio > 1.05 ? '' : 'pos'}">${rp(price)}</b>${btn('+', 'w-price', `data-k="${i.id}" data-v="500"`, 'btn btn-sq')}<small>wajar ${rp(i.ref)}</small></div>
          <div class="witem-row"><small>Beli @${rp(Math.round(i.cost * T.buyDisc))}</small>${[1, 5, 10].map(n => btn('+' + n, 'w-buy', `data-k="${i.id}" data-n="${n}"`, 'btn btn-sm')).join('')}</div>
          <div class="witem-row"><small>Auto: beli kalau sisa &lt;</small>${btn('−', 'w-auto', `data-k="${i.id}" data-f="min" data-v="-5"`, 'btn btn-sq')}<b>${a.min}</b>${btn('+', 'w-auto', `data-k="${i.id}" data-f="min" data-v="5"`, 'btn btn-sq')}<small>isi sampai</small>${btn('−', 'w-auto', `data-k="${i.id}" data-f="max" data-v="-10"`, 'btn btn-sq')}<b>${a.max}</b>${btn('+', 'w-auto', `data-k="${i.id}" data-f="max" data-v="10"`, 'btn btn-sq')}</div></div>`;
      }).join(''))).join('') + `<p class="hint">Harga di atas wajar ${Math.round((C.warung.angryRatio - 1) * 100)}%+ → penjualan anjlok & penghuni kesal. Aturan auto dipakai Penjaga Warung tiap pagi.</p>`;
    } else {
      const c = G.wUpgradeCheck();
      h += C.warung.tiers.slice(1).map((T2, i) => {
        const tier = i + 1, now = tier === t, done = tier < t;
        const items = C.warung.items.filter(x => x.tier === tier).map(x => x.name).join(', ');
        return `<div class="row-card ${done || now ? 'has' : ''}"><span class="slot sm">${I('stall', 18)}</span><div class="p-info"><b>Tier ${tier}: ${T2.name}</b>
          <small>Barang baru: ${items}</small>${eff(`Gudang ${T2.capacity} · modal ${Math.round((1 - T2.buyDisc) * 100)}% lebih murah · jam ${T2.open[0]}–${T2.open[1]}${T2.walkIns ? ` · +${T2.walkIns} pembeli warga/hari` : ''} · gaji penjaga ${rp(T2.keeperSalary)}`)}
          ${!done && !now ? `<small>Syarat: Lv ${T2.minLevel} ${S().level >= T2.minLevel ? '✓' : '✗'} · reputasi ${T2.minRep} ${G.rep100() >= T2.minRep ? '✓' : '✗'}</small>` : ''}</div>
          ${now ? '<span class="owned">Sekarang</span>' : done ? `<span class="owned">${I('check', 12)}</span>` : tier === c.t ? btn(rp(T2.cost), 'w-up', c.ok ? '' : 'disabled', 'btn btn-sm btn-go') : lock(T2.minLevel)}</div>`;
      }).join('') + '<p class="hint">Upgrade langsung jadi tanpa menunggu. Bangunan warung di peta ikut berubah.</p>';
    }
    return { title: 'Warung · ' + T.name, icon: 'stall', html: h };
  };

  /* ================= BANGUN: fasilitas berlevel ================= */
  PANELS.build = () => {
    const s = S(), o = ORIG.build().html;
    const idx = o.indexOf('<section class="psec"><h3>Fasilitas bersama');
    const idx2 = o.indexOf('<section class="psec"><h3>Rawat semua kamar');
    const facs = Object.entries(D.FACILITIES).map(([k, f]) => {
      const lv = G.facLv(k), cond = G.facCond(k), broken = G.facBroken(k), lk = (f.level || 1) > s.level;
      const effTxt = [f.rent ? `sewa +${rp(f.rent * (1 + C.facility.effectPerLv * Math.max(0, lv - 1)))}/kamar` : '', f.rentPct ? `sewa semua +${Math.round(f.rentPct * 100 * Math.max(1, lv))}%` : '', `biaya ${rp(f.upkeep)}/bln`].filter(Boolean).join(' · ');
      let act;
      if (!lv) act = lk ? lock(f.level) : btn('Bangun ' + rp(f.cost), 'facility', `data-id="${k}" ${s.money < f.cost ? 'disabled' : ''}`, 'btn btn-sm btn-go');
      else act = `<div class="lot-acts">${lv < C.facility.maxLv ? btn(`Lv${lv + 1} · ${rp(G.facUpgradeCost(k))}`, 'fac-up', `data-id="${k}" ${s.money < G.facUpgradeCost(k) ? 'disabled' : ''}`, 'btn btn-sm btn-go') : '<span class="owned">Lv maks</span>'}${cond < 90 ? btn(`Rawat ${rp(G.facRepairCost(k))}`, 'fac-fix', `data-id="${k}"`, broken ? 'btn btn-sm btn-danger' : 'btn btn-sm') : ''}${btn(I('map', 12) + ' Lihat', 'look-lot', 'data-id="home"', 'btn btn-sm')}</div>`;
      return `<div class="row-card ${lv ? (broken ? 'brk' : 'has') : ''}"><span class="slot sm">${I(f.icon, 20)}</span><div class="p-info"><b>${f.name}${lv ? ` · Lv ${lv}` : ''}</b><small>${f.desc}</small>${eff(effTxt)}${lv ? `<small class="${broken ? 'neg' : ''}">Kondisi ${Math.round(cond)}${broken ? ' — RUSAK, efek hilang' : ''}</small>` : ''}</div>${act}</div>`;
    }).join('');
    const head = idx > 0 ? o.slice(0, idx) : '', tail = idx2 > 0 ? o.slice(idx2) : '';
    return { title: 'Bangun & fasilitas', icon: 'hammer', html: head + section('Fasilitas bersama', facs + `<p class="hint">Kondisi turun tiap bulan (Tim Cleaning memperlambat). Di bawah ${C.facility.brokenBelow} = rusak: efek hilang, penghuni kesal, reputasi turun.</p>`) + tail + `<div class="row-btns">${btn('Daftar aset', 'open', 'data-p="assets"', 'btn btn-block')}</div>` };
  };

  /* ================= STAF: mode penjaga ================= */
  PANELS.staff = () => {
    const s = S(), o = ORIG.staff();
    const mode = s.staffMode.admin;
    const m = section('Mode Penjaga Kos', `<div class="paper"><div class="row-chips">${[['auto', 'Tagih otomatis'], ['harian', 'Sekali sehari'], ['tidak', 'Tidak menagih']].map(([k, n]) => btn(n, 'keeper-mode', `data-t="${k}"`, 'btn btn-sm' + (mode === k ? ' btn-go' : ''))).join('')}</div><p class="hint">Otomatis: yang telat langsung ditagih (happiness −3). Sekali sehari: jam 09:00, 60% berhasil. Tidak: kamu tagih sendiri di menu Penghuni.</p></div>`);
    return { title: o.title, icon: 'broom', html: m + o.html };
  };

  /* ================= KEUANGAN: aset bersih, transaksi, emas, kripto ================= */
  PANELS.finance = () => {
    const s = S(), o = ORIG.finance(), n = G.netBreakdown();
    const net = section('Aset bersih', `<div class="paper"><div class="kv total"><span>Total aset bersih</span><b>${rp(n.bersih)}</b></div>
      ${[['Kas', n.kas], ['Bangunan & tanah', n.bangunan], ['Perabot', n.perabot], ['Fasilitas & warung', n.fasilitas], ['Investasi', n.investasi]].map(([a, b]) => `<div class="kv"><span>${a}</span><b>${rp(b)}</b></div>`).join('')}
      <div class="kv"><span>Utang</span><b class="neg">−${rp(n.utang)}</b></div></div>`);
    const inv = ['emas', 'kripto'].map(k => {
      const v = s.inv2[k], val = G.invValue(k), pl = val - v.cost, h2 = v.hist, ch = h2.length > 1 ? (h2[h2.length - 1] / h2[h2.length - 2] - 1) * 100 : 0;
      return `<div class="paper"><div class="kv"><span><b>${C.invest[k].name}</b> ${k === 'kripto' ? '(naik-turun tajam)' : '(sedang)'}</span><b>${rp(v.price)} <span class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(1).replace('.', ',')}%</span></b></div>
        <div class="kv"><span>Milikmu</span><b>${rp(val)}${v.units ? ` <span class="${pl >= 0 ? 'pos' : 'neg'}">(${pl >= 0 ? '+' : ''}${rp(pl)})</span>` : ''}</b></div>
        <div class="row-btns wrap">${[1e6, 10e6].map(a => btn('Beli ' + rp(a), 'inv-buy', `data-k="${k}" data-v="${a}" ${s.money < a ? 'disabled' : ''}`, 'btn btn-sm')).join('')}${btn('Jual semua', 'inv-sell', `data-k="${k}" ${v.units ? '' : 'disabled'}`, 'btn btn-sm')}</div></div>`;
    }).join('') + '<p class="hint">Harga emas & kripto bergerak tiap tutup buku bulanan.</p>';
    const txs = s.tx.slice(0, 25).map(t => { const d = G.date(t.t); return `<div class="kv"><span>${d.d} ${d.mshort} · ${esc(t.note)}${t.n > 1 ? ` <small>×${t.n}</small>` : ''}</span><b class="${t.amt >= 0 ? 'pos' : 'neg'}">${t.amt >= 0 ? '+' : ''}${rp(t.amt)}</b></div>`; }).join('');
    return { title: 'Keuangan', icon: 'chart', html: net + o.html + section('Emas & kripto', inv) + section('Catatan transaksi', txs ? `<div class="paper">${txs}</div>` : '<p class="empty">Belum ada.</p>') };
  };

  /* ================= ASET & EKSPANSI ================= */
  UI.aFilter = 'semua';
  PANELS.assets = () => {
    const s = S(), items = [];
    D.LOTS.forEach(l => {
      const ls = G.lotState(l.id), b = s.buildings.find(x => x.lot === l.id);
      const st = ls.owned ? 'sudah' : l.level > s.level ? 'kunci' : 'bisa';
      items.push({ st, html: `<div class="row-card"><span class="slot sm">${I(b ? 'house' : st === 'kunci' ? 'lock' : 'pin', 18)}</span><div class="p-info"><b>${b ? esc(b.name) : l.name}</b><small>${esc(l.area)} · ${b ? `${b.floors} lantai · ${b.floors * b.rpf} kamar` : st === 'sudah' ? 'tanah kosong milikmu' : st === 'kunci' ? `buka di Level ${l.level}` : 'dijual ' + rp(l.price)}</small></div>
        <div class="lot-acts">${st === 'bisa' ? btn(rp(l.price), 'buy-lot', `data-id="${l.id}" ${s.money < l.price ? 'disabled' : ''}`, 'btn btn-sm btn-go') : ''}${btn(I('map', 12) + ' Lihat', 'look-lot', `data-id="${l.id}"`, 'btn btn-sm')}</div></div>` });
    });
    Object.entries(D.FACILITIES).forEach(([k, f]) => { const lv = G.facLv(k), st = lv ? 'sudah' : (f.level || 1) > s.level ? 'kunci' : 'bisa'; items.push({ st, html: `<div class="row-card"><span class="slot sm">${I(f.icon, 18)}</span><div class="p-info"><b>${f.name}${lv ? ' Lv ' + lv : ''}</b><small>${st === 'kunci' ? `buka di Level ${f.level}` : st === 'bisa' ? 'bisa dibangun ' + rp(f.cost) : 'aktif'}</small></div>${btn(I('map', 12) + ' Lihat', 'look-lot', 'data-id="home"', 'btn btn-sm')}</div>` }); });
    C.warung.tiers.slice(1).forEach((T, i) => { const t = i + 1, st = s.warung.tier >= t ? 'sudah' : s.level < T.minLevel ? 'kunci' : 'bisa'; items.push({ st, html: `<div class="row-card"><span class="slot sm">${I('stall', 18)}</span><div class="p-info"><b>${T.name}</b><small>${st === 'kunci' ? `buka di Level ${T.minLevel}` : st === 'bisa' ? rp(T.cost) : 'sudah dimiliki'}</small></div>${btn('Warung', 'open', 'data-p="shop"', 'btn btn-sm')}</div>` }); });
    const f = UI.aFilter, shown = items.filter(x => f === 'semua' || x.st === f);
    return { title: 'Aset & ekspansi', icon: 'house', html: tabs(f, [['semua', 'Semua'], ['sudah', 'Sudah dibeli'], ['bisa', 'Bisa dibeli'], ['kunci', 'Terkunci']], 'afilter') + shown.map(x => x.html).join('') };
  };

  /* ================= PERINGKAT ================= */
  PANELS.rank = sel => {
    const list = G.ranking();
    const h = list.map((k, i) => `<div class="row-card ${k.player ? 'has' : ''} ${sel && sel === k.id ? 'sel' : ''}"><span class="rankno">${i + 1}</span><div class="p-info"><b>${esc(k.name)}${k.promo ? ' ' + chip('DISKON', 'chip-no') : ''}</b>
      <small>Aset ${rp(k.assets)} · reputasi ${Math.round(k.rep)} · ${k.occ}/${k.rooms} kamar · sewa rata-rata ${rp(k.rent)}</small>
      ${k.facList ? `<small>Fasilitas: ${k.facList.join(', ')}</small>` : `<small>Fasilitas: ${k.fac}</small>`}</div></div>`).join('');
    return { title: 'Peringkat kos kawasan', icon: 'star', html: h + '<p class="hint">Diurutkan dari total kekayaan, lalu reputasi. Kos saingan menyesuaikan harga & fasilitas tiap bulan. Ketuk gedungnya di peta untuk detail.</p>' };
  };

  /* ================= REPUTASI ================= */
  PANELS.rep = () => {
    const r = G.rep100(), wk = G.repWeek();
    const stars = Array.from({ length: 5 }, (_, i) => I(G.stars() >= i + 0.75 ? 'star' : 'star0', 22)).join('');
    const rows = wk.length ? wk.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}</b></div>`).join('') : '<p class="empty">Belum ada catatan minggu ini.</p>';
    return { title: 'Reputasi', icon: 'star', html: `<div class="paper center"><div class="bigstars">${stars}</div><b class="bignum">${Math.round(r)}/100</b></div>
      ${section('Minggu ini', `<div class="paper">${rows}</div>`)}
      <div class="paper small"><b>Efek reputasi:</b> pengali calon penghuni ×${G.adMult().toString().replace('.', ',')}, harga pasar kamar, penjualan warung, dan syarat upgrade warung.</div>
      <p class="hint">Naik dari kos bersih, harga wajar, fasilitas, warung lengkap, penghuni senang. Turun dari kerusakan dibiarkan, sewa kemahalan, fasilitas rusak, penghuni kecewa.</p>` };
  };

  /* ================= NOTIFIKASI ================= */
  PANELS.notif = () => {
    const s = S();
    s.banners.forEach(b => { b.seen = true; });
    const pend = G.pending.map((e, i) => `<div class="row-card brk"><span class="slot sm">${I('warn', 18)}</span><div class="p-info"><b>${esc(e.title)}</b><small>Sisa ${fmtDur(Math.max(0, e.deadline - s.t))} · otomatis: "${esc(e.choices[e.def].label.replace(/^["“]|["”]$/g, ''))}"</small></div>${btn('Buka', 'open-pending', `data-i="${i}"`, 'btn btn-sm btn-go')}</div>`).join('');
    const ban = s.banners.slice(0, 15).map(b => { const d = G.date(b.t); return `<div class="kv"><span>${I(b.icon, 14)} ${esc(b.text)}</span><small>${d.d} ${d.mshort}</small></div>`; }).join('');
    return { title: 'Notifikasi', icon: 'info', html: section('Event menunggu keputusan', pend || '<p class="empty">Tidak ada.</p>') + (s.chatUnread ? `<div class="row-btns">${btn(`${s.chatUnread} pesan baru di Grup WA`, 'open', 'data-p="chat"', 'btn btn-block')}</div>` : '') + (G.claimable() ? `<div class="row-btns">${btn(`${G.claimable()} misi bisa diklaim`, 'open', 'data-p="missions"', 'btn btn-block btn-go')}</div>` : '') + section('Kabar terbaru', ban ? `<div class="paper">${ban}</div>` : '<p class="empty">Belum ada.</p>') };
  };

  /* ================= AKSI ================= */
  const after = () => { X.renderPanel(true); X.renderModal(true); };
  Object.assign(ACT, {
    'room-tab': d => { UI.roomTab[d.id] = d.t; },
    'furn-up': d => G.upgradeFurn(d.id, d.k, false),
    'furn-max': d => G.upgradeFurn(d.id, d.k, true),
    'to-gudang': d => G.toGudang(d.id),
    'tegur': d => { const t = G.S.tenants[d.id], r = G.tegur(d.id); if (r && t) UI.say({ look: t.look, name: t.name, text: r.line, title: r.effect }); },
    'collect': d => { const t = G.S.tenants[d.id], r = G.collect(d.id); if (r && t) UI.say({ look: t.look, name: t.name, text: r.line, title: r.ok ? 'Tunggakan lunas' : 'Belum bayar · happiness −8' }); },
    'collect-all': () => { let ok = 0; G.debtors().forEach(t => { const r = G.collect(t.id); if (r && r.ok) ok++; }); showToast({ msg: `${ok} penghuni melunasi tunggakan.`, icon: 'coin', kind: 'good' }); },
    'move-room': d => { const sel = $('#move-sel'); if (sel) G.moveTenant(d.id, sel.value); },
    'tfilter': d => { UI.tFilter = d.t; }, 'tsort': d => { UI.tSort = d.t; }, 'afilter': d => { UI.aFilter = d.t; },
    'buy-ad': d => G.buyAd(d.k),
    'wtab': d => { UI.wTab = d.t; },
    'w-up': () => { const c = G.wUpgradeCheck(); if (c.max) return; UI.confirm({ icon: 'stall', title: `Bangun ${c.T.name}?`, text: `Biaya <b>${rp(c.T.cost)}</b>, langsung jadi. Barang baru: ${c.newItems.map(i => i.name).join(', ')}.`, yes: 'Bangun' }, () => G.wUpgrade()); },
    'w-buy': d => G.wBuy(d.k, +d.n),
    'w-price': d => G.wSetPrice(d.k, G.S.warung.price[d.k] + +d.v),
    'w-auto': d => { const a = G.S.warung.auto[d.k]; G.wSetAuto(d.k, a.min + (d.f === 'min' ? +d.v : 0), a.max + (d.f === 'max' ? +d.v : 0)); },
    'fac-up': d => G.upgradeFac(d.id), 'fac-fix': d => G.repairFac(d.id),
    'keeper-mode': d => { G.S.staffMode.admin = d.t; },
    'inv-buy': d => G.invBuy(d.k, +d.v), 'inv-sell': d => G.invSell(d.k, 1),
    'open-pending': d => { G.openPending(+d.i); UI.close(); },
    'defer': () => { G.deferEvent(); showToast({ msg: `Ditunda. Kalau dibiarkan ${C.events.deferHours} jam, pilihan default otomatis dipakai.`, icon: 'clock' }); },
    'banner-x': () => { const b = G.S.banners.find(x => !x.seen); if (b) b.seen = true; renderBanner(true); },
    'banner-open': () => UI.open('notif'),
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!t.dataset || !t.dataset.reg || !G.S) return;
    if (t.dataset.reg === 'open') G.S.reg.open = t.checked; else G.S.reg.minBudget = +t.value;
    X.renderPanel(true);
  });

  /* ================= HUD: aset, tagihan, lonceng, banner ================= */
  let lastBanner = '';
  function renderBanner(force) {
    const s = S(), el = $('#banner'); if (!el || !s) return;
    const b = s.banners.find(x => !x.seen);
    const key = b ? b.id : '';
    if (!force && key === lastBanner) return; lastBanner = key;
    if (!b) { el.hidden = true; return; }
    el.hidden = false; el.className = 'banner b-' + b.kind;
    el.innerHTML = `${I(b.icon, 16)}<span data-act="banner-open">${esc(b.text)}</span><button class="x-btn" data-act="banner-x" aria-label="Tutup">${I('cross', 10)}</button>`;
  }
  function hudExtra() {
    const s = S(); if (!s || !$('#start').hidden) return;
    const n = G.notifCount(), b = $('#b-notif');
    if (b) { const v = n ? String(Math.min(99, n)) : ''; if (b.textContent !== v) { b.textContent = v; b.classList.toggle('show', !!v); } }
    const a = $('#hud-assets2'); if (a) { const txt = `Aset ${rp(G.assets())} · Tagihan ${rp(G.billBreakdown().total)}/bln`; if (a.textContent !== txt) a.textContent = txt; }
    const rp100 = $('#hud-rep100'); if (rp100) { const v = Math.round(G.rep100()) + '/100'; if (rp100.textContent !== v) rp100.textContent = v; }
    renderBanner(false);
  }
  setInterval(hudExtra, 300);

  /* ================= KLIK PETA ================= */
  const prevHit = Scene.onHit;
  const hookHit = () => {
    const base = Scene.onHit;
    Scene.onHit = h => {
      if (h.type === 'room') {
        const tn = G.tenantOf(G.S.rooms[h.id]);
        const i = tn ? G.pending.findIndex(e => e.who === tn.id) : -1;
        if (i >= 0) { G.openPending(i); X.renderModal(true); return; }
        if (Scene.zoomRoom) Scene.zoomRoom(h.id);
      }
      if (h.type === 'rival') { UI.open('rank', h.id); Sound.play('click'); return; }
      if (h.type === 'warung') { UI.open('shop'); Sound.play('click'); return; }
      base(h);
    };
  };
  // ui.js memasang Scene.onHit saat init; pasang pembungkus setelahnya
  if (prevHit) hookHit(); else document.addEventListener('DOMContentLoaded', () => setTimeout(hookHit, 0));
})(window.KS, window.CFG);
