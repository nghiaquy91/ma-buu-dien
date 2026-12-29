'use strict';
/* Tra mã bưu điện Nhật — phần xử lý. Dữ liệu: du-lieu.json (đóng gói từ bộ KEN_ALL của Bưu điện Nhật). */

/* ---------- Chữ kana → chữ Latin ---------- */
const BANG = {ア:'a',イ:'i',ウ:'u',エ:'e',オ:'o',カ:'ka',キ:'ki',ク:'ku',ケ:'ke',コ:'ko',サ:'sa',シ:'shi',ス:'su',セ:'se',ソ:'so',
  タ:'ta',チ:'chi',ツ:'tsu',テ:'te',ト:'to',ナ:'na',ニ:'ni',ヌ:'nu',ネ:'ne',ノ:'no',ハ:'ha',ヒ:'hi',フ:'fu',ヘ:'he',ホ:'ho',
  マ:'ma',ミ:'mi',ム:'mu',メ:'me',モ:'mo',ヤ:'ya',ユ:'yu',ヨ:'yo',ラ:'ra',リ:'ri',ル:'ru',レ:'re',ロ:'ro',ワ:'wa',ヰ:'i',ヱ:'e',ヲ:'o',ン:'n',
  ガ:'ga',ギ:'gi',グ:'gu',ゲ:'ge',ゴ:'go',ザ:'za',ジ:'ji',ズ:'zu',ゼ:'ze',ゾ:'zo',ダ:'da',ヂ:'ji',ヅ:'zu',デ:'de',ド:'do',
  バ:'ba',ビ:'bi',ブ:'bu',ベ:'be',ボ:'bo',パ:'pa',ピ:'pi',プ:'pu',ペ:'pe',ポ:'po',ヴ:'vu',ヶ:'ke',ヵ:'ka'};
const NHO = {ャ:'ya',ュ:'yu',ョ:'yo',ァ:'a',ィ:'i',ゥ:'u',ェ:'e',ォ:'o'};

function amTiet(kana) {
  const ra = [];
  let gapDoi = false;
  for (const c of kana) {
    if (c === 'ッ') { gapDoi = true; continue; }
    if (c === 'ー') continue;
    if (NHO[c] && ra.length) {
      const t = ra[ra.length - 1], v = NHO[c];
      if ('ャュョ'.includes(c) && t.endsWith('i')) {
        const goc = t.slice(0, -1);
        ra[ra.length - 1] = /(sh|ch|j)$/.test(goc) ? goc + v.slice(1) : goc + v;
      } else if (/[aiueo]$/.test(t) && t.length > 1) ra[ra.length - 1] = t.slice(0, -1) + v;
      else ra.push(v);
      continue;
    }
    let r = BANG[c];
    if (r === undefined) { ra.push(c); gapDoi = false; continue; }
    if (gapDoi) { r = (r.startsWith('ch') ? 't' : r[0]) + r; gapDoi = false; }
    ra.push(r);
  }
  return ra;
}
/* Latin đầy đủ từng âm (dùng làm khoá tìm kiếm) */
const latinTho = kana => amTiet(kana).join('');
/* Latin để hiển thị: gộp âm dài kiểu quen mắt (Koriyama, Osaka, Chuo) */
const GIU_OU = /[内上浦梅牛馬宇鵜瓜後海臼歌打氏漆卯魚売畝裏占潮渦薄丑兎嬉]/;
const GIU_OO = /[尾緒雄男岡沖奥帯親鬼折落音表面重荻乙恩温桶長押小御織]/;
/* Có chữ Hán đi kèm thì dè dặt: gặp chữ có thể đọc tách (内 uchi, 岡 oka…) thì không gộp, để khỏi ra tên sai */
function latinDep(kana, kanji = '') {
  const a = amTiet(kana), ra = [], giuOU = GIU_OU.test(kanji), giuOO = GIU_OO.test(kanji);
  const daiDau = kanji.startsWith('大') && kana.startsWith('オオ');
  for (let i = 0; i < a.length; i++) {
    const t = a[i], truoc = ra[ra.length - 1] || '', sau = a[i + 1];
    if (t === 'u' && /u$/.test(truoc) && truoc !== 'u') continue;
    if (t === 'u' && /o$/.test(truoc) && !giuOU && !(sau && /^[aiueo]$/.test(sau))) continue;
    if (t === 'o' && /o$/.test(truoc) && ((i === 1 && daiDau) || (!giuOO && sau !== undefined))) continue;
    ra.push(t);
  }
  return ra.join('');
}
const hoa = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const sangKata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));

