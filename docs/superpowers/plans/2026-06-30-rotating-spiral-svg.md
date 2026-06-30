# Rotating-Spiral SVG Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a self-contained browser page that turns a user-entered angle into a balanced, growing rotating-spiral SVG sized for an 8×8" image.

**Architecture:** Pure geometry/serialization logic lives in `rotator.js` with a dual browser/Node export; `rotator.html` provides the control UI, live preview, and download, pulling in `rotator.js` via `<script src>`. Tests run under Node's built-in test runner against the pure functions plus a structural smoke test of the HTML.

**Tech Stack:** Vanilla JavaScript (ES2017+), SVG, HTML. Node 18+ for `node --test` (built-in `node:test` + `node:assert`). Zero npm dependencies, no build step.

## Global Constraints

- No npm dependencies and no build step — `rotator.js` and `rotator.html` ship as-is.
- `rotator.js` must run in both the browser and Node: append `if (typeof module !== 'undefined') module.exports = { ... }` for exports; do not use `require`/`import` or DOM APIs in `rotator.js`.
- Output SVG header is exactly `width="8in" height="8in" viewBox="0 0 768 768"` (8in @ 96dpi).
- Hard cap of 2000 segments on every figure.
- Linear growth `Lᵢ = 1 + i·g`, base length `L₀ = 1`.
- Stopping rule: `N = clamp(turns × k, 1, 2000)` where `k = 360 / gcd(normalizedAngle, 360)`.
- Fit margin: 6% of the 768 box on each side.

---

### Task 1: Generator — `symmetryOrder` and `spiralPoints`

**Files:**
- Create: `rotator.js`
- Test: `test/rotator.test.js`

**Interfaces:**
- Consumes: nothing (first task).
- Produces:
  - `symmetryOrder(angleDeg: number) -> number` — integer `k = 360 / gcd(((round(angle) % 360)+360)%360, 360)`. Uses `gcd(0,360)=360` so multiples of 360 give `k=1`.
  - `spiralPoints({angle, turns, growth}) -> Array<{x:number, y:number}>` — turtle walk from origin; returns `N+1` points where `N = clamp(turns * symmetryOrder(angle), 1, 2000)`. Starts at `{x:0,y:0}`, heading 0 rad along +x; step `i` uses length `1 + i*growth`, then turns by `angle` degrees.

- [ ] **Step 1: Write the failing test**

```js
// test/rotator.test.js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test`
Expected: FAIL — `Cannot find module '../rotator.js'` (file does not exist yet).

- [ ] **Step 3: Write minimal implementation**

```js
// rotator.js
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

if (typeof module !== 'undefined') {
  module.exports = { gcd, symmetryOrder, spiralPoints };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test`
Expected: PASS — 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add rotator.js test/rotator.test.js
git commit -m "feat: add spiral generator (symmetryOrder, spiralPoints)"
```

---

### Task 2: Fitter — `fitPoints`

**Files:**
- Modify: `rotator.js`
- Test: `test/rotator.test.js`

**Interfaces:**
- Consumes: `spiralPoints` output (`Array<{x,y}>`).
- Produces:
  - `fitPoints(points, opts?) -> Array<{x:number,y:number}>` where `opts = { size=768, marginFrac=0.06 }`. Computes the bounding box, scales uniformly so the larger bbox dimension fills `size*(1-2*marginFrac)`, and centers the bbox at `(size/2, size/2)`. A zero-size bbox dimension must not divide by zero (degenerate input maps to center).

- [ ] **Step 1: Write the failing test**

```js
// append to test/rotator.test.js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test`
Expected: FAIL — `R.fitPoints is not a function`.

- [ ] **Step 3: Write minimal implementation**

```js
// add to rotator.js, above the module.exports line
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
```

Then update the export line to include it:

```js
if (typeof module !== 'undefined') {
  module.exports = { gcd, symmetryOrder, spiralPoints, fitPoints };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test`
