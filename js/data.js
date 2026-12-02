'use strict';
/* =========================================================
   KOS DEPOK — data & konstanta
   Latar: Kukusan, Beji, Depok — gang belakang kampus Universitas Indonesia.
   ========================================================= */
window.KS = window.KS || {};
(function (D) {
  D.VERSION = 2;
  D.SAVE_KEY = 'kos-ui-save-v3';
  D.TICK_MS = 250;
  D.STEP_MIN = 5;          // 1× = ±72 detik per hari game
  D.SPEEDS = [0, 1, 2, 4, 8];
  D.START_MONEY = 20e6;
  D.START_DAY = 6 * 30 + 14;   // 15 Juli, Tahun 1 — dua minggu sebelum musim maba

  /* ---------- format uang ---------- */
  D.rp = function (n) {
    const neg = n < 0; n = Math.abs(n);
    let t;
    if (n >= 1e9) t = (n / 1e9).toFixed(n >= 1e11 ? 0 : 2).replace(/\.?0+$/, '') + 'M';
    else if (n >= 1e6) t = (n / 1e6).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'jt';
    else if (n >= 1e3) t = Math.round(n / 1e3) + 'rb';
    else t = String(Math.round(n));
    return (neg ? '−' : '') + 'Rp' + t.replace('.', ',');
  };
  D.rpFull = n => (n < 0 ? '−' : '') + 'Rp' + Math.round(Math.abs(n)).toLocaleString('id-ID');

  /* ---------- kalender ---------- */
  D.MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  D.MONTHS_S = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
  D.DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  D.season = m => ([11, 12, 1, 2, 3].includes(m) ? 'hujan' : [4, 10].includes(m) ? 'peralihan' : 'kemarau');
  D.SEASON_NAME = { hujan: 'Musim hujan', peralihan: 'Pancaroba', kemarau: 'Kemarau' };
  D.RAIN_CHANCE = { hujan: 0.62, peralihan: 0.38, kemarau: 0.12 };
  // kalender akademik UI (disederhanakan)
  D.academic = (m, d) => {
    if (m === 8) return { id: 'maba', name: 'Musim maba', mhs: 3 };
    if (m === 2) return { id: 'semester', name: 'Awal semester genap', mhs: 1.8 };
    if ((m === 12 && d >= 8) || (m === 6 && d <= 20)) return { id: 'uas', name: 'Pekan UAS', mhs: 0.6, quiet: true };
    if ((m === 10 && d >= 10 && d <= 25) || (m === 4 && d >= 10 && d <= 25)) return { id: 'uts', name: 'Pekan UTS', mhs: 0.8, quiet: true };
    if (m === 7 || (m === 6 && d > 20) || m === 1) return { id: 'libur', name: 'Libur semester', mhs: 0.6 };
    return { id: 'kuliah', name: 'Masa kuliah', mhs: 1 };
  };

  /* ---------- nama ---------- */
  D.NAMES_M = ['Bayu', 'Rizky', 'Dimas', 'Fajar', 'Aldi', 'Raka', 'Yoga', 'Arif', 'Bima', 'Gilang', 'Hendra', 'Ilham', 'Joko', 'Kevin', 'Lutfi', 'Nanda', 'Putra', 'Reza', 'Satria', 'Teguh', 'Wahyu', 'Yusuf', 'Andre', 'Galih', 'Dani', 'Farhan', 'Iqbal', 'Rendi', 'Ucok', 'Made', 'Tigor', 'Asep'];
  D.NAMES_F = ['Ayu', 'Bunga', 'Citra', 'Dewi', 'Eka', 'Fitri', 'Gita', 'Hana', 'Indah', 'Jihan', 'Kirana', 'Laras', 'Maya', 'Nadia', 'Putri', 'Rani', 'Sari', 'Tasya', 'Wulan', 'Yuni', 'Salsa', 'Nabila', 'Intan', 'Dinda', 'Vina', 'Aulia', 'Keisha', 'Mega', 'Ni Luh', 'Butet'];
  D.SURNAMES = ['Pratama', 'Saputra', 'Wijaya', 'Santoso', 'Hidayat', 'Nugroho', 'Kusuma', 'Lestari', 'Utami', 'Permana', 'Siregar', 'Simanjuntak', 'Wibowo', 'Rahmawati', 'Gunawan', 'Setiawan', 'Halim', 'Tanjung', 'Purba', 'Maharani', 'Sitompul', 'Anggraini', 'Nasution', 'Sembiring', 'Daulay', 'Harahap'];
  D.HOMETOWNS = ['Medan', 'Padang', 'Palembang', 'Lampung', 'Bandung', 'Garut', 'Tegal', 'Semarang', 'Solo', 'Yogyakarta', 'Surabaya', 'Malang', 'Denpasar', 'Makassar', 'Balikpapan', 'Pontianak', 'Pekanbaru', 'Jambi', 'Kupang', 'Manado', 'Bogor', 'Bekasi', 'Cirebon', 'Purwokerto'];
  D.FACULTIES = ['FT', 'Fasilkom', 'FEB', 'FH', 'FIB', 'FISIP', 'FMIPA', 'FK', 'FKG', 'FKM', 'FIK', 'Psikologi', 'FIA', 'Farmasi'];
  D.KOS_NAMES = ['Kos Kenanga', 'Kos Anggrek', 'Kos Dahlia', 'Kos Flamboyan', 'Kos Cempaka', 'Kos Teratai', 'Kos Bougenville'];

  /* ---------- upgrade per kamar ---------- */
  D.UPGRADES = {
    kasur:   { name: 'Kasur Springbed',      icon: 'bed',     cost: 1.5e6, rent: 80e3,  hours: 1 },
    lemari:  { name: 'Lemari & Meja Belajar', icon: 'desk',    cost: 1.2e6, rent: 60e3,  hours: 1 },
    ac:      { name: 'AC ½ PK',               icon: 'ac',      cost: 4e6,   rent: 300e3, hours: 3,  bill: 150e3 },
    kmdalam: { name: 'Kamar Mandi Dalam',     icon: 'shower',  cost: 9e6,   rent: 400e3, hours: 24 },
    heater:  { name: 'Water Heater',          icon: 'heater',  cost: 2.5e6, rent: 100e3, hours: 2,  bill: 40e3, req: 'kmdalam' },
    dekor:   { name: 'Pot Bunga Jendela',     icon: 'plant',   cost: 1.8e6, rent: 90e3,  hours: 2 },
    kulkas:  { name: 'Kulkas Mini',           icon: 'fridge',  cost: 2e6,   rent: 90e3,  hours: 1,  level: 2 },
    tv:      { name: 'Smart TV',              icon: 'tv',      cost: 3e6,   rent: 120e3, hours: 1,  level: 3 },
  };

  /* ---------- fasilitas bersama ---------- */
  D.FACILITIES = {
    wifi:    { name: 'WiFi Kencang',        icon: 'wifi',    cost: 5e6,  upkeep: 450e3, rent: 60e3,  level: 1, desc: 'Wajib buat ngerjain tugas & nonton kuliah daring.' },
    parkir:  { name: 'Parkiran Motor',      icon: 'motor',   cost: 6e6,  upkeep: 50e3,  rent: 40e3,  level: 1, desc: 'Beratap, aman dari hujan Depok yang hobi deras.' },
    dapur:   { name: 'Dapur Bersama',       icon: 'pan',     cost: 7e6,  upkeep: 100e3, rent: 40e3,  level: 2, desc: 'Masak mi tengah malam jadi legal.' },
    laundry: { name: 'Laundry Kiloan',      icon: 'washer',  cost: 10e6, upkeep: 150e3, rent: 20e3,  level: 2, income: [3e3, 6e3], desc: 'Pemasukan harian. Laris pas musim hujan.' },
    cctv:    { name: 'CCTV 24 Jam',         icon: 'camera',  cost: 8e6,  upkeep: 100e3, rent: 40e3,  level: 3, desc: 'Helm dan sandal tidak hilang lagi.' },
    warung:  { name: 'Warmindo Kos',        icon: 'stall',   cost: 15e6, upkeep: 300e3, rent: 0,     level: 4, income: [7e3, 13e3], desc: 'Indomie telur kornet jam 2 pagi. Laris pas hujan.' },
    taman:   { name: 'Taman & Gazebo',      icon: 'tree',    cost: 12e6, upkeep: 150e3, rent: 50e3,  level: 5, desc: 'Tempat nongkrong dan kerja kelompok.' },
    mushola: { name: 'Mushola',             icon: 'dome',    cost: 9e6,  upkeep: 50e3,  rent: 20e3,  level: 5, desc: 'Tempat ibadah yang adem.' },
    garasi:  { name: 'Garasi Mobil',        icon: 'car',     cost: 25e6, upkeep: 100e3, rent: 150e3, level: 7, desc: 'Incaran pengusaha muda dan dokter residen.' },
    gym:     { name: 'Gym Mini',            icon: 'dumbbell', cost: 30e6, upkeep: 400e3, rent: 120e3, level: 10, desc: 'Fasilitas premium kelas apartemen.' },
  };

  /* ---------- staf ---------- */
  D.STAFF = {
    tukang:  { name: 'Tukang',             look: 'tukang',  salary: 2e6,   level: 1, max: 6, desc: 'Renovasi, perbaikan, pasang upgrade. 1 tukang = 1 pekerjaan.' },
    cleaner: { name: 'Petugas Kebersihan', look: 'cleaner', salary: 1.6e6, level: 2, max: 8, desc: 'Membersihkan sampai 8 kamar per hari.' },
    satpam:  { name: 'Satpam',             look: 'satpam',  salary: 2.2e6, level: 4, max: 3, desc: 'Penghuni merasa aman, mencegah kehilangan.' },
    admin:   { name: 'Admin Kos',          look: 'admin',   salary: 3e6,   level: 6, max: 1, desc: 'Menagih sewa telat secara otomatis lewat WA.' },
  };

  /* ---------- preferensi calon penghuni ---------- */
  D.PREFS = {
    wifi:    { label: 'WiFi',          icon: 'wifi',    fac: 'wifi' },
    meja:    { label: 'Meja belajar',  icon: 'desk',    up: 'lemari' },
    kasur:   { label: 'Kasur empuk',   icon: 'bed',     up: 'kasur' },
    dapur:   { label: 'Dapur',         icon: 'pan',     fac: 'dapur' },
    murah:   { label: 'Harga miring',  icon: 'tag' },
    ac:      { label: 'AC',            icon: 'ac',      up: 'ac' },
    parkir:  { label: 'Parkiran',      icon: 'motor',   fac: 'parkir' },
    kmdalam: { label: 'KM dalam',      icon: 'shower',  up: 'kmdalam' },
    laundry: { label: 'Laundry',       icon: 'washer',  fac: 'laundry' },
    estetik: { label: 'Jendela cantik', icon: 'plant',  up: 'dekor' },
    kulkas:  { label: 'Kulkas',        icon: 'fridge',  up: 'kulkas' },
    aman:    { label: 'CCTV',          icon: 'camera',  fac: 'cctv' },
    heater:  { label: 'Air panas',     icon: 'heater',  up: 'heater' },
    mobil:   { label: 'Garasi',        icon: 'car',     fac: 'garasi' },
    tv:      { label: 'TV',            icon: 'tv',      up: 'tv' },
    gym:     { label: 'Gym',           icon: 'dumbbell', fac: 'gym' },
  };

  /* ---------- hadiah (beli di warung) ---------- */
  D.GIFTS = {
    gorengan:   { name: 'Gorengan',          icon: 'gorengan',  price: 10e3, desc: 'Bakwan, tahu isi, cireng. Sebungkus.' },
    esteh:      { name: 'Es Teh Jumbo',      icon: 'esteh',     price: 8e3,  desc: 'Manis, dingin, satu liter.' },
    kopi:       { name: 'Es Kopi Susu Aren', icon: 'kopi',      price: 25e3, desc: 'Bahan bakar deadline.' },
    nasipadang: { name: 'Nasi Padang',       icon: 'nasi',      price: 30e3, desc: 'Rendang, kuah campur, sambal ijo.' },
    kuecubit:   { name: 'Kue Cubit',         icon: 'kuecubit',  price: 15e3, desc: 'Setengah matang, ditaburi meses.' },
    martabak:   { name: 'Martabak Manis',    icon: 'martabak',  price: 55e3, desc: 'Keju cokelat kacang. Sekotak penuh.' },
    belimbing:  { name: 'Belimbing Depok',   icon: 'belimbing', price: 20e3, desc: 'Ikon kota Depok. Hampir semua orang suka.' },
    buku:       { name: 'Buku Catatan',      icon: 'book',      price: 15e3, desc: 'Sampul polos, kertas tebal.' },
    tanaman:    { name: 'Tanaman Hias',      icon: 'plant',     price: 45e3, desc: 'Monstera kecil dalam pot.' },
  };

  /* ---------- profesi ---------- */
  D.JOBS = [
    { id: 'mhs',     name: 'Mahasiswa',     budget: [700e3, 1400e3],  prefs: ['wifi', 'meja', 'kasur', 'dapur', 'murah'], w: 5,
      love: ['gorengan', 'nasipadang', 'esteh'], like: ['kopi', 'martabak', 'buku', 'kuecubit'], hate: ['tanaman'] },
    { id: 'kary',    name: 'Karyawan (KRL ke Jakarta)', budget: [1200e3, 2600e3], prefs: ['ac', 'parkir', 'kmdalam', 'laundry', 'kasur'], w: 4,
      love: ['kopi', 'nasipadang'], like: ['martabak', 'gorengan', 'esteh'], hate: ['buku'] },
    { id: 'kreatif', name: 'Pekerja Kreatif',  budget: [1300e3, 2800e3], prefs: ['wifi', 'estetik', 'ac', 'kulkas'], w: 2,
      love: ['kopi', 'tanaman'], like: ['kuecubit', 'buku', 'martabak'], hate: ['gorengan'] },
    { id: 'nakes',   name: 'Koas / Perawat',   budget: [1200e3, 2500e3], prefs: ['kmdalam', 'aman', 'heater', 'laundry'], w: 2, level: 2,
      love: ['martabak', 'kuecubit'], like: ['esteh', 'tanaman', 'nasipadang'], hate: ['kopi'] },
    { id: 'bos',     name: 'Pengusaha Muda',   budget: [2600e3, 5200e3], prefs: ['ac', 'kmdalam', 'mobil', 'tv', 'gym', 'heater'], w: 1, level: 5,
      love: ['tanaman', 'martabak'], like: ['kopi', 'nasipadang'], hate: ['gorengan', 'esteh'] },
  ];

  /* ---------- sifat ---------- */
  D.TRAITS = {
    rapi:    { name: 'Rapi',        desc: 'Kamarnya jarang kotor.' },
    berisik: { name: 'Berisik',     desc: 'Suka genjrengan gitar tengah malam.' },
    telat:   { name: 'Suka telat',  desc: 'Sering telat bayar sewa.' },
    royal:   { name: 'Royal',       desc: 'Kadang kasih bonus saat bayar.' },
    cerewet: { name: 'Cerewet',     desc: 'Cepat kecewa.' },
    santai:  { name: 'Santai',      desc: 'Tidak gampang kecewa.' },
    ramah:   { name: 'Ramah',       desc: 'Cepat akrab denganmu.' },
  };

  /* ---------- tanah di Depok ---------- */
  D.LOTS = [
    { id: 'home',     name: 'Gang Kukusan',          area: 'Kukusan, Beji',     price: 0,     level: 1,  mult: 1.0,  rpf: 6, theme: 'home',     perk: 'Gang sempit di belakang kampus UI. Tempat semuanya dimulai.', map: [92, 70] },
    { id: 'gang',     name: 'Tanah Samping Kos',     area: 'Kukusan',           price: 35e6,  level: 3,  mult: 1.0,  rpf: 4, theme: 'gang',     perk: 'Kecil tapi murah. 4 kamar per lantai, persis di sebelah kos utama.', map: [104, 74] },
    { id: 'kutek',    name: 'Kavling Kutek',         area: 'Kukusan Teknik',    price: 60e6,  level: 4,  mult: 1.0,  rpf: 6, theme: 'kutek',    perk: 'Dekat jalan tikus ke Fakultas Teknik. Mahasiswa FT berdatangan.', map: [72, 62] },
    { id: 'beji',     name: 'Kavling Beji',          area: 'Beji Timur',        price: 90e6,  level: 6,  mult: 1.05, rpf: 6, theme: 'beji',     perk: 'Lingkungan tenang, dekat masjid dan pasar kaget.', map: [104, 126] },
    { id: 'kober',    name: 'Kober',                 area: 'Dekat Stasiun UI',  price: 120e6, level: 7,  mult: 1.1,  rpf: 6, theme: 'kober',    perk: 'Lima menit jalan ke Stasiun UI. Mahasiswa datang 2× lebih sering.', map: [160, 78] },
    { id: 'margonda', name: 'Pinggir Jl. Margonda',  area: 'Margonda Raya',     price: 180e6, level: 9,  mult: 1.15, rpf: 8, theme: 'margonda', perk: '8 kamar per lantai. Karyawan pengguna KRL suka lokasinya.', map: [180, 120] },
    { id: 'ruko',     name: 'Bekas Ruko Margonda',   area: 'Margonda Raya',     price: 260e6, level: 11, mult: 1.25, rpf: 8, theme: 'ruko',     perk: 'Bekas deretan ruko. Strategis, dekat kantor & kampus swasta.', map: [184, 132] },
    { id: 'margo',    name: 'Belakang Margo City',   area: 'Margonda',          price: 550e6, level: 15, mult: 1.6,  rpf: 8, theme: 'margo',    perk: 'Kelas atas. Pengusaha muda datang 2× lebih sering.', map: [200, 154] },
    { id: 'kelapadua', name: 'Kelapa Dua',           area: 'Dekat Gunadarma',   price: 400e6, level: 13, mult: 1.3,  rpf: 8, theme: 'kelapadua', perk: 'Dekat kampus Gunadarma. Mahasiswa datang 1,5× lebih sering.', map: [214, 40] },
    { id: 'situ',     name: 'Tepi Situ Rawa Besar',  area: 'Pancoran Mas',      price: 300e6, level: 12, mult: 1.35, rpf: 6, theme: 'situ',     perk: 'Pemandangan danau, angin sepoi. Sewa premium.', map: [150, 176] },
  ];
  // Tata kota 2D: baris dari atas ke bawah, tiap baris 4 blok dipisah gang vertikal.
  // Isi blok = kavling ('lot:id') atau bangunan latar ('deco:id'). Sisa ruang diisi taman/lapangan/rumah warga otomatis.
  D.TOWN_ROWS = [
    { name: 'KAWASAN KAMPUS', road: 'JL. AKSES KAMPUS',  blocks: [['deco:ui'], ['deco:gunadarma'], ['lot:kelapadua'], ['deco:rival3']] },
    { name: 'BLOK A',         road: 'GG. KUKUSAN RAYA',  blocks: [['deco:rival2', 'lot:kutek'], ['lot:home'], ['lot:gang'], ['deco:rival1']] },
    { name: 'BLOK B',         road: 'JL. MARGONDA RAYA', rail: true, blocks: [['lot:beji', 'deco:masjid'], ['lot:kober', 'deco:warung'], ['lot:margonda'], ['lot:ruko']] },
    { name: 'KAWASAN KOMERSIAL', road: 'JL. JUANDA',     blocks: [['deco:stasiun', 'deco:ruko2'], ['deco:mall'], ['lot:margo'], ['lot:situ', 'deco:end']] },
  ];
  // (lama, tidak dipakai lagi — disimpan agar referensi lama tidak error)
  D.TOWN =['deco:ui', 'lot:kutek', 'lot:home', 'lot:gang', 'deco:masjid', 'lot:beji', 'deco:warung', 'lot:kober', 'deco:stasiun', 'lot:margonda', 'deco:gunadarma', 'lot:ruko', 'deco:mall', 'lot:margo', 'deco:ruko2', 'lot:kelapadua', 'lot:situ', 'deco:end'];
  D.FACULTIES_GD = ['FIKTI', 'FTI', 'FE', 'Psikologi', 'FTSP', 'Sastra', 'FKOM'];
  D.BUILD = { cost: 60e6, days: 8 };
  D.MAX_FLOORS = 8;
  D.FLOORS = [null, null,
    { cost: 40e6,  days: 4,  level: 3 },
    { cost: 75e6,  days: 6,  level: 5 },
    { cost: 120e6, days: 8,  level: 7 },
    { cost: 180e6, days: 10, level: 9 },
    { cost: 260e6, days: 12, level: 11 },
    { cost: 360e6, days: 14, level: 13 },
    { cost: 500e6, days: 16, level: 15 },
  ];

  /* ---------- pinjaman ---------- */
  D.LOANS = [
    { id: 'kecil',  name: 'KUR Mikro',       amount: 25e6,  months: 12, rate: 0.012, level: 1 },
    { id: 'sedang', name: 'Kredit Usaha',    amount: 100e6, months: 24, rate: 0.011, level: 4 },
    { id: 'besar',  name: 'Kredit Properti', amount: 400e6, months: 36, rate: 0.01,  level: 8 },
  ];

  /* ---------- level ---------- */
  D.xpNeed = l => Math.round(100 * Math.pow(l, 1.5));
  D.HEART = 100; // poin per hati, maks 10 hati

  /* ---------- misi ---------- */
  D.MISSIONS = [
    { id: 'm1',  name: 'Penghuni pertama',  desc: 'Terima 1 penghuni.',              reward: 1e6,   xp: 40,  check: g => [g.tenantCount(), 1] },
    { id: 'm2',  name: 'Bongkar gudang',    desc: 'Renovasi 1 gudang jadi kamar.',   reward: 1.5e6, xp: 40,  check: g => [g.S.stats.renov, 1] },
    { id: 'm3',  name: 'Sinyal kenceng',    desc: 'Pasang WiFi.',                    reward: 2e6,   xp: 50,  check: g => [g.S.facilities.wifi ? 1 : 0, 1] },
    { id: 'm17', name: 'Kenalan dulu',      desc: 'Ajak ngobrol penghuni 5 kali.',   reward: 1e6,   xp: 40,  check: g => [g.S.stats.talks, 5] },
    { id: 'm4',  name: 'Kamar naik kelas',  desc: 'Pasang 3 upgrade kamar.',         reward: 2e6,   xp: 50,  check: g => [g.S.stats.upgrades, 3] },
    { id: 'm5',  name: 'Kos mulai ramai',   desc: 'Punya 5 penghuni sekaligus.',     reward: 3e6,   xp: 80,  check: g => [g.tenantCount(), 5] },
    { id: 'm18', name: 'Ibu kos idaman',    desc: 'Capai 4 hati dengan 1 penghuni.', reward: 3e6,   xp: 80,  check: g => [g.bestHearts(), 4] },
    { id: 'm6',  name: 'Kas lancar',        desc: 'Kumpulkan total sewa Rp20jt.',    reward: 3e6,   xp: 80,  check: g => [g.S.stats.rentTotal, 20e6], money: true },
    { id: 'm7',  name: 'Kos favorit',       desc: 'Capai reputasi 4,0.',             reward: 4e6,   xp: 100, check: g => [Math.floor(g.S.rep * 10) / 10, 4], dec: true },
    { id: 'm8',  name: 'Naik lantai',       desc: 'Bangun lantai baru.',             reward: 8e6,   xp: 120, check: g => [g.S.stats.floorsBuilt, 1] },
    { id: 'm9',  name: 'Tim solid',         desc: 'Punya 4 staf.',                   reward: 4e6,   xp: 100, check: g => [g.staffCount(), 4] },
    { id: 'm10', name: 'Fasilitas lengkap', desc: 'Punya 5 fasilitas bersama.',      reward: 6e6,   xp: 120, check: g => [Object.keys(g.S.facilities).length, 5] },
    { id: 'm19', name: 'Sahabat kos',       desc: 'Capai 8 hati dengan 1 penghuni.', reward: 8e6,   xp: 160, check: g => [g.bestHearts(), 8] },
    { id: 'm11', name: 'Penuh sesak',       desc: 'Punya 12 penghuni sekaligus.',    reward: 8e6,   xp: 160, check: g => [g.tenantCount(), 12] },
    { id: 'm12', name: 'Juragan tanah',     desc: 'Beli 1 bidang tanah di Depok.',   reward: 10e6,  xp: 160, check: g => [g.S.stats.lotsBought, 1] },
    { id: 'm13', name: 'Kos cabang',        desc: 'Bangun kos kedua.',               reward: 20e6,  xp: 250, check: g => [g.S.stats.buildingsBuilt, 1] },
    { id: 'm23', name: 'Viral!',            desc: 'Kosmu viral di media sosial.',    reward: 3e6,   xp: 60,  check: g => [g.S.stats.viral || 0, 1] },
    { id: 'm20', name: 'Gedung bertingkat', desc: 'Punya kos 4 lantai.',             reward: 15e6,  xp: 200, check: g => [g.maxFloors(), 4] },
    { id: 'm22', name: 'Juragan tiga kos',  desc: 'Punya 3 kos sekaligus.',          reward: 30e6,  xp: 300, check: g => [g.S.buildings.length, 3] },
    { id: 'm14', name: 'Setengah miliar',   desc: 'Total aset Rp500jt.',             reward: 30e6,  xp: 300, check: g => [g.assets(), 500e6], money: true },
    { id: 'm15', name: 'Kampung kos',       desc: 'Punya 30 penghuni sekaligus.',    reward: 40e6,  xp: 400, check: g => [g.tenantCount(), 30] },
    { id: 'm21', name: 'Apartemen kos',     desc: 'Punya kos 8 lantai.',             reward: 80e6,  xp: 600, check: g => [g.maxFloors(), 8] },
    { id: 'm24', name: 'Raja Depok',        desc: 'Punya 6 kos sekaligus.',          reward: 120e6, xp: 900, check: g => [g.S.buildings.length, 6] },
    { id: 'm16', name: 'Sultan Depok',      desc: 'Total aset Rp2M.',                reward: 100e6, xp: 800, check: g => [g.assets(), 2e9], money: true },
  ];

  D.unlocksAt = function (lv) {
    const out = [];
    for (const k in D.UPGRADES) if ((D.UPGRADES[k].level || 1) === lv) out.push([D.UPGRADES[k].icon, D.UPGRADES[k].name]);
    for (const k in D.FACILITIES) if ((D.FACILITIES[k].level || 1) === lv) out.push([D.FACILITIES[k].icon, D.FACILITIES[k].name]);
    for (const k in D.STAFF) if ((D.STAFF[k].level || 1) === lv) out.push(['people', D.STAFF[k].name]);
    D.JOBS.forEach(j => { if ((j.level || 1) === lv) out.push(['people', 'Calon: ' + j.name]); });
    D.LOTS.forEach(l => { if (l.price && l.level === lv) out.push(['map', 'Tanah: ' + l.name]); });
    D.LOANS.forEach(l => { if (l.level === lv && lv > 1) out.push(['coin', l.name]); });
    D.FLOORS.forEach((f, i) => { if (f && f.level === lv) out.push(['hammer', 'Lantai ' + i]); });
    if (lv === 3) out.push(['chart', 'Reksa dana']);
    return out;
  };
})(window.KS);