/* Đưa chữ Latin về một dạng chung để khách gõ kiểu nào cũng tìm ra */
function khoa(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '')
    .replace(/tch/g, 'ch').replace(/shi/g, 'si').replace(/sh/g, 'sy').replace(/chi/g, 'ti').replace(/ch/g, 'ty')
    .replace(/tsu/g, 'tu').replace(/fu/g, 'hu').replace(/ji/g, 'zi').replace(/jy/g, 'zy').replace(/j/g, 'zy')
    .replace(/m(?=[bpm])/g, 'n').replace(/o[ou]+/g, 'o').replace(/([a-z])\1+/g, '$1');
}
const chuanNhat = s => s.normalize('NFKC').replace(/[ヶｹ]/g, 'ケ').replace(/[ヵ]/g, 'カ');

/* ---------- Tên tỉnh, loại đơn vị ---------- */
const TINH_LATIN = ['Hokkaido','Aomori','Iwate','Miyagi','Akita','Yamagata','Fukushima','Ibaraki','Tochigi','Gunma','Saitama','Chiba','Tokyo','Kanagawa','Niigata','Toyama','Ishikawa','Fukui','Yamanashi','Nagano','Gifu','Shizuoka','Aichi','Mie','Shiga','Kyoto','Osaka','Hyogo','Nara','Wakayama','Tottori','Shimane','Okayama','Hiroshima','Yamaguchi','Tokushima','Kagawa','Ehime','Kochi','Fukuoka','Saga','Nagasaki','Kumamoto','Oita','Miyazaki','Kagoshima','Okinawa'];
const TP_LON = {札幌:'サッポロ',仙台:'センダイ',さいたま:'サイタマ',千葉:'チバ',横浜:'ヨコハマ',川崎:'カワサキ',相模原:'サガミハラ',新潟:'ニイガタ',静岡:'シズオカ',浜松:'ハママツ',名古屋:'ナゴヤ',京都:'キョウト',大阪:'オオサカ',堺:'サカイ',神戸:'コウベ',岡山:'オカヤマ',広島:'ヒロシマ',北九州:'キタキュウシュウ',福岡:'フクオカ',熊本:'クマモト'};
const LOAI = {
  vi: {県:n => 'tỉnh ' + n, 都:n => n, 道:n => n, 府:n => 'phủ ' + n, 市:n => 'thành phố ' + n, 区:n => 'quận ' + n, 郡:n => 'huyện ' + n, 町:n => 'thị trấn ' + n, 村:n => 'làng ' + n},
  en: {県:n => n + ' Prefecture', 都:n => n, 道:n => n, 府:n => n + ' Prefecture', 市:n => n + ' City', 区:n => n + ' Ward', 郡:n => n + ' District', 町:n => n + ' Town', 村:n => n + ' Village'},
};
const DUOI_KANA = {市:['シ'], 区:['ク'], 町:['チョウ', 'マチ'], 村:['ムラ', 'ソン']};

