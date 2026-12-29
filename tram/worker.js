// Trạm trung chuyển tra vận đơn (Cloudflare Worker).
// Trang tra cứu của hãng không cho trang web khác gọi thẳng, nên trang ma-buu-dien gọi trạm này,
// trạm hỏi hãng giùm rồi trả lại nguyên trang kết quả (đã bỏ script/style).
// Chỉ nhận: hang = bd | sg | ym, so = 11–13 chữ số/chữ cái. Không hỏi địa chỉ nào khác.

const NGUON = ['https://nghiaquy91.github.io'];
const NGUON_THU = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const GIU_GIAY = 60;       // nhớ kết quả 60 giây để không hỏi hãng dồn dập
const CHO_MS = 12000;

const HANG = {
  bd: so => ({url: `https://trackings.post.japanpost.jp/services/srv/search/direct?reqCodeNo1=${so}&searchKind=S002&locale=ja`}),
  sg: so => ({url: `https://k2k.sagawa-exp.co.jp/p/web/okurijosearch.do?okurijoNo=${so}`}),
  ym: so => ({url: 'https://toi.kuronekoyamato.co.jp/cgi-bin/tneko', than: `number00=1&number01=${so}`}),
};

function gon(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, '').replace(/[ \t\r\n]+/g, ' ');
}

async function hoiHang(hang, so) {
  const {url, than} = HANG[hang](so);
  const r = await fetch(url, {
    method: than ? 'POST' : 'GET',
    headers: {'User-Agent': UA, 'Accept-Language': 'ja', ...(than ? {'Content-Type': 'application/x-www-form-urlencoded'} : {})},
    body: than, signal: AbortSignal.timeout(CHO_MS), redirect: 'follow',
  });
  if (!r.ok) throw new Error('hang-tra-' + r.status);
  const m = /charset=([\w-]+)/i.exec(r.headers.get('content-type') || '');
  let ma = (m ? m[1] : 'utf-8').toLowerCase();
  if (ma === 'windows-31j' || ma === 'ms932' || ma === 'cp932') ma = 'shift_jis';
  return gon(new TextDecoder(ma).decode(await r.arrayBuffer()));
}

export default {
  async fetch(req, env, ctx) {
    const goc = req.headers.get('Origin') || '';
    const duoc = NGUON.includes(goc) || (env && env.THU === '1' && NGUON_THU.test(goc));
    const dau = {'Access-Control-Allow-Origin': duoc ? goc : NGUON[0], 'Vary': 'Origin', 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff'};
    const tra = (ma, o, them = {}) => new Response(JSON.stringify(o), {status: ma, headers: {...dau, ...them}});

    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: {...dau, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400'}});
    if (req.method !== 'GET') return tra(405, {ok: false, loi: 'chi-nhan-get'});
    if (!duoc) return tra(403, {ok: false, loi: 'khong-phai-trang-cua-minh'});

    const u = new URL(req.url);
    const hang = u.searchParams.get('hang') || '', so = (u.searchParams.get('so') || '').toUpperCase();
    if (!Object.hasOwn(HANG, hang) || !/^[0-9A-Z]{11,13}$/.test(so)) return tra(400, {ok: false, loi: 'sai-tham-so'});

    const kho = typeof caches !== 'undefined' && caches.default, khoa = new Request(`https://tram.noi-bo/${hang}/${so}`);
    if (kho) {
      const cu = await kho.match(khoa);
      if (cu) return tra(200, {ok: true, hang, so, html: await cu.text(), nho: true});
    }
    try {
      const html = await hoiHang(hang, so);
      if (kho) {
        const luu = kho.put(khoa, new Response(html, {headers: {'Cache-Control': `max-age=${GIU_GIAY}`, 'Content-Type': 'text/plain; charset=utf-8'}}));
        if (ctx && ctx.waitUntil) ctx.waitUntil(luu); else await luu;
      }
      return tra(200, {ok: true, hang, so, html}, {'Cache-Control': 'no-store'});
    } catch (e) {
      return tra(502, {ok: false, hang, so, loi: String(e && e.message || e).slice(0, 120)}, {'Cache-Control': 'no-store'});
    }
  },
};
