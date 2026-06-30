# Rotating-Spiral SVG Generator — Design

**Date:** 2026-06-30
**Status:** Approved (brainstorming)

## Summary

A single self-contained HTML page that generates SVG patterns from a "turtle-graphics
spiral" (spirolateral). The pen starts at the center, draws a segment, turns by a
user-entered angle, draws a slightly longer segment connected tip-to-tail, and repeats.
Because the turn angle divides into 360°, the figure closes into a balanced, growing
shape: ~90° → a growing square spiral, ~72° → a growing 5-pointed star. The final SVG
is scaled and centered to fit nicely in an 8×8 inch image.

## Goals

- One angle in → a complete, balanced figure out, at every angle.
- Visually interesting defaults for line growth and a smart stopping rule (no manual
  "draw N lines" guessing).
- Always fits an 8×8" image regardless of parameters.
- Self-contained `rotator.html` — no build step, no dependencies, opens in any browser.

## Non-Goals (YAGNI)

- Geometric/exponential growth curves (nautilus look) — loses the square/star reading.
- Full control panel exposing every parameter.
- Saving/loading presets, animation, multi-figure compositions.

## Geometry (the engine)

A turtle walks from the origin:

- Start at origin `(0, 0)`, heading straight up, base length `L₀ = 1`.
- For step `i = 0, 1, 2, …`:
  1. Draw a segment of length `Lᵢ` in the current heading direction.
  2. Move to the segment's endpoint (tip-to-tail).
  3. Turn by the user angle `θ`.
  4. The next segment is longer.

All points are collected into one connected path. Tip-to-tail connection (not separate
rays from the center) is what produces the square/star shapes.

### Growth curve

Linear: `Lᵢ = 1 + i · g`.

- Default `g = 1` → the textbook 1, 2, 3, 4… spiral, the cleanest square/star.
- Small `g` → tight, dense, near-circular envelope.
- Large `g` → open, airy arms.

Absolute base length is irrelevant because the figure is scaled-to-fit at the end; only
the ratio of growth-to-base matters, which is exactly what `g` captures.

## Stopping rule (symmetry-based)

Rather than a raw segment count (which makes size and balance lurch as the angle
changes), stop on completed symmetry:

- A turn angle `θ` gives rotational symmetry of order **`k = 360 / gcd(round(θ), 360)`**.
  - θ=90 → k=4; θ=72 → k=5; θ=144 → k=5.
- Draw **`N = turns × k`** segments → always a whole number of symmetric rings, so the
  figure looks balanced and "finished" at every angle.
- A **`turns`** control (default ~10) sets density / number of rings.
- **Hard cap `N ≤ 2000`**: oddball angles like 73° (which technically want k=360)
  degrade gracefully into a dense rosette instead of locking up the browser. Scale-to-fit
  guarantees it still fits.

Edge cases:
- `gcd` uses `round(θ)` so near-integer angles behave predictably.
- θ that is a multiple of 360 (or 0) → degenerate (straight line / single direction);
  clamp/guard so `k` and `N` stay sane (k falls back to a small value, capped by N).

## Fit-to-8×8

After generating all points:

1. Compute the bounding box of the point set.
2. Scale uniformly so the larger bbox dimension fills a 768×768 box (8in @ 96dpi) minus
   a ~6% margin.
3. Translate so the bbox center sits at the image center (384, 384).

SVG header: `width="8in" height="8in" viewBox="0 0 768 768"`, so it opens/prints at a
true 8×8".

## UI & visual defaults (single `rotator.html`)

Controls:
- **Angle** — number input, the primary control.
- **Turns** — slider, density / completeness (default ~10).
- **Growth (`g`)** — slider, tight ↔ airy (default 1).
- **Color** — a hue picker plus a **"rainbow" toggle**:
  - Off (default): single clean stroke, emitted as one `<path>` (tiny file).
  - On: hue rotates along the path length for a glowing gradient, emitted as per-segment
    colored line elements.

Other:
- Live SVG **preview** that re-renders on any control change.
- **Download SVG** button (serializes the current SVG to a downloadable file).
- Thin constant stroke; white/transparent background by default.

## Architecture

One file, `rotator.html`, with three clearly separated pieces:

1. **Generator** — `(angle, turns, growth) → Array<Point>`. Pure geometry; no DOM.
   Includes the symmetry/stopping logic and the `N ≤ 2000` cap.
2. **Fitter** — `(points, {rainbow, hue}) → { svgString }`. Computes bbox, scales/centers
   to the 768×768 viewBox, and serializes the SVG (single path, or per-segment colored
   lines when rainbow is on). Pure; no DOM beyond string building.
3. **UI glue** — reads controls, calls Generator → Fitter, injects the preview, wires the
   Download button.

Each piece is independently understandable and testable: the Generator can be checked by
asserting point counts and known coordinates; the Fitter by asserting the output bbox
fits the viewBox.

## Testing

- Generator: for θ=90, turns=1 → N=4 and the four points trace a known right-angle
  spiral; for θ=72, turns=1 → N=5. Cap holds for θ=73.
- Fitter: output coordinates all fall within `[0, 768]` with the expected margin; figure
  is centered.
- Manual: open `rotator.html`, sweep the angle, confirm ~90° reads as a growing square
  and ~72° as a growing star, and that Download produces a valid 8×8" SVG.