function tachDuoi(kanji, kana) {
  const loai = kanji.slice(-1), ds = DUOI_KANA[loai];
  if (ds) for (const d of ds) if (kana.endsWith(d) && kana.length > d.length) return [{ten: kana.slice(0, -d.length), loai, han: kanji.slice(0, -1)}];
  return [{ten: kana, loai: '', han: kanji}];
}
/* Tách "札幌市中央区" / "安達郡大玉村" thành từng phần có loại */
function phanThanhPho(kanji, kana) {
  for (const n in TP_LON) {
    const k = TP_LON[n];
    if (kanji.startsWith(n + '市') && kanji.length > n.length + 1 && kana.startsWith(k + 'シ'))
      return [{ten: k, loai: '市'}, ...tachDuoi(kanji.slice(n.length + 1), kana.slice(k.length + 1))];
  }
  const g = kanji.indexOf('郡'), gk = kana.indexOf('グン', 1);
  if (g > 0 && gk > 0 && /[町村]$/.test(kanji))
    return [{ten: kana.slice(0, gk), loai: '郡', han: kanji.slice(0, g)}, ...tachDuoi(kanji.slice(g + 1), kana.slice(gk + 2))];
  return tachDuoi(kanji, kana);
}
function dichKhu(kanji, kana) {
  if (!kana) return '';
  let duoi = '';
  if (kanji.endsWith('町')) {
    if (kana.endsWith('マチ') && kana.length > 2) { duoi = '-machi'; kana = kana.slice(0, -2); }
    else if (kana.endsWith('チョウ') && kana.length > 3) { duoi = '-cho'; kana = kana.slice(0, -3); }
  }
  return hoa(latinDep(kana, kanji)).replace(/(\d+)chome/g, ' $1-chome').replace(/(\d+)kai$/, ' $1F') + duoi;
}

/* ---------- Dữ liệu ---------- */
const DL = {san: false, ngay: '', tinh: [], tp: [], ma: [], ci: null, khu: [], kana: [], ghiChu: [], theoTp: [], tenTp: []};

function napDuLieu(d) {
  DL.ngay = d.ngay; DL.tinh = d.tinh; DL.tp = d.tp;
  const dong = d.khu.split('\n'), n = dong.length;
  DL.ma = new Array(n); DL.ci = new Uint16Array(n); DL.khu = new Array(n); DL.kana = new Array(n); DL.ghiChu = new Array(n);
  DL.theoTp = d.tp.map(() => []);
  for (let i = 0; i < n; i++) {
    const p = dong[i].split('\t');
    DL.ma[i] = p[0]; DL.ci[i] = +p[1]; DL.khu[i] = p[2]; DL.kana[i] = p[3]; DL.ghiChu[i] = p[4] || '';
    DL.theoTp[+p[1]].push(i);
  }
  /* tên thành phố để dò đầu chuỗi: tên đầy đủ, và tên bỏ phần 郡 (khách hay bỏ) */
  DL.tenTp = [];
  d.tp.forEach((t, ci) => {
    const ten = chuanNhat(t[1]);
    DL.tenTp.push({ten, ci});
    const g = ten.indexOf('郡');
    if (g > 0 && /[町村]$/.test(ten)) DL.tenTp.push({ten: ten.slice(g + 1), ci});
  });
  DL.tenTp.sort((a, b) => b.ten.length - a.ten.length);
  DL.tpJ = d.tp.map(t => chuanNhat(d.tinh[t[0]][0] + t[1]) + '|' + d.tinh[t[0]][1] + t[2]);
  DL.tpL = d.tp.map(t => {
    const tn = d.tinh[t[0]][0], duoi = {県: 'ken', 都: 'to', 府: 'fu', 道: ''}[tn.slice(-1)];
    return khoa(TINH_LATIN[t[0]] + duoi) + khoa(latinTho(t[2]));
  });
  DL.khuJ = null; DL.khuL = null;
  DL.san = true;
}
function chuanBiTim() {
  if (DL.khuJ) return;
  const n = DL.ma.length;
  DL.khuJ = new Array(n); DL.khuL = new Array(n);
  for (let i = 0; i < n; i++) {
    DL.khuJ[i] = chuanNhat(DL.khu[i]) + '|' + DL.kana[i];
    DL.khuL[i] = khoa(latinTho(DL.kana[i]));
  }
}

const dinhMa = m => m.slice(0, 3) + '-' + m.slice(3);
const diaChi = i => DL.tinh[DL.tp[DL.ci[i]][0]][0] + DL.tp[DL.ci[i]][1] + DL.khu[i];
const docKana = i => DL.tinh[DL.tp[DL.ci[i]][0]][1] + ' ' + DL.tp[DL.ci[i]][2] + (DL.kana[i] ? ' ' + DL.kana[i] : '');
function dichDong(i, ngu) {
  const t = DL.tp[DL.ci[i]], L = LOAI[ngu], tn = DL.tinh[t[0]][0];
  const ra = [L[tn.slice(-1)](TINH_LATIN[t[0]])];
  for (const p of phanThanhPho(t[1], t[2])) { const n = hoa(latinDep(p.ten, p.han || '')); ra.push(L[p.loai] ? L[p.loai](n) : n); }
  if (DL.khu[i]) ra.push(dichKhu(DL.khu[i], DL.kana[i]));
  return ra.join(', ');
}

