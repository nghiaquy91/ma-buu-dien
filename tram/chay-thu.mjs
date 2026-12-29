// Chạy trạm trung chuyển ngay trên máy để thử (không phải bản thật): node tram/chay-thu.mjs
import http from 'node:http';
import dns from 'node:dns';
import tram from './worker.js';

// Trên Mac này, tra tên miền của Bưu điện kiểu IPv6 bị treo đúng 5 giây rồi mới chịu dùng IPv4.
// Bản thử ép chỉ dùng IPv4 cho nhanh (không liên quan tới bản thật trên Cloudflare).
const traTen = dns.lookup;
dns.lookup = (ten, tuy, xong) => {
  if (typeof tuy === 'function') { xong = tuy; tuy = {}; }
  if (typeof tuy === 'number') tuy = {family: tuy};
  return traTen(ten, {...tuy, family: 4}, xong);
};

const CONG = Number(process.env.PORT || 8845);
http.createServer(async (q, r) => {
  try {
    const kq = await tram.fetch(new Request(`http://127.0.0.1:${CONG}${q.url}`, {method: q.method, headers: q.headers}), {THU: '1'});
    r.writeHead(kq.status, Object.fromEntries(kq.headers));
    r.end(Buffer.from(await kq.arrayBuffer()));
  } catch (e) { r.writeHead(500); r.end(String(e)); }
}).listen(CONG, '127.0.0.1', () => console.log('Trạm thử: http://127.0.0.1:' + CONG));
