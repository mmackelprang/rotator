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

function buildSvg(fitted, opts = {}) {
  const size = opts.size || 768;
  const rainbow = !!opts.rainbow;
  const hue = opts.hue != null ? opts.hue : 210;
  const sw = opts.strokeWidth != null ? opts.strokeWidth : 2;
  const background = opts.background || 'transparent';
  const n = (v) => Math.round(v * 100) / 100;

  const header =
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
    `width="8in" height="8in" viewBox="0 0 ${size} ${size}">`;
  const bg = background !== 'transparent'
    ? `<rect x="0" y="0" width="${size}" height="${size}" fill="${background}"/>`
    : '';

  let body;
  if (!rainbow) {
    const d = fitted
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${n(p.x)} ${n(p.y)}`)
      .join(' ');
    body =
      `<path d="${d}" fill="none" stroke="hsl(${hue}, 80%, 55%)" ` +
      `stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
  } else {
    const segs = fitted.length - 1;
    const lines = [];
    for (let i = 0; i < segs; i++) {
      const a = fitted[i], b = fitted[i + 1];
      const h = (hue + (i / segs) * 360) % 360;
      lines.push(
        `<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" ` +
        `stroke="hsl(${n(h)}, 85%, 55%)" stroke-width="${sw}" stroke-linecap="round"/>`
      );
    }
    body = lines.join('');
  }
  return `${header}${bg}${body}</svg>`;
}

function generateSvg(params) {
  const pts = spiralPoints({
    angle: params.angle, turns: params.turns, growth: params.growth,
  });
  const fitted = fitPoints(pts);
  return buildSvg(fitted, {
    rainbow: params.rainbow, hue: params.hue,
    strokeWidth: params.strokeWidth, background: params.background,
  });
}

if (typeof module !== 'undefined') {
  module.exports = { gcd, symmetryOrder, spiralPoints, fitPoints, buildSvg, generateSvg };
}