/* ---------- Mã → địa chỉ ---------- */
function locSo(s) { return s.normalize('NFKC').replace(/\D/g, ''); }
function timTheoMa(so, toiDa = 30) {
  if (so.length < 3) return {ds: [], tong: 0};
  so = so.slice(0, 7);
  let a = 0, b = DL.ma.length;
  while (a < b) { const m = (a + b) >> 1; if (DL.ma[m] < so) a = m + 1; else b = m; }
  const ds = []; let tong = 0;
  for (let i = a; i < DL.ma.length && DL.ma[i].startsWith(so); i++) { if (ds.length < toiDa) ds.push(i); tong++; }
  return {ds, tong};
}

/* ---------- Đọc một dòng địa chỉ Nhật ---------- */
function docDiaChi(dong) {
  let s = chuanNhat(dong).trim(), ma = '';
  const m = s.match(/^〒?\s*(\d{3})\s*[-ー−‐–—―]?\s*(\d{4})(?!\d)/) || s.match(/〒\s*(\d{3})\s*[-ー−‐–—―]?\s*(\d{4})(?!\d)/);
  if (m) { ma = m[1] + m[2]; s = (s.slice(0, m.index) + s.slice(m.index + m[0].length)).trim(); }
  s = s.replace(/^[\s,、]+/, '');
  const kq = {ma, tinh: -1, ci: -1, dong: [], khu: '', con: s, coNhat: /[぀-ヿ㐀-鿿]/.test(s)};
  if (!kq.coNhat) return kq;
  let r = s.replace(/\s+/g, m0 => /^[぀-ヿ㐀-鿿]/.test(s[0]) ? ' ' : m0);
  const ti = DL.tinh.findIndex(t => r.startsWith(t[0]));
  if (ti >= 0) { kq.tinh = ti; r = r.slice(DL.tinh[ti][0].length).trimStart(); }
  /* thành phố: lấy tên dài nhất khớp đầu chuỗi */
  let ung = [], dai = 0;
  for (const t of DL.tenTp) {
    if (t.ten.length < dai) break;
    if (ti >= 0 && DL.tp[t.ci][0] !== ti) continue;
    if (r.startsWith(t.ten)) { dai = t.ten.length; ung.push(t.ci); }
  }
  const doKhu = (ci, rr) => {
    rr = rr.replace(/^(大字|字)/, '');
    let tot = [], d = 0, gan = 0;
    for (const i of DL.theoTp[ci]) {
      const k = chuanNhat(DL.khu[i]);
      if (!k) continue;
      if (!d) { let c = 0; while (c < k.length && k[c] === rr[c]) c++; if (c > gan) gan = c; }
      if (k.length < d || !rr.startsWith(k)) continue;
      if (k.length > d) { d = k.length; tot = []; }
      tot.push(i);
    }
    return {tot, d, gan: d || gan, boChu: rr};
  };
  if (!ung.length && ma) {  /* không nhận ra thành phố nhưng có mã: dựa theo mã */
    const theoMa = timTheoMa(ma).ds;
    const hop = theoMa.find(i => DL.khu[i] && r.includes(chuanNhat(DL.khu[i]))) ?? theoMa[0];
    if (hop !== undefined && r.includes(chuanNhat(DL.tp[DL.ci[hop]][1]))) {
      const ten = chuanNhat(DL.tp[DL.ci[hop]][1]);
      r = r.slice(r.indexOf(ten)); ung = [DL.ci[hop]]; dai = ten.length;
    }
  }
  if (!ung.length) { kq.con = r; return kq; }
  const sau = r.slice(dai).trimStart();
  let chon = ung[0], khop = doKhu(chon, sau);
  for (const ci of ung.slice(1)) { const k = doKhu(ci, sau); if (k.d > khop.d || (k.d === khop.d && k.gan > khop.gan)) { chon = ci; khop = k; } }
  if (ma && ung.length > 1) { const c = ung.find(ci => timTheoMa(ma).ds.some(i => DL.ci[i] === ci)); if (c !== undefined && doKhu(c, sau).d >= khop.d) { chon = c; khop = doKhu(c, sau); } }
  kq.nhieuTp = ti < 0 && !ma && new Set(ung.map(c => DL.tp[c][0])).size > 1;
  kq.ci = chon; kq.tinh = DL.tp[chon][0];
  kq.dong = khop.tot; kq.khu = khop.d ? chuanNhat(DL.khu[khop.tot[0]]) : '';
  kq.con = khop.d ? khop.boChu.slice(khop.d).trim() : sau;
  return kq;
}

