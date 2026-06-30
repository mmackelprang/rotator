const test = require('node:test');
const assert = require('node:assert');
const R = require('../rotator.js');

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test('symmetryOrder: 90 -> 4, 72 -> 5, 144 -> 5', () => {
  assert.strictEqual(R.symmetryOrder(90), 4);
  assert.strictEqual(R.symmetryOrder(72), 5);
  assert.strictEqual(R.symmetryOrder(144), 5);
});

test('symmetryOrder: multiples of 360 collapse to 1', () => {
  assert.strictEqual(R.symmetryOrder(0), 1);
  assert.strictEqual(R.symmetryOrder(360), 1);
});

test('spiralPoints: 90deg/turns1/growth1 traces a unit square spiral', () => {
  const pts = R.spiralPoints({ angle: 90, turns: 1, growth: 1 });
  assert.strictEqual(pts.length, 5); // N=4 segments -> 5 points
  assert.ok(near(pts[0].x, 0) && near(pts[0].y, 0));
  assert.ok(near(pts[1].x, 1) && near(pts[1].y, 0));
  assert.ok(near(pts[2].x, 1) && near(pts[2].y, 2));
  assert.ok(near(pts[3].x, -2) && near(pts[3].y, 2));
  assert.ok(near(pts[4].x, -2) && near(pts[4].y, -2));
});

test('spiralPoints: caps segment count at 2000', () => {
  const pts = R.spiralPoints({ angle: 73, turns: 10, growth: 1 }); // k=360 -> wants 3600
  assert.strictEqual(pts.length, 2001);
});

test('fitPoints: scales and centers a 10x10 square into the 768 box', () => {
  const fitted = R.fitPoints([
    { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 },
  ]);
  const xs = fitted.map(p => p.x), ys = fitted.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  // 6% margin of 768 = 46.08 on each side; figure spans 768-2*46.08 = 675.84
  assert.ok(Math.abs(minX - 46.08) < 1e-6);
  assert.ok(Math.abs(maxX - (768 - 46.08)) < 1e-6);
  assert.ok(Math.abs(minY - 46.08) < 1e-6);
  assert.ok(Math.abs(maxY - (768 - 46.08)) < 1e-6);
  // centered
  assert.ok(Math.abs((minX + maxX) / 2 - 384) < 1e-6);
  assert.ok(Math.abs((minY + maxY) / 2 - 384) < 1e-6);
});

test('fitPoints: degenerate single point lands at center, no NaN', () => {
  const fitted = R.fitPoints([{ x: 5, y: 5 }, { x: 5, y: 5 }]);
  assert.ok(fitted.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  assert.ok(Math.abs(fitted[0].x - 384) < 1e-6 && Math.abs(fitted[0].y - 384) < 1e-6);
});

test('buildSvg: single-path mode has 8in header and one path', () => {
  const fitted = R.fitPoints(R.spiralPoints({ angle: 90, turns: 1, growth: 1 }));
  const svg = R.buildSvg(fitted, { rainbow: false, hue: 210 });
  assert.ok(svg.includes('width="8in" height="8in" viewBox="0 0 768 768"'));
  assert.ok(svg.includes('<path'));
  assert.ok(svg.includes(' d="M'));
  assert.ok(!svg.includes('<line'));
  assert.ok(svg.trim().endsWith('</svg>'));
});

test('buildSvg: rainbow mode emits per-segment lines with varying hue', () => {
  const fitted = R.fitPoints(R.spiralPoints({ angle: 72, turns: 1, growth: 1 }));
  const svg = R.buildSvg(fitted, { rainbow: true, hue: 0 });
  const lineCount = (svg.match(/<line/g) || []).length;
  assert.strictEqual(lineCount, fitted.length - 1); // one line per segment
  assert.ok((svg.match(/hsl\(/g) || []).length >= 2);
});

test('buildSvg: non-transparent background prepends a rect', () => {
  const fitted = R.fitPoints(R.spiralPoints({ angle: 90, turns: 1, growth: 1 }));
  const svg = R.buildSvg(fitted, { background: '#111111' });
  assert.ok(svg.includes('<rect'));
  assert.ok(svg.includes('#111111'));
});

test('generateSvg: composes pipeline end to end', () => {
  const svg = R.generateSvg({ angle: 72, turns: 6, growth: 1, rainbow: false, hue: 200 });
  assert.ok(svg.includes('viewBox="0 0 768 768"'));
  assert.ok(svg.includes('<path'));
});
