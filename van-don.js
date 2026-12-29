/* Tra vận đơn: Bưu điện Nhật, Sagawa, Yamato.
   Số của cả 3 hãng đều 12 chữ số, cùng quy tắc chữ số kiểm tra, nên không nhìn số mà biết hãng được:
   trang hỏi cả 3 hãng cùng lúc (qua trạm trung chuyển) rồi hiện hãng nào có hàng.
   Phần đọc trang của hãng là hàm thuần, thử bằng node: kiem-thu/thu-van-don.mjs */
(function () {
'use strict';

/* Địa chỉ trạm trung chuyển bản thật (Cloudflare Worker). Để trống = chưa có trạm. */
const TRAM_THAT = 'https://tra-van-don.nghiaquy91.workers.dev/';
const TRAM_THU = 'http://127.0.0.1:8845/';

const HANG = {
  bd: {ten: 'Bưu điện Nhật', nhat: '日本郵便', trang: so => `https://trackings.post.japanpost.jp/services/srv/search/direct?reqCodeNo1=${so}&searchKind=S002&locale=ja`},
  sg: {ten: 'Sagawa', nhat: '佐川急便', trang: so => `https://k2k.sagawa-exp.co.jp/p/web/okurijosearch.do?okurijoNo=${so}`},
  ym: {ten: 'Yamato', nhat: 'ヤマト運輸', trang: () => 'https://toi.kuronekoyamato.co.jp/cgi-bin/tneko', gui: so => ({number00: '1', number01: so})},
};
const THU_TU = ['bd', 'sg', 'ym'];

/* ---------- Số vận đơn ---------- */
function locVd(s) {
  s = String(s || '').normalize('NFKC');
  const qt = /[A-Za-z]{2}\d{9}[A-Za-z]{2}/.exec(s);            // số quốc tế kiểu EJ123456789JP
  if (qt) return qt[0].toUpperCase();
  const day = s.replace(/[\s\-‐-―ー.]/g, '').match(/\d+/g) || [];
  return day.find(d => d.length >= 11 && d.length <= 13) || day.sort((a, b) => b.length - a.length)[0] || '';
}
const dinhVd = so => /^\d{12}$/.test(so) ? `${so.slice(0, 4)}-${so.slice(4, 8)}-${so.slice(8)}` : so;
/* Chữ số cuối = 11 số đầu chia 7 lấy dư (đúng với cả 3 hãng). */
function dungSoKiem(so) {
  if (!/^\d{12}$/.test(so)) return null;
  let du = 0;
  for (let i = 0; i < 11; i++) du = (du * 10 + +so[i]) % 7;
  return du === +so[11];
}
const hangCanHoi = so => /^\d{12}$/.test(so) ? THU_TU : ['bd'];

/* ---------- Đọc chữ trong trang ---------- */
const giaiMa = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
const boThe = h => giaiMa(String(h).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).normalize('NFKC').replace(/\s+/g, ' ').trim();
const hai = n => String(n).padStart(2, '0');

/* Việc hãng ghi (tiếng Nhật) → tiếng Việt. Xét từ trên xuống, khớp dòng đầu tiên. */
const VIEC = [
  [/お届け済み|配達完了|お届け完了|窓口でお渡し|お渡し済み|引渡/, 'Đã giao', 'xong'],
  [/返送|返品|返還/, 'Trả về người gửi', 'chu-y'],
  [/不在|持ち戻り|持戻/, 'Khách vắng nhà, hàng mang về', 'chu-y'],
  [/あて所|宛先不明|住所不明|転居|受取拒否|受取辞退/, 'Địa chỉ hoặc người nhận có vấn đề', 'chu-y'],
  [/調査/, 'Hãng đang kiểm tra', 'chu-y'],
  [/希望受付|変更受付|依頼受付|再配達受付/, 'Đã nhận yêu cầu đổi ngày giờ giao', ''],
  [/保管|営業所止|局留|留置/, 'Đang giữ ở điểm giao, chờ ngày giao', ''],
  [/配達中|持ち出し|持出/, 'Đang đi giao', ''],
  [/配達予定/, 'Dự kiến giao', ''],
  [/到着/, 'Đã tới điểm giao hàng', ''],
  [/転送/, 'Chuyển tiếp sang nơi khác', ''],
  [/税関|通関/, 'Đang làm thủ tục hải quan', ''],
  [/輸送中|中継|通過|作業店/, 'Đang trung chuyển', ''],
  [/引受|集荷|発送|荷物受付|お預かり/, 'Hãng đã nhận hàng', ''],
];
function dichViec(nhat) {
  const d = VIEC.find(v => v[0].test(nhat));
  return d ? {viet: d[1], loai: d[2]} : {viet: '', loai: ''};
}
/* «配達予定日:12月18日 16~18時» → «Hẹn giao: 18/12 16–18h» */
function dichNgayGio(s) {
  return String(s || '').replace(/配達予定日\s*:?\s*/, 'Hẹn giao: ').replace(/(\d{1,2})月(\d{1,2})日/g, (_, m, d) => `${hai(d)}/${hai(m)}`)
    .replace(/(\d{1,2})\s*[~〜-]\s*(\d{1,2})時/g, '$1–$2h').replace(/(\d{1,2})時(\d{1,2})分/g, (_, g, p) => `${hai(g)}:${hai(p)}`)
    .replace(/午前中/g, 'buổi sáng').replace(/\s+/g, ' ').trim();
}
/* Tên loại hàng của hãng → chữ dễ đọc, giữ chữ Nhật trong ngoặc. */
function dichLoai(s) {
  s = String(s || '');
  let v = '';
  if (/ゆうパック/.test(s)) v = 'Yu-Pack' + (/代金引換|代引/.test(s) ? ' thu hộ' : '') + (/チルド|冷蔵/.test(s) ? ' lạnh' : '') + (/冷凍/.test(s) ? ' đông lạnh' : '');
  else if (/レターパック/.test(s)) v = 'Letter Pack' + (/プラス/.test(s) ? ' Plus' : /ライト/.test(s) ? ' Light' : '');
  else if (/ゆうパケット/.test(s)) v = 'Yu-Packet';
  else if (/宅急便/.test(s)) v = 'Takkyubin' + (/コンパクト/.test(s) ? ' Compact' : '') + (/クール/.test(s) ? ' lạnh' : '') + (/コレクト|代引/.test(s) ? ' thu hộ' : '');
  return v ? `${v} (${s})` : s;
}
const thangNgay = s => String(s || '').replace(/(\d{1,2})\/(\d{1,2})/, (_, m, d) => `${hai(d)}/${hai(m)}`);   // 12/29 → 29/12

/* ---------- Bưu điện Nhật ---------- */
function docBuuDien(html) {
  if (/お問い合わせ番号が見つかりません/.test(html)) return {tim: false};
  const bang = ten => {
    const m = new RegExp('summary="' + ten + '"[\\s\\S]*?</table>').exec(html);
    return m ? [...m[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => boThe(x[1])) : null;
  };
  const ct = bang('配達状況詳細') || [], ls = bang('履歴情報');
  if (!ls) return {tim: false, la: true};
  const buoc = [];
  for (const o of ls) {
    const m = /^(\d{4})\/(\d{2})\/(\d{2})(?: (\d{2}:\d{2}))?$/.exec(o);
    if (m) buoc.push({ngay: `${m[3]}/${m[2]}`, gio: m[4] || '', o: []});
    else if (buoc.length) buoc[buoc.length - 1].o.push(o);
  }
  for (const b of buoc) {
    const [viec = '', chiTiet = '', noi = '', vung = ''] = b.o;
    Object.assign(b, {viec, ct: dichNgayGio(chiTiet), noi: [noi, vung].filter(Boolean).join(' · ')}); delete b.o;
  }
  if (!buoc.length) return {tim: false, la: true};
  const tin = [];
  if (ct[1]) tin.push(['Loại', dichLoai(ct[1]) + (ct[3] ? ', cỡ ' + ct[3] : '') + (ct[2] && !/代引/.test(ct[2]) ? ' · ' + ct[2] : '')]);
  if (ct[6]) tin.push(['Bưu cục giao', ct[6]]);
  if (ct[4] || ct[5]) tin.push(['Khách hẹn nhận', dichNgayGio([ct[4], ct[5]].filter(Boolean).join(' '))]);
  return {tim: true, viec: buoc[buoc.length - 1].viec, loiNhan: '', tin, buoc};
}

/* ---------- Sagawa ---------- */
function docSagawa(html) {
  const t = boThe(html);
  const d = /詳細1 (\d{10,12}) (\S+) (.*?) ?お問い合せ送り状No\./.exec(t);
  if (!d) return {tim: false, la: true};
  if (/該当なし/.test(d[2])) return {tim: false, sai: /恐れ入りますが/.test(d[3])};
  const lay = re => (re.exec(t) || [])[1] || '';
  const ng = /出荷日 (\d{4})年(\d{2})月(\d{2})日/.exec(t);
  const buoc = [...t.matchAll(/[↓⇒] ?(.+?) (\d{2})\/(\d{2}) (\d{2}:\d{2})(?: ([^\s↓⇒]\S*))?/g)]
    .map(m => ({ngay: `${m[3]}/${m[2]}`, gio: m[4], viec: m[1], ct: '', noi: /営業所|センター|店|支店/.test(m[5] || '') ? m[5] : ''}));
  const tin = [];
  if (ng) tin.push(['Ngày gửi', `${ng[3]}/${ng[2]}/${ng[1]}`]);
  const nhan = lay(/集荷に関するお問い合せ (\S+) TEL/), giao = lay(/配達に関するお問い合せ (\S+) TEL/), kien = lay(/お荷物個数 (\d+)個/);
  if (nhan) tin.push(['Kho nhận', nhan]);
  if (giao) tin.push(['Kho giao', giao]);
  if (kien && kien !== '1') tin.push(['Số kiện', kien]);
  return {tim: true, viec: d[2], loiNhan: dichNgayGio(d[3]), tin, buoc};
}

/* ---------- Yamato ---------- */
function docYamato(html) {
  const lay = re => { const m = re.exec(html); return m ? boThe(m[1]) : ''; };
  const viec = lay(/tracking-invoice-block-state-title">([\s\S]*?)<\/h4>/);
  if (!viec) return {tim: false, la: true};
  if (/番号誤り/.test(viec)) return {tim: false, sai: true};
  if (/未登録/.test(viec)) return {tim: false};
  const cat = (dau, cuoi) => { const i = html.indexOf(dau), j = html.indexOf(cuoi, i + 1); return i < 0 ? '' : html.slice(i, j < 0 ? undefined : j); };
  const tom = {};
  for (const m of cat('tracking-invoice-block-summary', 'tracking-invoice-block-detail').matchAll(/class="item">([\s\S]*?)<\/div>\s*<div class="data">([\s\S]*?)<\/div>/g)) tom[boThe(m[1]).replace(/:$/, '')] = boThe(m[2]);
  const buoc = [...cat('tracking-invoice-block-detail', 'tracking-invoice-block-footer').matchAll(/class="item">([\s\S]*?)<\/div>\s*<div class="date">([\s\S]*?)<\/div>\s*<div class="name">([\s\S]*?)<\/div>/g)].map(m => {
    const n = /(\d{1,2})月(\d{1,2})日\s*(\d{1,2}:\d{2})?/.exec(boThe(m[2])) || [];
    return {ngay: n[1] ? `${hai(n[2])}/${hai(n[1])}` : '', gio: n[3] || '', viec: boThe(m[1]), ct: '', noi: boThe(m[3])};
  });
  if (!buoc.length && !Object.keys(tom).length) return {tim: false, ghiChu: viec};
  const tin = [];
  if (tom['商品名']) tin.push(['Loại', dichLoai(tom['商品名'])]);
  if (tom['お届け予定日時']) tin.push(['Dự kiến giao', thangNgay(tom['お届け予定日時'])]);
  if (tom['お届け希望日時']) tin.push(['Khách hẹn nhận', thangNgay(tom['お届け希望日時'])]);
  return {tim: true, viec, loiNhan: lay(/tracking-invoice-block-state-summary">([\s\S]*?)<\/div>/), tin, buoc};
}

const DOC = {bd: docBuuDien, sg: docSagawa, ym: docYamato};
function docTrang(hang, html) {
  const kq = DOC[hang](html);
  if (kq.tim) Object.assign(kq, dichViec(kq.viec));
  return kq;
}
/* Một dòng gọn để chép gửi khách/CTV. */
function tomTat(hang, so, kq) {
  const b = kq.buoc[kq.buoc.length - 1];
  const luc = b ? [b.ngay, b.gio].filter(Boolean).join(' ') : '';
  return `${HANG[hang].ten} ${dinhVd(so)}: ${kq.viet || kq.viec}${luc ? ' lúc ' + luc : ''}${b && b.noi ? ' (' + b.noi + ')' : ''}`;
}

const xuat = {HANG, locVd, dinhVd, dungSoKiem, hangCanHoi, dichViec, dichNgayGio, dichLoai, docBuuDien, docSagawa, docYamato, docTrang, tomTat};
if (typeof module !== 'undefined') module.exports = xuat;
if (typeof document === 'undefined') return;

/* ---------- Giao diện ---------- */
const $ = s => document.querySelector(s);
const thoat = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const o = $('#o-vd'), khung = $('#kq-vd'), nutXoa = $('#xoa-vd');
if (!o || !khung) return;
const tram = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? TRAM_THU : TRAM_THAT;

let luot = 0, hen = 0, dangTra = '', kqHang = {};

const goiY = chu => { khung.innerHTML = chu ? `<p class="goi-y">${chu}</p>` : ''; };
function nutTrang(hang, so, chu) {
  const h = HANG[hang];
  if (!h.gui) return `<a class="chep phu" href="${thoat(h.trang(so))}" target="_blank" rel="noopener">${chu}</a>`;
  return `<form class="vd-form" method="post" action="${thoat(h.trang(so))}" target="_blank">${Object.entries(h.gui(so)).map(([k, v]) => `<input type="hidden" name="${k}" value="${thoat(v)}">`).join('')}<button class="chep phu">${chu}</button></form>`;
}
function theKq(hang, so, kq) {
  const tin = kq.tin.map(([n, g]) => `<span><b>${thoat(n)}:</b> <span lang="ja">${thoat(g)}</span></span>`).join('');
  const buoc = kq.buoc.slice().reverse().map((b, i) => {
    const v = dichViec(b.viec).viet;
    return `<li${i ? '' : ' class="moi"'}><time>${thoat(b.ngay)}${b.gio ? ' <span>' + thoat(b.gio) + '</span>' : ''}</time><div><div class="vd-viec">${thoat(v || b.viec)}${v ? ` <span lang="ja">${thoat(b.viec)}</span>` : ''}</div>${b.ct ? `<div class="vd-noi">${thoat(b.ct)}</div>` : ''}${b.noi ? `<div class="vd-noi" lang="ja">${thoat(b.noi)}</div>` : ''}</div></li>`;
  }).join('');
  return `<li class="the vd${kq.loai ? ' ' + kq.loai : ''}">
    <div class="the-dau"><span class="vd-hang">${HANG[hang].ten} <span lang="ja">${HANG[hang].nhat}</span></span>
      <span class="nut-nhom"><button class="chep" data-chep="${thoat(tomTat(hang, so, kq))}">Chép kết quả</button>${nutTrang(hang, so, 'Trang của hãng')}</span></div>
    <div class="ma">${thoat(dinhVd(so))}</div>
    <div class="vd-tt">${thoat(kq.viet || kq.viec)}${kq.viet ? ` <span lang="ja">${thoat(kq.viec)}</span>` : ''}</div>
    ${kq.loiNhan && !kq.viet ? `<div class="vd-noi" lang="ja">${thoat(kq.loiNhan)}</div>` : ''}
    ${tin ? `<div class="vd-tin">${tin}</div>` : ''}
    ${buoc ? `<ol class="vd-buoc">${buoc}</ol>` : ''}</li>`;
}
function ve() {
  const so = dangTra, ds = hangCanHoi(so);
  const nhan = ds.map(h => {
    const k = kqHang[h];
    const [lop, chu] = !k ? ['cho', 'đang hỏi…'] : k.loi ? ['xau', 'không hỏi được'] : k.tim ? ['tot', 'có hàng'] : ['', k.sai ? 'số không hợp lệ' : 'không có'];
    return `<span class="nhan ${lop}">${HANG[h].ten}: ${chu}</span>`;
  }).join('');
  const xong = ds.every(h => kqHang[h]), co = ds.filter(h => kqHang[h] && kqHang[h].tim), loi = ds.filter(h => kqHang[h] && kqHang[h].loi);
  let duoi = '';
  if (xong && !co.length) {
    const kiem = dungSoKiem(so);
    duoi += `<p class="goi-y vd-khong"><b>${loi.length === ds.length ? 'Chưa hỏi được hãng nào.' : 'Chưa hãng nào có thông tin về số ' + thoat(dinhVd(so)) + '.'}</b><br>${
      loi.length === ds.length ? 'Anh kiểm tra mạng rồi bấm «Tra lại», hoặc mở thẳng trang của hãng ở dưới.'
      : kiem === false ? 'Số này nhiều khả năng gõ nhầm: chữ số cuối không khớp quy tắc kiểm tra của hãng. Anh so lại với bill giúp.'
      : 'Thường do hãng chưa quét nhận hàng (bill mới in, xe chưa tới lấy), hoặc số gõ nhầm. Anh thử lại sau khi hãng lấy hàng.'}</p>`;
  }
  if (xong && loi.length)
    duoi += `<p class="goi-y">Mở thẳng trang của hãng: </p><div class="nhan-hang">${loi.map(h => nutTrang(h, so, HANG[h].ten)).join('')}</div>`;
  khung.innerHTML = `<div class="nhan-hang vd-dau">${nhan}${xong ? '<button type="button" class="chep phu" id="vd-lai">Tra lại</button>' : ''}</div>`
    + (co.length ? `<ul class="ds">${co.map(h => theKq(h, so, kqHang[h])).join('')}</ul>` : '') + duoi;
}
async function hoi(hang, so) {
  const r = await fetch(`${tram}?hang=${hang}&so=${so}`, {cache: 'no-store'});
  const j = await r.json();
  if (!j.ok) throw new Error(j.loi || r.status);
  const kq = docTrang(hang, j.html);
  if (kq.la) throw new Error('trang-la');
  return kq;
}
function tra(so) {
  clearTimeout(hen);
  if (!tram) return goiY('Phần tra vận đơn chưa nối với trạm trung chuyển nên chưa tra được.');
  const toi = ++luot;
  dangTra = so; kqHang = {};
  ve();
  for (const h of hangCanHoi(so))
    hoi(h, so).catch(e => ({loi: String(e && e.message || e)})).then(kq => { if (toi !== luot) return; kqHang[h] = kq; ve(); });
}
function nhap() {
  const so = locVd(o.value);
  nutXoa.hidden = !o.value;
  clearTimeout(hen);
  if (so === dangTra && so) return;
  luot++; dangTra = '';
  if (!so) return goiY('Gõ hoặc dán số vận đơn 12 số, có gạch hay không đều được. Trang tự hỏi Bưu điện Nhật, Sagawa và Yamato rồi hiện hãng nào đang giữ hàng.');
  if (so.length < 11) return goiY(`Gõ thêm số nữa… (đang có ${so.length}, số vận đơn thường có 12 chữ số)`);
  if (so.length > 13) return goiY('Số này dài hơn 13 chữ số, anh kiểm lại giúp.');
  if (/^\d{12}$/.test(so)) { goiY('Đang hỏi hãng…'); hen = setTimeout(() => tra(so), 350); }
  else goiY('Số này không phải dạng 12 chữ số. Bấm Enter để tra bên Bưu điện Nhật.');
}
o.addEventListener('input', nhap);
o.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const so = locVd(o.value);
  if (so.length >= 11 && so.length <= 13) tra(so);
});
nutXoa.addEventListener('click', () => { o.value = ''; nhap(); o.focus(); });
khung.addEventListener('click', e => { if (e.target.id === 'vd-lai' && dangTra) tra(dangTra); });
nhap();
})();