const SO_HAN = {一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9};
function soHan(s) {
  let n = 0, t = 0;
  for (const c of s) { if (c === '十') { n += (t || 1) * 10; t = 0; } else t = SO_HAN[c]; }
  return String(n + t);
}
/* Phần sau tên khu phố: số nhà, toà nhà. Chữ Hán tên riêng giữ nguyên. */
function dichPhanCon(r, ngu) {
  const vi = ngu === 'vi';
  r = r.replace(/([一二三四五六七八九十]+)(?=丁目)/g, soHan)
    .replace(/(\d)\s*[ー−‐–—―]\s*(?=\d)/g, '$1-').replace(/(\d)の(?=\d)/g, '$1-')
    .replace(/(\d+)丁目(\d+)番地?(\d+)号?(?!室|棟)/g, '$1-$2-$3')
    .replace(/(\d+)丁目(\d+)(?:番地?|号(?!室|棟))?/g, '$1-$2')
    .replace(/(\d+)丁目/g, '$1-chome')
    .replace(/(\d+)番地?の?(\d+)号?(?!室|棟)/g, '$1-$2')
    .replace(/(\d+)番地?/g, '$1')
    .replace(/(\d+)号室/g, vi ? ' phòng $1 ' : ' Room $1 ')
    .replace(/(\d+)号棟/g, vi ? ' toà $1 ' : ' Bldg. $1 ')
    .replace(/(\d+)階/g, vi ? ' tầng $1 ' : ' $1F ')
    .replace(/(\d+)号(?!\d)/g, '$1')
    .replace(/[ァ-ヴー]{2,}|[ぁ-ゖー]{2,}/g, k => ' ' + hoa(latinDep(sangKata(k))) + ' ')
    .replace(/([぀-ヿ㐀-鿿])(?=[\dA-Za-z])/g, '$1 ').replace(/([\dA-Za-z])(?=[぀-ヿ㐀-鿿])/g, '$1 ');
  return r.replace(/\s+/g, ' ').trim();
}
/* Dịch trọn một dòng. Trả {goc, dich, canhBao[], ma, maKhop} */
function dichMotDong(dong, ngu) {
  const p = docDiaChi(dong), L = LOAI[ngu], vi = ngu === 'vi', ra = [], cb = [];
  const kq = {goc: dong.trim(), dich: '', canhBao: cb, ma: p.ma, maKhop: null, maDung: []};
  if (!p.coNhat) {
    kq.dich = p.con;
    kq.khongNhat = true;
    return kq;
  }
  if (p.tinh >= 0) { const tn = DL.tinh[p.tinh][0]; ra.push(L[tn.slice(-1)](TINH_LATIN[p.tinh])); }
  if (p.ci >= 0) {
    const t = DL.tp[p.ci];
    for (const x of phanThanhPho(t[1], t[2])) { const n = hoa(latinDep(x.ten, x.han || '')); ra.push(L[x.loai] ? L[x.loai](n) : n); }
    if (p.nhieuTp) cb.push(vi ? 'Nhiều tỉnh có thành phố trùng tên này, nên ghi thêm tên tỉnh' : 'Several prefectures have a city with this name');
    if (p.dong.length) ra.push(dichKhu(DL.khu[p.dong[0]], DL.kana[p.dong[0]]));
    else if (p.con) cb.push(vi ? 'Không thấy tên khu phố này trong dữ liệu bưu điện' : 'Town name not found in the postal data');
  } else cb.push(vi ? 'Không nhận ra tỉnh/thành phố' : 'Prefecture/city not recognised');
  const con = dichPhanCon(p.con, ngu);
  if (con) ra.push(con);
  kq.dich = ra.join(', ');
  if (p.dong.length) {
    kq.maDung = [...new Set(p.dong.map(i => DL.ma[i]))];
    if (p.ma) kq.maKhop = kq.maDung.includes(p.ma);
  } else if (p.ma && p.ci >= 0) {
    const ds = timTheoMa(p.ma).ds;
    kq.maKhop = ds.length ? ds.some(i => DL.ci[i] === p.ci) : false;
  }
  return kq;
}

