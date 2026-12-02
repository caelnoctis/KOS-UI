'use strict';
/* =========================================================
   KOS DEPOK — mesin sprite pixel (semua digambar dari kode)
   ========================================================= */
(function () {
  const P = window.Pixel = {};

  /* ---------- palet ikon ---------- */
  const PAL = {
    k: '#3b2316', K: '#1c1220', w: '#ffffff', m: '#fff3d6', y: '#f7c948', Y: '#c98a1b', o: '#ee8a3a', O: '#b8561f',
    r: '#dd4b42', R: '#8e2a2a', p: '#f28fb0', g: '#62b34a', G: '#2f6b33', b: '#4b8fd8', B: '#2b4f8f', c: '#9fdcf5',
    n: '#a8673a', N: '#5c3317', t: '#e8bf86', T: '#c99a5e', s: '#a3a9b0', S: '#5d636b', l: '#dde1e6', v: '#8d5bd1', V: '#5a3596',
    e: '#7ed957', a: '#e8d24a', u: '#f4e7c3',
  };
  P.PAL = PAL;

  /* ---------- ikon (string grid) ---------- */
  const I = {
    coin: ['..kkkkkk..', '.kyyyyyyk.', 'kyymyyyyYk', 'kymyYYyyYk', 'kyyyYyyyYk', 'kyyyYyyyYk', 'kyyyYYyyYk', 'kYyyyyyYYk', '.kYYYYYYk.', '..kkkkkk..'],
    heart: ['.kk...kk.', 'krrk.krrk', 'krwrkrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'],
    heart0: ['.kk...kk.', 'kSSk.kSSk', 'kSSSkSSSk', 'kSSSSSSSk', '.kSSSSSk.', '..kSSSk..', '...kSk...', '....k....'],
    star: ['....k....', '...kyk...', 'kkkyyykkk', 'kyyyyyyyk', '.kyyyyyk.', '..kyyyk..', '.kyykyyk.', '.kyk.kyk.', '.kk...kk.'],
    star0: ['....k....', '...kSk...', 'kkkSSSkkk', 'kSSSSSSSk', '.kSSSSSk.', '..kSSSk..', '.kSSkSSk.', '.kSk.kSk.', '.kk...kk.'],
    house: ['....kk....', '...krrk...', '..krrrrk..', '.krrrrrrk.', 'krrrrrrrrk', '.kttttttk.', '.ktbbtnnk.', '.ktbbtnnk.', '.kttttnnk.', '.kkkkkkkk.'],
    people: ['.kkk......', 'ktttk.kkk.', 'ktttkktttk', '.kkk.ktttk', 'kbbbk.kkk.', 'kbbbbkgggk', 'kbbbbkgggk', 'kbbbbkgggk', '.kkkkkkkkk'],
    hammer: ['..kkkk....', '.kllllk...', 'klllllsk..', 'kSSSSSkk..', '.kkkNNk...', '....kNNk..', '.....kNNk.', '......kNNk', '.......kNk', '........k.'],
    wrench: ['.kk...kk..', 'kssk.kssk.', 'kslsksslk.', '.kslllsk..', '..kslsk...', '..kslk....', '.kslk.....', 'kslk......', 'ksk.......', '.k........'],
    chart: ['k.........', 'k......kk.', 'k.....kggk', 'k...kkkggk', 'k..kbbkggk', 'kkkkbbkggk', 'krrkbbkggk', 'krrkbbkggk', 'kkkkkkkkkk'],
    map: ['kkkkkkkkkk', 'keeekcckek', 'kekekcckek', 'keeekcrkek', 'kekkkcckek', 'kekekkckek', 'keeerkckek', 'keeekcckek', 'kkkkkkkkkk'],
    scroll: ['.kkkkkkk..', 'kuuuuuuuk.', '.kuNNNNuk.', '.kuuuuuuk.', '.kuNNNuuk.', '.kuuuuuuk.', '.kuNNNNuk.', '.kuuuuuuk.', 'kuuuuuuuk.', '.kkkkkkk..'],
    menu: ['kkkkkkkkkk', 'kuuuuuuuuk', 'kkkkkkkkkk', '..........', 'kkkkkkkkkk', 'kuuuuuuuuk', 'kkkkkkkkkk', '..........', 'kkkkkkkkkk', 'kuuuuuuuuk', 'kkkkkkkkkk'],
    sun: ['.....o.....', '.o...o...o.', '..o.kkk.o..', '...kyyyk...', '..kyymyyk..', 'ookyyyyykoo', '..kyyyyyk..', '...kyyyk...', '..o.kkk.o..', '.o...o...o.', '.....o.....'],
    cloud: ['...kkk.....', '..kwwwk....', '.kwwwwwkk..', 'kwwwwwwwwk.', 'kwwwwwwwwwk', 'kllwwwwwllk', '.kkkkkkkkk.'],
    rain: ['...kkk.....', '..klllk....', '.klllllkk..', 'klllllllk..', 'klllllllllk', 'kssllllsslk', '.kkkkkkkkk.', '..b..b..b..', '.b..b..b...', '..b..b..b..'],
    storm: ['...kkk.....', '..kSSSk....', '.kSSSSSkk..', 'kSSSSSSSSk.', 'kSSSSSSSSSk', 'kSSSSSSSSSk', '.kkkkykkkk.', '....yy.....', '...yy..b...', '..y...b....'],
    moon: ['..kkkk...', '.kmmmk...', 'kmmmk....', 'kmmk.....', 'kmmk.....', 'kmmmk....', '.kmmmkkk.', '.kmmmmmk.', '..kkkkk..'],
    gift: ['..kk.kk...', '.krrkrrk..', '..kkrkk...', 'kkkkrkkkk.', 'kbbbrbbbk.', 'kkkkrkkkk.', '.kbbrbbk..', '.kbbrbbk..', '.kbbrbbk..', '.kkkkkkk..'],
    chat: ['.kkkkkkkk.', 'kwwwwwwwwk', 'kwwwwwwwwk', 'kwSwwSwwSk', 'kwwwwwwwwk', '.kkwkkkkk.', '..kk......'],
    cross: ['kk....kk', 'krk..krk', '.krkkrk.', '..krrk..', '..krrk..', '.krkkrk.', 'krk..krk', 'kk....kk'],
    check: ['.......kk', '......kgk', '.....kgk.', 'kk..kgk..', 'kgkkgk...', '.kggk....', '..kk.....'],
    lock: ['..kkkk..', '.ks..sk.', '.ks..sk.', 'kkkkkkkk', 'kyyyyyyk', 'kyyKKyyk', 'kyyKKyyk', 'kYYYYYYk', 'kkkkkkkk'],
    warn: ['....kk....', '...kyyk...', '...kyyk...', '..kyKKyk..', '..kyKKyk..', '.kyyKKyyk.', '.kyyyyyyk.', 'kyyyKKyyyk', 'kyyyyyyyyk', 'kkkkkkkkkk'],
    info: ['..kkkk..', '.kbbbbk.', 'kbbwwbbk', 'kbbbbbbk', 'kbbwwbbk', 'kbbwwbbk', '.kbwwbk.', '..kkkk..'],
    clock: ['..kkkk..', '.kmmmmk.', 'kmmkmmmk', 'kmmkmmmk', 'kmmkkkmk', 'kmmmmmmk', '.kmmmmk.', '..kkkk..'],
    door: ['.kkkkkk.', 'knnnnnnk', 'knNNNNnk', 'knNnnNnk', 'knnnnnyk', 'knNNNNnk', 'knNnnNnk', 'knnnnnnk', 'kkkkkkkk'],
    key: ['.kkk......', 'kyyyk.....', 'kykyk.....', 'kyyykkkkk.', '.kkkyyyyyk', '....kkkyk.', '......kk..'],
    cake: ['...r.r....', '...k.k....', '..kpkpk...', '.kmmmmmk..', 'kppppppk..', 'kmmmmmmmk.', 'knnnnnnnk.', 'kkkkkkkkk.'],
    cap: ['....kk....', '..kkKKkk..', 'kkKKKKKKkk', '.kkKKKKkk.', '..kKKKKk.y', '..kkkkkk.y', '.........y'],
    tag: ['....kkkk', '...kyyyk', '..kyyyyk', '.kyyyykk', 'kyyykyk.', 'kyyyyk..', '.kyyk...', '..kk....'],
    broom: ['.......kk', '......knk', '.....knk.', '....knk..', '..kkkk...', '.kyyyyk..', 'kyyyyyk..', 'kYyYyk...', 'kkkkk....'],
    // upgrade
    bed: ['..........', 'kk........', 'kwk.......', 'kwwkkkkkkk', 'kwwkppppppk', 'kkkkkkkkkk', 'knnnnnnnnk', 'kk......kk'],
    desk: ['kkkkkkkkkk', 'knnnnnnnnk', 'kkkkkkkkkk', 'kNk.kNNNNk', 'kNk.kNkkNk', 'kNk.kNNNNk', 'kNk.kNkkNk', 'kkk.kkkkkk'],
    ac: ['kkkkkkkkkk', 'kllllllllk', 'klllllllgk', 'kssssssssk', 'kSkSkSkSkk', 'kkkkkkkkkk', '.c..c..c..', '..c..c..c.'],
    shower: ['..kkkk....', '.kssssk...', '.k....sk..', '......sk..', '.....kssk.', '....kllllk', '.....c.c..', '....c.c.c.', '.....c.c..'],
    heater: ['.kkkkkk.', 'klllllk.', 'klrrrlk.', 'klrwrlk.', 'klrrrlk.', 'klllllk.', 'kkkkkkk.', '.k..k...'],
    plant: ['..g..g...', '.gGg.gGg.', '..gGgGg..', '...gGg...', '.kkkkkkk.', '.koooook.', '..kooOk..', '..kkkkk..'],
    fridge: ['kkkkkkk', 'klllllk', 'kllllsk', 'kkkkkkk', 'klllllk', 'kllllsk', 'klllllk', 'kkkkkkk'],
    tv: ['kkkkkkkkkk', 'kBBBBBBBBk', 'kBcBBBBBBk', 'kBBBBBBBBk', 'kBBBBBBBBk', 'kkkkkkkkkk', '...kkkk...'],
    // fasilitas
    wifi: ['..kkkkk...', '.k.....k..', 'k..kkk..k.', '..k...k...', '....k.....', '...kbk....', '....k.....'],
    motor: ['....kk....', '...kRk....', '.kkkrrkk..', 'krrrrrrrk.', '.kk...kk..', 'kSSk.kSSk.', 'kSlk.kSlk.', '.kk...kk..'],
    pan: ['..kkkkk....', '.kSSSSSk...', 'kSssssSkkkk', 'kSssssSknnk', '.kSSSSSkkkk', '..kkkkk....'],
    washer: ['kkkkkkkk', 'klllllyk', 'kkkkkkkk', 'kl.kk.lk', 'klkcckl.', 'klkcckl.', 'kl.kk.lk', 'kkkkkkkk'],
    camera: ['kkkkkkk...', 'ksssssskk.', 'ksKKsssKk.', 'ksKbKssskk', 'ksKKssssk.', 'kkkkkkkk..', '..kk......', '..kk......'],
    stall: ['kkkkkkkkkk', 'krwrwrwrwk', 'kkkkkkkkkk', '.kn....nk.', '.kn....nk.', 'kkkkkkkkkk', 'kttttttttk', 'kkkkkkkkkk'],
    tree: ['..kkkk...', '.kggggk..', 'kgggGggk.', 'kgGgggGk.', 'kggggggk.', '.kkGGkk..', '...kNk...', '...kNk...', '..kkkkk..'],
    dome: ['....y....', '...kkk...', '..kgggk..', '.kgggggk.', '.kkkkkkk.', '.kmmmmmk.', '.kmmnmmk.', '.kmmnmmk.', 'kkkkkkkkk'],
    car: ['...kkkk....', '..kbccbk...', '.kbbbbbbkk.', 'kbbbbbbbbbk', 'kkkkkkkkkkk', '.kSk...kSk.', '..k.....k..'],
    dumbbell: ['kk......kk', 'kSk....kSk', 'kSkkkkkkSk', 'kSkSSSSkSk', 'kSkkkkkkSk', 'kSk....kSk', 'kk......kk'],
    // hadiah
    gorengan: ['..kkkk....', '.kyyYyk...', 'kyYyyyYk..', 'kyyyYyyykk', '.kYyyyYyyk', '..kkyyyYk.', '....kkkk..'],
    esteh: ['.kkkkkk.', '.kwwwwk.', '.kowcok.', '.kooook.', '.kOooOk.', '.koooOk.', '..kooOk.', '..kkkkk.'],
    kopi: ['..k.....', '.kkkkkk.', '.kllllk.', '.kTnnTk.', '.knnTnk.', '.kTTnTk.', '..kTTk..', '..kkkk..'],
    nasi: ['..kgk.....', '.kgGgkk...', 'kgwwwrgk..', 'kgwwrrwgk.', 'kgwwwwgk..', '.kgggGgk..', '..kkkkk...'],
    kuecubit: ['..kkkk..', '.kyyyYk.', 'kyNyNyYk', 'kyyNyyYk', 'kYyyyYYk', '.kkkkkk.'],
    martabak: ['kkkkkkkkk.', 'kYYYYYYYk.', 'kNyNyNyNk.', 'kyyyyyyyk.', 'kNyNyNyNk.', 'kYYYYYYYk.', 'kkkkkkkkk.'],
    belimbing: ['....k.....', '...kak....', 'kkkkaakkkk', 'kaaeaaeaak', '.kaaeeaak.', '..kaaaak..', '.kaakkaak.', '.kak..kak.', '.kk....kk.'],
    book: ['kkkkkkkk.', 'kbbbbbbkk', 'kbmmmmbkk', 'kbbbbbbkk', 'kbmmmbbkk', 'kbbbbbbkk', 'kkkkkkkkk', '.kuuuuuuk', '.kkkkkkkk'],
    // misc
    play: ['k.....', 'kkk...', 'kmmk..', 'kmmmkk', 'kmmk..', 'kkk...', 'k.....'],
    pause: ['kkk.kkk', 'kmk.kmk', 'kmk.kmk', 'kmk.kmk', 'kmk.kmk', 'kkk.kkk'],
    ffwd: ['k...k....', 'kk..kk...', 'kmk.kmk..', 'kmmkkmmk.', 'kmk.kmk..', 'kk..kk...', 'k...k....'],
    bolt: ['....kkk', '...kyyk', '..kyyk.', '.kyyykk', 'kkkyyyk', '..kyyk.', '..kyk..', '.kk....'],
    plus: ['..kkk..', '..kgk..', 'kkkgkkk', 'kgggggk', 'kkkgkkk', '..kgk..', '..kkk..'],
    minus: ['.......', '.......', 'kkkkkkk', 'krrrrrk', 'kkkkkkk', '.......', '.......'],
    save: ['kkkkkkkk.', 'kbsssskbk', 'kbsssskbk', 'kbbbbbbbk', 'kbmmmmmbk', 'kbmmmmmbk', 'kkkkkkkkk'],
    fly: ['..k...k..', '.kck.kck.', '..kkKkk..', '...KKK...', '...kKk...'],
    zzz: ['kkkk.....', '..k......', '.k.......', 'kkkk.kkk.', '.......k.', '......k..', '.....kkk.'],
    flask: ['..kkk...', '..kmk...', '..kmk...', '.kmmmk..', 'kmvvvmk.', 'kvvvvvk.', 'kkkkkkk.'],
    pin: ['.kkkk.', 'krrrrk', 'krwwrk', 'krrrrk', '.krrk.', '..kk..'],
    bag: ['..kkkk..', '.k....k.', 'kkkkkkkk', 'kttttttk', 'kttyyttk', 'kttttttk', 'kkkkkkkk'],
    flag: ['kk......', 'krrrrrrk', 'krrrrrrk', 'kwwwwwwk', 'kwwwwwwk', 'kkkkkkkk', 'k.......', 'k.......', 'k.......'],
    calendar: ['.k....k..', 'kkkkkkkkk', 'krrrrrrrk', 'kkkkkkkkk', 'kmkmkmkmk', 'kkkkkkkkk', 'kmkmkrkmk', 'kkkkkkkkk', 'kmkmkmkmk', 'kkkkkkkkk'],
    smile: ['..kkkk..', '.kyyyyk.', 'kykyykyk', 'kyyyyyyk', 'kykyykyk', 'kyykkyyk', '.kyyyyk.', '..kkkk..'],
    meh: ['..kkkk..', '.kyyyyk.', 'kykyykyk', 'kyyyyyyk', 'kyyyyyyk', 'kykkkkyk', '.kyyyyk.', '..kkkk..'],
    sad: ['..kkkk..', '.kooook.', 'kokookok', 'kooooook', 'kooooook', 'kookkook', 'kokookok', '.kkkkkk.'],
    train: ['.kkkkkkkk.', 'kwwwwwwwwk', 'kwbbwbbwwk', 'kwbbwbbwwk', 'krrrrrrrrk', 'kwwwwwwwwk', 'kkSkkkkSkk', '..k....k..'],
  };
  P.ICONS = I;

  const cache = new Map();
  function gridCanvas(rows, map) {
    const h = rows.length, w = Math.max(...rows.map(r => r.length));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    rows.forEach((row, yy) => { for (let xx = 0; xx < row.length; xx++) { const ch = row[xx]; const col = map[ch]; if (col) { x.fillStyle = col; x.fillRect(xx, yy, 1, 1); } } });
    return c;
  }
  P.iconCanvas = name => {
    const k = 'i:' + name;
    if (!cache.has(k)) cache.set(k, gridCanvas(I[name] || I.info, PAL));
    return cache.get(k);
  };
  P.iconURL = name => {
    const k = 'u:' + name;
    if (!cache.has(k)) cache.set(k, P.iconCanvas(name).toDataURL());
    return cache.get(k);
  };
  /** <img> ikon. size = tinggi CSS dalam px (dibulatkan ke kelipatan ukuran asli agar tajam) */
  // Ukuran dihitung di piksel LAYAR: tiap piksel ikon = s piksel layar (bulat) → tajam di DPR 1, 1,25, 2, dst.
  const dims = (w, h, size) => { const dpr = window.devicePixelRatio || 1, s = Math.max(1, Math.round(size * dpr / h)); return [w * s / dpr, h * s / dpr]; };
  P.icon = (name, size = 20, cls = '') => {
    const c = P.iconCanvas(name), [w, h] = dims(c.width, c.height, size);
    return `<img class="pi ${cls}" src="${P.iconURL(name)}" style="width:${w}px;height:${h}px" alt="" draggable="false">`;
  };

  /* =========================================================
     KARAKTER CHIBI 12×18
     ========================================================= */
  const HEADS = {
    short: ['...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KHHHHHHHHK.', '.KHSSSSSSHK.', '.KSSSSSSSSK.', '.KSSESSESSK.', '.KSSSSSSSSK.', '..KsSSSSsK..', '...KKKKKK...'],
    spiky: ['..KK.KK.KK..', '.KHHKHHKHHK.', '.KHHHHHHHHK.', '.KHHHHHHHHK.', '.KHSSSSSSHK.', '.KSSSSSSSSK.', '.KSSESSESSK.', '.KSSSSSSSSK.', '..KsSSSSsK..', '...KKKKKK...'],
    long: ['...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KHHHHHHHHK.', '.KHhSSSShHK.', '.KHSSSSSSHK.', '.KHSESSESHK.', '.KHSSSSSSHK.', '.KHsSSSSsHK.', '.KHHKKKKHHK.'],
    bob: ['...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KHHHHHHHHK.', '.KHhSSSShHK.', '.KHSSSSSSHK.', '.KHSESSESHK.', '.KHSSSSSSHK.', '.KHsSSSSsHK.', '..KKKKKKKK..'],
    hijab: ['...KKKKKK...', '..KHHHHHHK..', '.KHHHHHHHHK.', '.KHHhhhhHHK.', '.KHhSSSShHK.', '.KHSSSSSSHK.', '.KHSESSESHK.', '.KHSSSSSSHK.', '.KHhsSSshHK.', '.KHHHHHHHHK.'],
    peci: ['..KKKKKKKK..', '..KCCCCCCK..', '.KCCCCCCCCK.', '.KKKKKKKKKK.', '.KHSSSSSSHK.', '.KSSSSSSSSK.', '.KSSESSESSK.', '.KSSSSSSSSK.', '..KsSSSSsK..', '...KKKKKK...'],
    helmet: ['...KKKKKK...', '..KCCCCCCK..', '.KCCwCCCCCK.', 'KCCCCCCCCCCK', '.KHSSSSSSHK.', '.KSSSSSSSSK.', '.KSSESSESSK.', '.KSSSSSSSSK.', '..KsSSSSsK..', '...KKKKKK...'],
  };
  const BODY = ['..KKTTTTKK..', '.KTTTTTTTTK.', 'KTTTTTTTTTTK', 'KSTtTTTTtTSK', '.KKPPPPPPKK.', '..KPPPPPPK..', '..KPPKKPPK..', '..KFFKKFFK..'];
  const LEGS_B = ['...KPPPPK...', '...KFFFFK...'];

  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r * f); g = Math.round(g * f); b = Math.round(b * f);
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  };
  P.shade = shade;

  function charRows(L, frame) {
    const style = HEADS[L.style] ? L.style : 'short';
    const head = HEADS[style].map(r => r.split(''));
    const body = BODY.map(r => r.split(''));
    if (frame === 1) { body[6] = LEGS_B[0].split(''); body[7] = LEGS_B[1].split(''); }
    if (style === 'long') { body[0] = '.KHKTTTTKHK.'.split(''); body[1] = '.KHTTTTTTHK.'.split(''); }
    if (style === 'hijab') { body[0] = '.KHHHHHHHHK.'.split(''); body[1] = '.KHHTTTTHHK.'.split(''); }
    if (L.glasses) { [3, 5, 6, 8].forEach(c => { head[6][c] = 'G'; }); }
    if (L.mustache) { head[7] = head[7].map((ch, i) => (i >= 4 && i <= 7 ? 'K' : ch)); }
    if (L.jacket) { body[1][5] = 'W'; body[1][6] = 'W'; body[2][5] = 'W'; body[2][6] = 'W'; }
    if (L.tie) { body[1][5] = 'R'; body[1][6] = 'R'; body[2][5] = 'R'; body[2][6] = 'R'; body[0][5] = 'W'; body[0][6] = 'W'; }
    if (L.batik) { body[1][3] = 'b'; body[1][8] = 'b'; body[2][4] = 'b'; body[2][7] = 'b'; body[3][5] = 'b'; }
    return head.concat(body);
  }
  function charMap(L) {
    return {
      K: '#2b1d18', E: '#2b1d18', G: '#2b1d18', W: '#ffffff', R: '#c0392b',
      H: L.hair, h: shade(L.hair, 0.78), S: L.skin, s: shade(L.skin, 0.86),
      T: L.shirt, t: shade(L.shirt, 0.8), P: L.pants, F: L.shoes || '#3a2a22', C: L.hat || '#1d1d22',
      b: shade(L.shirt, 0.65),
    };
  }
  const lookKey = L => [L.style, L.skin, L.hair, L.shirt, L.pants, L.shoes, L.hat, L.glasses ? 1 : 0, L.mustache ? 1 : 0, L.jacket ? 1 : 0, L.tie ? 1 : 0, L.batik ? 1 : 0].join('|');
  P.charCanvas = (L, frame = 0) => {
    const k = 'c:' + lookKey(L) + ':' + frame;
    if (!cache.has(k)) cache.set(k, gridCanvas(charRows(L, frame), charMap(L)));
    return cache.get(k);
  };
  /** kepala saja (10 baris pertama) untuk tampilan jendela */
  P.headCanvas = L => {
    const k = 'h:' + lookKey(L);
    if (!cache.has(k)) { const rows = charRows(L, 0).slice(0, 12); cache.set(k, gridCanvas(rows, charMap(L))); }
    return cache.get(k);
  };
  P.avatarURL = L => {
    const k = 'a:' + lookKey(L);
    if (!cache.has(k)) cache.set(k, P.charCanvas(L, 0).toDataURL());
    return cache.get(k);
  };
  P.avatar = (L, scale = 3, cls = '') => { const [w, h] = dims(12, 18, 18 * scale); return `<img class="pi avatar-img ${cls}" src="${P.avatarURL(L)}" style="width:${w}px;height:${h}px" alt="" draggable="false">`; };
})();
