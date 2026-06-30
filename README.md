# Rotator — rotating-spiral SVG generator

A tiny, self-contained browser app that turns a single **angle** into a growing,
rotating line pattern and exports it as an SVG sized for an 8×8" image.

The pen starts at the center, draws a short segment, turns by your angle, then
draws a slightly longer segment connected tip-to-tail — over and over. Because
the turn angle divides into 360°, the figure closes up into a balanced shape
that grows outward. These figures are sometimes called **spirolaterals**.

| ~90° → square spiral | ~72° → star spiral | rainbow mode | off-angle rosette |
|:---:|:---:|:---:|:---:|
| ![90° square spiral](examples/square-90.svg) | ![72° star spiral](examples/star-72.svg) | ![72° rainbow star](examples/rainbow-72.svg) | ![89° rotating-square rosette](examples/rosette-89.svg) |

## Usage

No install, no build step. Just open the page:

1. Download or clone this repo.
2. Open **`rotator.html`** in any modern browser.
3. Type an angle, adjust the sliders, watch the live preview.
4. Click **Download SVG** to save `rotator.svg`.

> `rotator.html` loads `rotator.js` from the same folder, so keep the two files
> together.

### Controls

| Control | What it does |
|---|---|
| **Angle** | The turn applied after every segment. Try `90` (square), `72` (5-point star), `144` (another star), or odd values like `89` / `73` for dense rosettes. |
| **Turns** | How many symmetric rings to draw — overall density / completeness. |
| **Growth** | How fast each line lengthens. Small = tight and dense; large = open and airy. |
| **Hue** | Base stroke color. |
| **Rainbow** | Rotates the hue along the path so the color shifts as the figure grows. |
| **Dark background** | Fills the background dark (makes rainbow mode pop). |

## How it works

**Growth.** Segment lengths grow linearly: `Lᵢ = 1 + i·g`, where `g` is the
growth slider. With `g = 1` you get the textbook 1, 2, 3, 4… spiral that
produces the cleanest square/star. (The absolute size doesn't matter — the
figure is scaled to fit at the end, so only the growth-to-base ratio matters.)

**When to stop.** Rather than a raw "draw N lines" count — which makes the size
and balance lurch around as you change the angle — Rotator stops on completed
**symmetry**. A turn angle θ gives the figure a rotational symmetry of order:

```
k = 360 / gcd(round(θ), 360)
```

(θ=90 → k=4, θ=72 → k=5, θ=144 → k=5). It then draws `N = turns × k` segments,
so the result is always a whole number of symmetric rings — balanced and
"finished" at every angle. `N` is hard-capped at **2000** so awkward angles
(like 73°, which technically wants k=360) degrade gracefully into a dense
rosette instead of locking up the browser.

**Fit to 8×8".** After the points are generated, the bounding box is scaled
uniformly to fill a 768px box (8 inches at 96dpi) minus a 6% margin, then
centered. The exported SVG header is exactly:

```
width="8in" height="8in" viewBox="0 0 768 768"
```

so it opens and prints at a true 8×8".

## Project layout

| File | Responsibility |
|---|---|
| `rotator.js` | Pure logic (runs in browser **and** Node): `spiralPoints` (geometry + stopping rule), `fitPoints` (scale + center), `buildSvg` / `generateSvg` (SVG serialization). No DOM, no dependencies. |
| `rotator.html` | The UI: controls, live preview, and the download button. Loads `rotator.js`. |
| `test/` | `node:test` unit tests for the generator/fitter/serializer, plus a structural smoke test of the HTML. |
| `examples/` | Sample SVGs shown above. |
| `docs/superpowers/` | Design spec and implementation plan. |

## Development

No dependencies. Tests use Node's built-in test runner (Node 18+):

```bash
node --test
```

## License

MIT
