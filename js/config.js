'use strict';
/* =========================================================
   KOS UNIVERSITAS INDONESIA — KONFIGURASI BALANCING
   Semua angka yang memengaruhi keseimbangan game ada di sini.
   Ubah angka → simpan → reload game. (Rp ditulis penuh, contoh 1.5e6 = Rp1,5jt)
   ========================================================= */
window.CFG = {
  /* ---------- WARUNG (bisnis milik pemain) ---------- */
  warung: {
    tiers: [
      null,
      { name: 'Warung Kelontong', short: 'WARUNG',     cost: 6e6,   minLevel: 1,  minRep: 0,  skus: 6,  capacity: 300,  buyDisc: 1.00, open: [6, 22], walkIns: 3,  keeperSalary: 1.2e6 },
      { name: 'Toko Koperasi',    short: 'KOPERASI',   cost: 25e6,  minLevel: 4,  minRep: 45, skus: 10, capacity: 700,  buyDisc: 0.95, open: [6, 22], walkIns: 6,  keeperSalary: 1.8e6 },
      { name: 'Minimarket',       short: 'KOSMART',    cost: 90e6,  minLevel: 8,  minRep: 60, skus: 14, capacity: 1500, buyDisc: 0.90, open: [0, 24], walkIns: 18, keeperSalary: 2.6e6 },
      { name: 'Supermarket',      short: 'SUPER KOSMART', cost: 300e6, minLevel: 13, minRep: 75, skus: 18, capacity: 3500, buyDisc: 0.85, open: [7, 22], walkIns: 45, keeperSalary: 3.8e6 },
    ],
    // need = peluang dibeli per penghuni per hari; ref = harga wajar (lebih mahal dari ini → penjualan turun & penghuni kesal)
    items: [
      { id: 'mie',     name: 'Mie instan',      cat: 'Makanan',  icon: 'nasi',      cost: 2800,  ref: 3500,  need: 0.55, tier: 1 },
      { id: 'telur',   name: 'Telur (¼ kg)',    cat: 'Makanan',  icon: 'kuecubit',  cost: 7000,  ref: 9000,  need: 0.18, tier: 1 },
      { id: 'snack',   name: 'Snack',           cat: 'Makanan',  icon: 'gorengan',  cost: 5000,  ref: 7000,  need: 0.30, tier: 1 },
      { id: 'kopi',    name: 'Kopi sachet',     cat: 'Minuman',  icon: 'kopi',      cost: 1200,  ref: 2000,  need: 0.50, tier: 1 },
      { id: 'galon',   name: 'Air galon',       cat: 'Minuman',  icon: 'esteh',     cost: 18000, ref: 22000, need: 0.14, tier: 1 },
      { id: 'sabun',   name: 'Sabun & sampo',   cat: 'Kebutuhan harian', icon: 'washer', cost: 3000, ref: 4500, need: 0.12, tier: 1 },
      { id: 'token',   name: 'Token listrik',   cat: 'Kebutuhan harian', icon: 'bolt',   cost: 50000, ref: 52500, need: 0.05, tier: 2 },
      { id: 'gas',     name: 'Gas 3 kg',        cat: 'Kebutuhan harian', icon: 'pan',    cost: 20000, ref: 23000, need: 0.04, tier: 2 },
      { id: 'roti',    name: 'Roti',            cat: 'Makanan',  icon: 'kuecubit',  cost: 6000,  ref: 8000,  need: 0.20, tier: 2 },
      { id: 'dingin',  name: 'Minuman dingin',  cat: 'Minuman',  icon: 'esteh',     cost: 4000,  ref: 6000,  need: 0.35, tier: 2 },
      { id: 'frozen',  name: 'Frozen food',     cat: 'Makanan',  icon: 'fridge',    cost: 25000, ref: 32000, need: 0.08, tier: 3 },
      { id: 'obat',    name: 'Obat warung',     cat: 'Kebutuhan harian', icon: 'flask',  cost: 5000, ref: 8000, need: 0.06, tier: 3 },
      { id: 'tisu',    name: 'Tisu & detergen', cat: 'Kebutuhan harian', icon: 'broom',  cost: 9000, ref: 12000, need: 0.10, tier: 3 },
      { id: 'eskrim',  name: 'Es krim',         cat: 'Minuman',  icon: 'fridge',    cost: 6000,  ref: 9000,  need: 0.15, tier: 3 },
      { id: 'sayur',   name: 'Sayur segar',     cat: 'Makanan',  icon: 'plant',     cost: 8000,  ref: 11000, need: 0.10, tier: 4 },
      { id: 'daging',  name: 'Daging ayam',     cat: 'Makanan',  icon: 'martabak',  cost: 35000, ref: 45000, need: 0.05, tier: 4 },
      { id: 'buah',    name: 'Buah',            cat: 'Makanan',  icon: 'belimbing', cost: 15000, ref: 20000, need: 0.08, tier: 4 },
      { id: 'beras',   name: 'Beras 5 kg',      cat: 'Kebutuhan harian', icon: 'bag', cost: 65000, ref: 75000, need: 0.03, tier: 4 },
    ],
    demandMult: 2.2,         // pengali permintaan semua barang (naikkan kalau warung terasa sepi)
    priceSensitivity: 1.6,   // makin besar, makin anjlok penjualan kalau harga di atas ref
    angryRatio: 1.3,         // harga/ref di atas ini → penghuni kesal
    royalMult: 1.7,          // sifat "royal belanja" beli lebih banyak
    autoDefault: { min: 10, max: 40 },
    satBonusPerTier: 1.5,    // warung lengkap bikin penghuni betah
  },

  /* ---------- REPUTASI (0–100, bintang = rep/20) ---------- */
  rep: {
    clean: { good: 70, bad: 40, plus: 0.25, minus: 0.5 },   // per hari
    broken: -0.35,           // per kerusakan yang dibiarkan per hari
    priceOver: -0.4,         // per hari kalau rata-rata sewa > harga pasar 110%
    priceFair: 0.12,
    facilities: 0.04,        // per fasilitas aktif per hari
    warungTier: 0.06,        // per tier warung per hari
    happy: { good: 70, bad: 40, plus: 0.25, minus: 0.4 },
    applicantMult: r => 0.6 + r / 100 * 1.0,                 // pengali calon penghuni
  },

  /* ---------- PERABOT Lv1–5 ---------- */
  furniture: { maxLv: 5, costMult: 1.6, rentPerLv: 0.55, happyPerLv: 1.2 }, // Lv2+ : biaya ×1,6 tiap level, sewa +55% dari bonus dasar, happiness +1,2

  /* ---------- FASILITAS BERSAMA (level, kerusakan) ---------- */
  facility: {
    maxLv: 3, upgradeMult: 1.8, effectPerLv: 0.6,    // Lv2/3: efek +60% tiap level
    decayPerMonth: 18, brokenBelow: 40, repairCostPct: 0.12, // rawat = 12% harga bangun
    extra: {
      belajar:  { name: 'Ruang Belajar',     icon: 'book',     cost: 14e6,  upkeep: 150e3, rent: 50e3,  level: 4,  desc: 'Meja panjang, colokan banyak. Favorit pas UTS/UAS.' },
      nongkrong:{ name: 'Ruang Nongkrong',   icon: 'chat',     cost: 10e6,  upkeep: 120e3, rent: 30e3,  level: 3,  desc: 'Sofa, TV bersama, karambol.' },
      rooftop:  { name: 'Rooftop Jemuran',   icon: 'washer',   cost: 8e6,   upkeep: 60e3,  rent: 25e3,  level: 3,  desc: 'Jemuran di atap, kering walau halaman sempit.' },
      lift:     { name: 'Lift',              icon: 'house',    cost: 120e6, upkeep: 1.2e6, rent: 0,     level: 9,  rentPct: 0.05, minFloors: 4, desc: 'Sewa semua kamar +5%. Butuh kos minimal 4 lantai.' },
      lapangan: { name: 'Lapangan Futsal Mini', icon: 'star',  cost: 60e6,  upkeep: 500e3, rent: 70e3,  level: 12, desc: 'Turnamen antar-kos tiap bulan.' },
    },
  },

  /* ---------- IKLAN ---------- */
  ads: {
    brosur:  { name: 'Brosur warung & kampus', cost: 400e3, days: 15, rate: 0.05, seg: { mhs: 3 }, desc: 'Murah. Kebanyakan mahasiswa.' },
    spanduk: { name: 'Spanduk "Terima Kos"',   cost: 1.5e6, days: 0,  rate: 0.03, seg: {}, permanent: true, desc: 'Sekali bayar, permanen, efek kecil.' },
    app:     { name: 'Iklan aplikasi cari kos', cost: 2.5e6, days: 20, rate: 0.08, seg: { kary: 2, kreatif: 1.5, wfh: 1.5 }, desc: 'Campuran pekerja.' },
    sosmed:  { name: 'Iklan media sosial',     cost: 6e6,   days: 10, rate: 0.12, seg: {}, budgetMult: 1.25, desc: 'Mahal, calon dengan budget lebih tinggi.' },
  },
  fullApplicantMult: 0.3,    // kalau kos penuh, calon tetap datang tapi jarang

  /* ---------- PEGAWAI ---------- */
  staffExtra: { warung: { name: 'Penjaga Warung', look: 'admin', salary: 1.5e6, level: 1, max: 1, desc: 'Belanja stok warung tiap pagi sesuai aturan restock.' } },

  /* ---------- KEAMANAN ---------- */
  security: { base: 40, cctv: 22, parkir: 8, satpamEach: 12, perRoomOver10: -0.6, theftMonthlyMax: 0.45 },

  /* ---------- EVENT KARTU ---------- */
  events: { deferHours: 18, extraDailyChance: 0.22 },

  /* ---------- KOS SAINGAN ---------- */
  rivals: {
    list: [
      { id: 'kenanga', name: 'Kos Kenanga', rooms: 14, rent: 900e3,  rep: 55, fac: ['wifi', 'parkir'], roof: '#4f7f3a', slot: 'rival1' },
      { id: 'melati2', name: 'Kos Mawar',   rooms: 10, rent: 750e3,  rep: 45, fac: ['wifi'],           roof: '#8a4a6a', slot: 'rival2' },
      { id: 'cendana', name: 'Kos Cendana', rooms: 20, rent: 1300e3, rep: 65, fac: ['wifi', 'ac', 'laundry'], roof: '#3f6aa6', slot: 'rival3' },
    ],
    monthlyEventChance: 0.6,
    discountPct: 0.2, promoDays: 30,
    competitionWeight: 0.35,   // seberapa kuat saingan murah menarik calon penghuni
  },

  /* ---------- INVESTASI ---------- */
  invest: {
    depo:   { name: 'Deposito', monthly: [0.004, 0.004] },
    emas:   { name: 'Emas',     monthly: [-0.03, 0.045], start: 1.4e6 },   // per gram
    kripto: { name: 'Kripto',   monthly: [-0.35, 0.45],  start: 50e3 },    // per koin (naik-turun tajam)
  },
  loanLateRep: -4,             // kas minus saat cicilan jatuh tempo → reputasi turun
};
