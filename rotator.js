function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { [a, b] = [b, a % b]; }
  return a;
}

function symmetryOrder(angleDeg) {
  const a = (((Math.round(angleDeg) % 360) + 360) % 360);
  const g = gcd(a, 360); // gcd(0,360) = 360 -> k = 1
  return 360 / g;
}

function spiralPoints({ angle, turns, growth }) {
  const k = symmetryOrder(angle);
  const N = Math.max(1, Math.min(2000, Math.round(turns * k)));
  const step = (angle * Math.PI) / 180;
  const pts = [{ x: 0, y: 0 }];
  let x = 0, y = 0, heading = 0;
  for (let i = 0; i < N; i++) {
    const L = 1 + i * growth;
    x += L * Math.cos(heading);
    y += L * Math.sin(heading);
    pts.push({ x, y });
    heading += step;
  }
  return pts;
}

function fitPoints(points, opts = {}) {
  const size = opts.size || 768;
  const marginFrac = opts.marginFrac != null ? opts.marginFrac : 0.06;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = maxX - minX, h = maxY - minY;
  const usable = size * (1 - 2 * marginFrac);
  const span = Math.max(w, h);
  const scale = span > 0 ? usable / span : 1;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const half = size / 2;
  return points.map(p => ({
    x: half + (p.x - cx) * scale,
    y: half + (p.y - cy) * scale,
  }));
}

if (typeof module !== 'undefined') {
  module.exports = { gcd, symmetryOrder, spiralPoints, fitPoints };
}
