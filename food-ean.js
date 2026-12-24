// Reads EAN-13, UPC-A and EAN-8 barcodes from a grey image, with no library. Scale's own: on 481 real
// photos of packets it read 41 where ZXing read 40 (2026-12-24). Lines are laid across the image at
// a few angles; each is cut into light and dark runs, and runs are matched to digits.

// Every direction, for one photo. A live camera gets many tries, so each of its frames uses a few.
export const ALL_ANGLES = [0, 90, 12, -12, 102, 78, 25, -25, 115, 65, 45, 135];

/* g: one grey byte per pixel, W by H. Returns the digits, or null. */
export function readEAN(g, W, H, angles = ALL_ANGLES) {
  const L = ['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'].map(s => [...s].map(Number));
  const PAR = ['000000','001011','001101','001110','010011','011001','011100','010101','010110','011010'];
  const votes = {};
  const digit = (r, i, rev) => {            // four runs -> closest digit, and whether it is a G pattern
    const s = r[i] + r[i+1] + r[i+2] + r[i+3]; if (!s) return null;
    let b = 9, bd = -1, bg = 0, second = 9;
    for (let d = 0; d < 10; d++) for (let k = 0; k < 2; k++) {
      let e = 0; for (let j = 0; j < 4; j++) { const x = r[i+j] * 7 / s - L[d][k ? 3 - j : j]; e += x * x; }
      if (e < b) { second = b; b = e; bd = d; bg = k; } else if (e < second) second = e;
    }
    return b < 1.1 && second - b > 0.12 ? [bd, bg, s] : null;
  };
  const sumOK = c => { let s = 0; for (let i = c.length - 2, w = 3; i >= 0; i--, w = 4 - w) s += c[i] * w; return (10 - s % 10) % 10 === c[c.length-1]; };
  function runs(line, n) {
    // edges at the steepest point between light and dark, placed between pixels
    const win = Math.max(8, n >> 5), pre = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) pre[i+1] = pre[i] + line[i];
    const r = []; let last = 0, dark = false, first = -1;
    let pv = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - win), b = Math.min(n, i + win + 1), v = line[i] - (pre[b] - pre[a]) / (b - a);
      const d = v < (dark ? 3 : -3);
      if (d !== dark) { const x = i - (pv === v ? 0 : Math.min(1, Math.abs(v) / (Math.abs(v - pv) || 1))); if (first < 0) first = 0; r.push(x - last); last = x; dark = d; }
      pv = v;
    }
    r.push(n - last); return r;               // r[0] is light, r[1] dark, ...
  }
  function tryRuns(r) {
    for (let i = 1; i + 43 < r.length + 1; i += 2) {
      const m = (r[i] + r[i+1] + r[i+2]) / 3;
      if (r[i-1] < 4 * m || r[i] > 2 * m || r[i+1] > 2 * m || r[i+2] > 2 * m) continue;
      for (const half of [6, 4]) {
        const need = 3 + half * 4 + 5 + half * 4 + 3; if (i + need > r.length) continue;
        let p = i + 3, ok = true, code = [], par = '', w0 = m * 7;
        for (let k = 0; k < half && ok; k++, p += 4) { const d = digit(r, p); if (!d || d[2] > w0 * 1.6 || d[2] < w0 * .6) ok = false; else { code.push(d[0]); par += d[1]; } }
        if (!ok) continue; p += 5;
        for (let k = 0; k < half && ok; k++, p += 4) { const d = digit(r, p); if (!d || d[1] || d[2] > w0 * 1.6 || d[2] < w0 * .6) ok = false; else code.push(d[0]); }
        if (!ok) continue;
        if (half === 6) { const f = PAR.indexOf(par); if (f < 0) continue; code.unshift(f); } else if (par !== '0000') continue;
        if (sumOK(code)) return code.join('');
      }
    }
    return null;
  }
  const N = Math.max(W, H), line = new Float32Array(N * 2), step = Math.max(3, Math.round(Math.min(W, H) / 220));
  for (const deg of angles) {
    const a = deg * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), R = Math.hypot(W, H) / 2;
    for (let off = -R; off < R; off += step) {
      let n = 0; const cx = W / 2 - dy * off, cy = H / 2 + dx * off;
      for (let t = -R; t < R; t++) {
        const x = cx + dx * t, y = cy + dy * t; if (x < 1 || y < 1 || x >= W - 2 || y >= H - 2) continue;
        const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, q = yi * W + xi;
        line[n++] = (g[q] * (1 - fx) + g[q+1] * fx) * (1 - fy) + (g[q+W] * (1 - fx) + g[q+W+1] * fx) * fy;
      }
      if (n < 95) continue;
      const r = runs(line, n);
      let c = tryRuns(r);
      if (!c) {
        // The same line from the other side, for a packet held upside down; it must begin with a light run too
        const back = r.slice().reverse();
        if (r.length % 2 === 0) back.unshift(0);
        c = tryRuns(back);
      }
      if (c && (votes[c] = (votes[c] || 0) + 1) >= (c.length === 8 ? 4 : 2)) return c;
    }
  }
  return null;
}