Expected: PASS — all tests (Task 1 + Task 2) pass.

- [ ] **Step 5: Commit**

```bash
git add rotator.js test/rotator.test.js
git commit -m "feat: add fitPoints (scale + center to 8x8 box)"
```

---

### Task 3: Serializer — `buildSvg` and `generateSvg`

**Files:**
- Modify: `rotator.js`
- Test: `test/rotator.test.js`

**Interfaces:**
- Consumes: `fitPoints` output, plus `spiralPoints`/`fitPoints` for the composed helper.
- Produces:
  - `buildSvg(fitted, opts?) -> string` where `opts = { size=768, rainbow=false, hue=210, strokeWidth=2, background='transparent' }`. When `rainbow=false`, emits one `<path d="M..L..">` stroked `hsl(hue,80%,55%)`. When `rainbow=true`, emits one `<line>` per segment with hue rotating `hue + (i/segCount)*360`. Always emits the exact header `width="8in" height="8in" viewBox="0 0 768 768"`. If `background !== 'transparent'`, prepend a full-box `<rect>` of that color.
  - `generateSvg(params) -> string` composing `spiralPoints({angle,turns,growth})` → `fitPoints` → `buildSvg({rainbow,hue,strokeWidth,background})`. `params = { angle, turns, growth, rainbow, hue, strokeWidth, background }`.

- [ ] **Step 1: Write the failing test**

```js
// append to test/rotator.test.js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test`
Expected: FAIL — `R.buildSvg is not a function`.

- [ ] **Step 3: Write minimal implementation**

```js
// add to rotator.js, above the module.exports line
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
```

Then update the export line:

```js
if (typeof module !== 'undefined') {
  module.exports = { gcd, symmetryOrder, spiralPoints, fitPoints, buildSvg, generateSvg };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test`
Expected: PASS — all tests pass.

- [ ] **Step 5: Commit**

```bash
git add rotator.js test/rotator.test.js
git commit -m "feat: add buildSvg and generateSvg serialization"
```

---

### Task 4: UI page — `rotator.html`

**Files:**
- Create: `rotator.html`
- Test: `test/html.test.js`

**Interfaces:**
- Consumes: `rotator.js` (`generateSvg`) via `<script src="rotator.js"></script>`.
- Produces: a page with control elements `#angle`, `#turns`, `#growth`, `#rainbow`, `#hue`, `#background`, a `#preview` container, and a `#download` button. On any control change it calls `generateSvg(...)`, injects the SVG string into `#preview`, and wires `#download` to save the current SVG as `rotator.svg`.

- [ ] **Step 1: Write the failing test**

```js
// test/html.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'rotator.html'), 'utf8');

test('rotator.html wires the script and required controls', () => {
  assert.ok(html.includes('src="rotator.js"'));
  for (const id of ['angle', 'turns', 'growth', 'rainbow', 'hue', 'background', 'preview', 'download']) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  assert.ok(html.includes('generateSvg('), 'should call generateSvg');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test`
Expected: FAIL — `ENOENT` reading `rotator.html` (file does not exist yet).

- [ ] **Step 3: Write minimal implementation**