/* ---------- Địa chỉ → mã ---------- */
function timTheoDiaChi(q, toiDa = 30) {
  q = q.trim();
  if (!q) return {ds: [], tong: 0};
  chuanBiTim();
  const nhat = /[぀-ヿ㐀-鿿]/.test(q);
  if (nhat) {
    const p = docDiaChi(q);
    if (p.dong.length) return {ds: p.dong.slice(0, toiDa), tong: p.dong.length};
  }
  let tu = (nhat ? chuanNhat(q).replace(/〒?\d{3}-?\d{4}/, '') : q).split(/[\s,、，.]+/).filter(Boolean);
  tu = nhat ? tu.map(sangKata) : tu.map(khoa).filter(t => t && !/^\d+$/.test(t));
  if (!tu.length) return {ds: [], tong: 0};
  const tpA = nhat ? DL.tpJ : DL.tpL, khuA = nhat ? DL.khuJ : DL.khuL;
  const tpKhop = tu.map(t => tpA.map(x => x.includes(t)));
  const ra = [];
  for (let i = 0, n = khuA.length; i < n; i++) {
    const ci = DL.ci[i], k = khuA[i];
    let ok = true, diem = 2, trongKhu = 0;
    for (let j = 0; j < tu.length; j++) {
      const vt = k.indexOf(tu[j]);
      if (vt >= 0) { trongKhu++; if (vt === 0) diem = 1; }
      else if (!tpKhop[j][ci]) { ok = false; break; }
    }
    if (!ok) continue;
    if (!trongKhu) diem = DL.khu[i] ? 3 : 0;
    ra.push(diem * 1e6 + i);
  }
  ra.sort((a, b) => a - b);
  return {ds: ra.slice(0, toiDa).map(x => x % 1e6), tong: ra.length};
}

if (typeof module !== 'undefined') module.exports = {DL, napDuLieu, latinDep, latinTho, khoa, timTheoMa, timTheoDiaChi, dichMotDong, dichDong, diaChi, docKana, dinhMa, locSo, docDiaChi};

