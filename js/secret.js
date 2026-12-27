// Checks the secret password for the angel outfit without holding the password itself: only a salted, scrambled form of it is here.
const K = [], H0 = [];
for (let n = 2; K.length < 64; n++) { let prime = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) prime = false; if (prime) { const part = v => ((v - Math.floor(v)) * 2 ** 32) | 0; if (H0.length < 8) H0.push(part(Math.sqrt(n))); K.push(part(Math.cbrt(n))); } }
const rot = (x, n) => (x >>> n) | (x << (32 - n));
export function sha256(bytes) {
  const n = bytes.length, data = new Uint8Array(((n + 8 >> 6) + 1) * 64), h = [...H0], w = new Int32Array(64); data.set(bytes); data[n] = 128; new DataView(data.buffer).setUint32(data.length - 4, n * 8);
  for (let p = 0; p < data.length; p += 64) {
    for (let i = 0; i < 64; i++) { if (i < 16) w[i] = data[p + i * 4] << 24 | data[p + i * 4 + 1] << 16 | data[p + i * 4 + 2] << 8 | data[p + i * 4 + 3]; else { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ a >>> 3) + w[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ b >>> 10); } }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) { const t = k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0, u = (rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + (a & b ^ a & c ^ b & c) | 0; k = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0; }
    [a, b, c, d, e, f, g, k].forEach((v, i) => { h[i] = h[i] + v | 0; });
  }
  const out = new Uint8Array(32), v = new DataView(out.buffer); h.forEach((x, i) => v.setInt32(i * 4, x)); return out;
}
export function scramble(text, salt, rounds = 60000) {
  const t = new TextEncoder().encode(salt + text.trim().toLowerCase()); let h = sha256(t); const buf = new Uint8Array(32 + t.length); buf.set(t, 32);
  for (let i = 0; i < rounds; i++) { buf.set(h); h = sha256(buf); } return Array.from(h, b => b.toString(16).padStart(2, '0')).join('');
}
const SALT = '23054a0ffce5898ef8fbe15286567e0d', LOCK = 'd1aa61cbbaf4b4684ef524c784a0d58d1220239aa92368210b2882dc91303213';
export const opens = text => scramble(text.slice(0, 64), SALT) === LOCK;