```html
<!-- rotator.html -->
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rotating Spiral SVG</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; display: flex; min-height: 100vh; }
  #controls { width: 260px; padding: 20px; background: #f4f4f6; box-sizing: border-box; }
  #controls label { display: block; margin: 14px 0 4px; font-size: 13px; font-weight: 600; }
  #controls input[type=number], #controls input[type=range] { width: 100%; }
  #controls .val { float: right; font-weight: 400; color: #666; }
  #stage { flex: 1; display: flex; align-items: center; justify-content: center; background: #ddd; }
  #preview { width: 80vmin; height: 80vmin; background: #fff; box-shadow: 0 2px 12px rgba(0,0,0,.2); }
  #preview svg { width: 100%; height: 100%; display: block; }
  button { margin-top: 18px; width: 100%; padding: 10px; font-size: 14px; cursor: pointer; }
</style>
</head>
<body>
  <div id="controls">
    <h2>Rotating Spiral</h2>
    <label>Angle (degrees)</label>
    <input id="angle" type="number" value="89" step="0.5" min="0" max="360">
    <label>Turns <span class="val" id="turnsVal">10</span></label>
    <input id="turns" type="range" min="1" max="60" value="10" step="1">
    <label>Growth <span class="val" id="growthVal">1.0</span></label>
    <input id="growth" type="range" min="0.1" max="3" value="1" step="0.1">
    <label>Hue <span class="val" id="hueVal">210</span></label>
    <input id="hue" type="range" min="0" max="360" value="210" step="1">
    <label><input id="rainbow" type="checkbox"> Rainbow</label>
    <label><input id="background" type="checkbox"> Dark background</label>
    <button id="download">Download SVG</button>
  </div>
  <div id="stage"><div id="preview"></div></div>

  <script src="rotator.js"></script>
  <script>
    const $ = (id) => document.getElementById(id);
    function params() {
      return {
        angle: parseFloat($('angle').value) || 0,
        turns: parseInt($('turns').value, 10),
        growth: parseFloat($('growth').value),
        hue: parseInt($('hue').value, 10),
        rainbow: $('rainbow').checked,
        strokeWidth: 2,
        background: $('background').checked ? '#111418' : 'transparent',
      };
    }
    let currentSvg = '';
    function render() {
      $('turnsVal').textContent = $('turns').value;
      $('growthVal').textContent = parseFloat($('growth').value).toFixed(1);
      $('hueVal').textContent = $('hue').value;
      currentSvg = generateSvg(params());
      $('preview').innerHTML = currentSvg;
    }
    function download() {
      const blob = new Blob([currentSvg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'rotator.svg';
      a.click();
      URL.revokeObjectURL(url);
    }
    ['angle', 'turns', 'growth', 'hue', 'rainbow', 'background']
      .forEach((id) => $(id).addEventListener('input', render));
    $('download').addEventListener('click', download);
    render();
  </script>
</body>
</html>
```

- [ ] **Step 4: Run automated test, then verify visually**

Run: `node --test`
Expected: PASS — all tests including `test/html.test.js`.

Then open `rotator.html` in a browser and confirm:
- Default (angle 89, rainbow off) renders a clean near-square growing spiral.
- Set angle to 72 → a growing 5-pointed star.
- Toggle Rainbow → per-segment color gradient appears.
- Toggle Dark background → background fills dark, colors pop.
- Click Download SVG → `rotator.svg` saves; reopen it standalone and confirm it renders at 8×8" with the same figure.

- [ ] **Step 5: Commit**

```bash
git add rotator.html test/html.test.js
git commit -m "feat: add rotator.html UI with live preview and SVG download"
```

---

## Self-Review

**Spec coverage:**
- Geometry/turtle + linear growth → Task 1. ✔
- Symmetry-based stopping rule + 2000 cap → Task 1 (`symmetryOrder`, `spiralPoints`). ✔
- Fit-to-8×8 (scale + center + margin) → Task 2 (`fitPoints`). ✔
- 8in/768 viewBox header, single-path vs rainbow, dark background → Task 3 (`buildSvg`). ✔
- UI controls (angle, turns, growth, color/hue, rainbow toggle, background), live preview, download → Task 4. ✔
- Self-contained, no deps/build → Global Constraints + `<script src>` structure. ✔
- Testing strategy from spec (point counts, known coords, bbox within box, manual visual) → Tasks 1–4 tests. ✔

**Placeholder scan:** No TBD/TODO; every code step shows complete code. ✔

**Type consistency:** `spiralPoints`/`fitPoints` exchange `Array<{x,y}>`; `buildSvg` consumes fitted points; `generateSvg` param names (`angle,turns,growth,rainbow,hue,strokeWidth,background`) match `rotator.html`'s `params()`. Export list grows consistently across Tasks 1–3. ✔