/* ---------- Giao diện ---------- */
if (typeof document !== 'undefined') (() => {
  const $ = s => document.querySelector(s);
  const thoat = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const nho = {doc(k, md) { try { return localStorage.getItem(k) || md; } catch (e) { return md; } }, ghi(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }};
  let ngu = nho.doc('mbd-ngu', 'vi') === 'en' ? 'en' : 'vi';
  const oMa = $('#o-ma'), oDc = $('#o-dc'), oDich = $('#o-dich');

  function the(i, kieu) {
    const ghiChu = DL.ghiChu[i] ? `<div class="pham-vi">Phạm vi: ${thoat(DL.ghiChu[i])}</div>` : '';
    const caVung = DL.khu[i] ? '' : '<div class="pham-vi">Mã chung của cả vùng, dùng khi khu phố không có trong danh sách</div>';
    const dc = diaChi(i), ma = dinhMa(DL.ma[i]);
    return `<li class="the"><div class="the-dau"><span class="ma">${ma}</span>
      <span class="nut-nhom"><button class="chep" data-chep="${thoat(kieu === 'ma' ? ma : dc)}">${kieu === 'ma' ? 'Chép mã' : 'Chép địa chỉ'}</button><button class="chep phu" data-chep="${thoat('〒' + ma + ' ' + dc)}">Chép cả hai</button></span></div>
      <div class="dc" lang="ja">${thoat(dc)}</div>${ghiChu}${caVung}
      <div class="doc" lang="ja">${thoat(docKana(i))}</div><div class="latin">${thoat(dichDong(i, ngu))}</div></li>`;
  }
  const trong = (el, chu) => { el.innerHTML = chu ? `<p class="goi-y">${chu}</p>` : ''; };
  const them = (ds, tong) => tong > ds.length ? `<p class="goi-y">Còn ${tong - ds.length} kết quả nữa, gõ thêm để lọc.</p>` : '';

  function veMa() {
    const kq = $('#kq-ma'), so = locSo(oMa.value);
    $('#xoa-ma').hidden = !oMa.value;
    if (!DL.san) return;
    if (!so) return trong(kq, 'Gõ 7 số, có gạch hay không đều được. Ví dụ 963-8041.');
    if (so.length < 3) return trong(kq, 'Gõ thêm số nữa…');
    if (so.length > 7) return trong(kq, 'Mã bưu điện Nhật chỉ có 7 số, anh kiểm lại giúp.');
    const {ds, tong} = timTheoMa(so);
    if (!ds.length) return trong(kq, so.length === 7 ? 'Không có mã này trong dữ liệu Bưu điện Nhật. Có thể khách gõ nhầm số.' : 'Không có mã nào bắt đầu bằng mấy số này.');
    kq.innerHTML = (so.length === 7 && tong > 1 ? `<p class="goi-y">Mã này dùng chung cho ${tong} khu phố:</p>` : '') + `<ul class="ds">${ds.map(i => the(i, 'dc')).join('')}</ul>` + them(ds, tong);
  }
  function veDc() {
    const kq = $('#kq-dc'), q = oDc.value;
    $('#xoa-dc').hidden = !q;
    if (!DL.san) return;
    if (!q.trim()) return trong(kq, 'Gõ chữ Nhật hoặc chữ Latin không dấu. Ví dụ «郡山市富田町» hoặc «koriyama tomita».');
    const {ds, tong} = timTheoDiaChi(q);
    if (!ds.length) return trong(kq, 'Không tìm thấy. Thử gõ ít chữ hơn, hoặc chỉ gõ tên thành phố và khu phố.');
    kq.innerHTML = `<ul class="ds">${ds.map(i => the(i, 'ma')).join('')}</ul>` + them(ds, tong);
  }
  function toMau(a, b) {
    const tach = s => s.split(/(\s+|,)/), bo = new Set(tach(b).map(x => x.toLowerCase()));
    return tach(a).map(x => /^\s*$|^,$/.test(x) ? thoat(x) : `<span class="${bo.has(x.toLowerCase()) ? '' : 'khac'}${/[㐀-鿿]/.test(x) ? ' han' : ''}">${thoat(x)}</span>`).join('');
  }
  function veDich() {
    const kq = $('#kq-dich');
    oDich.style.height = 'auto'; oDich.style.height = Math.max(88, oDich.scrollHeight + 2) + 'px';
    $('#xoa-dich').hidden = !oDich.value;
    if (!DL.san) return;
    const dong = oDich.value.split(/\r?\n/).filter(d => d.trim());
    if (!dong.length) return trong(kq, 'Dán địa chỉ tiếng Nhật vào, mỗi địa chỉ một dòng. Mỗi dòng ra một bản dịch riêng.');
    const ds = dong.map(d => dichMotDong(d, ngu));
    const soSanh = ds.length === 2;
    let coHan = false;
    kq.innerHTML = '<ol class="ds dich">' + ds.map((d, i) => {
      const html = soSanh ? toMau(d.dich, ds[1 - i].dich) : toMau(d.dich, d.dich);
      if (/[㐀-鿿]/.test(d.dich)) coHan = true;
      let nhan = '';
      if (d.maKhop === true) nhan = `<span class="nhan tot">Mã ${dinhMa(d.ma)} khớp địa chỉ</span>`;
      else if (d.maKhop === false) nhan = `<span class="nhan xau">Mã ${dinhMa(d.ma)} không khớp${d.maDung.length ? ', mã đúng: ' + d.maDung.slice(0, 3).map(dinhMa).join(' / ') : ''}</span>`;
      else if (d.maDung.length) nhan = `<span class="nhan">Mã bưu điện: ${d.maDung.slice(0, 3).map(dinhMa).join(' / ')}${d.maDung.length > 3 ? '…' : ''}</span>`;
      if (d.khongNhat) nhan += '<span class="nhan">Dòng này không có chữ Nhật, giữ nguyên</span>';
      nhan += d.canhBao.map(c => `<span class="nhan xau">${thoat(c)}</span>`).join('');
      return `<li class="the"><div class="the-dau"><span class="stt">Dòng ${i + 1}</span><button class="chep" data-chep="${thoat(d.dich)}">Chép</button></div>
        <div class="goc" lang="ja">${thoat(d.goc)}</div><div class="ban-dich">${html}</div>${nhan ? `<div class="nhan-hang">${nhan}</div>` : ''}</li>`;
    }).join('') + '</ol>'
      + (soSanh ? `<p class="goi-y">${ds[0].dich.toLowerCase() === ds[1].dich.toLowerCase() ? 'Hai dòng dịch ra giống hệt nhau.' : 'Phần <span class="khac">tô vàng</span> là chỗ hai dòng khác nhau.'}</p>` : '')
      + (coHan ? '<p class="goi-y">Chữ Hán còn lại là tên riêng (xóm, toà nhà) không có trong dữ liệu bưu điện nên em giữ nguyên, không đoán cách đọc.</p>' : '');
  }
  const veHet = () => { veMa(); veDc(); veDich(); };

  let hen;
  oMa.addEventListener('input', veMa);
  oDc.addEventListener('input', () => { clearTimeout(hen); hen = setTimeout(veDc, 90); });
  oDich.addEventListener('input', veDich);
  for (const [nut, o, ve] of [['#xoa-ma', oMa, veMa], ['#xoa-dc', oDc, veDc], ['#xoa-dich', oDich, veDich]])
    $(nut).addEventListener('click', () => { o.value = ''; ve(); o.focus(); });

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-chep]');
    if (!b) return;
    const chu = b.dataset.chep, cu = b.textContent;
    try { await navigator.clipboard.writeText(chu); }
    catch (err) { const t = document.createElement('textarea'); t.value = chu; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    b.textContent = 'Đã chép'; b.classList.add('xong');
    setTimeout(() => { b.textContent = cu; b.classList.remove('xong'); }, 1200);
  });

  function datNgu(n) {
    ngu = n; nho.ghi('mbd-ngu', n);
    document.querySelectorAll('[data-ngu]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ngu === n));
    veHet();
  }
  document.querySelectorAll('[data-ngu]').forEach(b => b.addEventListener('click', () => datNgu(b.dataset.ngu)));

  function datThe(t) {
    document.body.dataset.the = t; nho.ghi('mbd-the', t);
    document.querySelectorAll('[data-the-nut]').forEach(b => b.setAttribute('aria-selected', b.dataset.theNut === t));
  }
  document.querySelectorAll('[data-the-nut]').forEach(b => b.addEventListener('click', () => datThe(b.dataset.theNut)));
  datThe(['vd', 'ma', 'dc', 'dich'].includes(nho.doc('mbd-the', 'vd')) ? nho.doc('mbd-the', 'vd') : 'vd');
  document.querySelectorAll('[data-ngu]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ngu === ngu));

  const tt = $('#trang-thai');
  fetch('du-lieu.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
    napDuLieu(d);
    const [y, m, dd] = d.ngay.split('-');
    tt.textContent = `Dữ liệu mã bưu điện Nhật, cập nhật ${dd}/${m}/${y}`;
    tt.classList.remove('dang-tai');
    veHet();
    (window.requestIdleCallback || setTimeout)(chuanBiTim);
  }).catch(() => { tt.textContent = 'Không tải được dữ liệu. Anh kiểm tra mạng rồi mở lại trang.'; tt.classList.add('loi'); });
})();
