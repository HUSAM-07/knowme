---
name: dither-icons
description: Draw icons in the dither style, one ink with a round 1.5 outline and a halftone body of square dots (Bayer 8×8) lit from the top left, as SVG files or React components. Use when asked for dither, halftone, dotted or bitmap-shaded icons, when adding or replacing icons in knowme, or when an icon must sit beside the pixel-edge brand art.
---

# Dither icons

Each icon is drawn once, as geometry on a 24 grid, and `dither.mjs` renders it. Nobody places
dots by hand: the script fills each body with dots, keeps them clear of every line, and shades
them from the light.

```
.claude/skills/dither-icons/
  dither.mjs           the renderer, library and CLI, no dependencies
  examples/knowme.mjs  knowme's set: card, wallet, qr, scan, share, globe, phone, mail, user,
                       edit, stats, views, week
```

## The style, in numbers

| Part | Rule |
| --- | --- |
| Grid | `viewBox="0 0 24 24"`. Keep the drawing inside 2.5–21.5; nothing touches the edge. |
| Ink | One colour, `currentColor`, for every mark. No second colour, opacity, gradient or shadow. |
| Outline | 1.5 wide, `stroke-linecap` and `stroke-linejoin` round. Corner radii 1.5–3: never sharp boxes. |
| Body | Square dots 0.5 × 0.5 (48 across), on fixed grid positions, with `shape-rendering="crispEdges"`. |
| Threshold | Ordered Bayer 8×8, indexed by the dot's grid position, so the pattern lines up across icons. |
| Light | Comes from the top left, mostly downward (`light: [0.5, 1]`). Coverage runs from 8% where it lands to 100% in the deepest shade. |
| Clearance | A dot's edge stays 1 clear of every line's edge, so its centre is at least 2 from the line's centre. That gap is what lets a check, flap or pip read over the halftone. |
| Fills | Only small solid marks: a pip, a dot, a key bit. No large solid areas; large areas take the halftone. |

The source page also builds stroke-only icons (plus, close, arrows) with no body: those are fine.
Any shape you want to look solid gets a body.

## 1. Draw the spec

A spec is one object per icon. Every value is SVG path data on the 24 grid. Use the helpers
`circle`, `ellipse`, `rect(x, y, w, h, r)` and `line([x, y], …)`.

```js
// icons.mjs
export default ({ circle, rect, line }) => {
  const mail = rect(2.75, 5.25, 18.5, 13.5, 2.75)
  return [
    { name: 'mail', body: mail, stroke: [mail, 'M3.5 7.25L10.55 12.4Q12 13.45 13.45 12.4L20.5 7.25'] },
    { name: 'views', body: eye, stroke: [eye, circle(12, 12, 3.25)], fill: circle(12, 12, 1.1), gap: 0.75 },
  ]
}
```

| Key | Means |
| --- | --- |
| `body` | Regions that take the halftone (filled, nonzero). It is usually the same path as the outer stroke. |
| `stroke` | Every line: the outline first, then inner lines (a flap, a check, text lines). Each inner line cuts a clear channel through the dots. |
| `fill` | Small solid marks. Dots keep `gap` away from them. |
| `hole` | Regions with no dots, such as a ring's centre. |
| `gap` | Clearance override, edge to edge. Use 0.5–0.75 when a body is under ~6 units wide, or the dots vanish. |
| `light`, `tone` | Per-icon overrides of the light direction and the coverage ramp. Rarely needed. |

Drawing rules that keep the set coherent:

- Main silhouettes span 16–18.5 units. A narrow object, such as a phone, spans 11–12 wide but the
  full height.
- Allow two or three inner lines at most. Each takes a 4-wide strip out of the halftone, and
  with more the body reads as noise.
- A body narrower than 6 units needs `gap: 0.5`. Below 5, drop the body: draw it as an outline or
  as a solid `fill`.
- Put paths on quarter units (x.25, x.5, x.75) so strokes land on whole pixels at 24 and 48.
- Draw new shapes. Never trace another icon set's paths.

## 2. Render

```bash
node .claude/skills/dither-icons/dither.mjs icons.mjs --sheet /tmp/dither-sheet.html
```

| Flag | Writes |
| --- | --- |
| `--svg <dir>` | One `<name>.svg` per icon, titled for accessibility. |
| `--tsx <file>` | One React module: `Dither<Name>Icon` components with `size` and `title` props, plus a `DITHER_ICONS` map. |
| `--sheet <file>` | A contact sheet: each icon at 96, 16, 24, 32 and 48 on dark, light, cobalt and ground. |
| `--stroke`, `--cell`, `--gap`, `--light x,y`, `--tone lo,hi`, `--prefix` | Set-wide overrides. |

Use it as a library too, in Node or the browser:
`import { ditherIcon } from './dither.mjs'`, then `ditherIcon(spec).svg({ width: 48, title })`.

## 3. Check

Shoot the sheet with headless Chrome and look at it:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --window-size=1400,1300 --screenshot=/tmp/dither-sheet.png file:///tmp/dither-sheet.html
```

- **At 48:** every body shows a visible ramp, sparse at the top left and dense at the bottom
  right, and a clear ring inside each outline.
- **At 24:** the silhouette alone names the icon. If it doesn't, simplify the inner lines.
- **At 16:** the body reads as a mid-grey fill. If the shape turns to mush, drop inner lines
  rather than shrinking the dots.
- **Dot count:** under 30, it will look empty, so lower `gap` or widen the body. Over 260 on a
  card-sized body, it is heavy, so check the `tone` override.
- **Ground:** on dark, light and cobalt the icon is the same one ink. Nothing is hard-coded white
  or black.

## 4. Use in knowme

Generate into the app, then import the components:

```bash
node .claude/skills/dither-icons/dither.mjs .claude/skills/dither-icons/examples/knowme.mjs --tsx src/components/DitherIcons.tsx
```

- Size them 18–20 in buttons and rows, 24 in lists, 36–48 in feature stamps and empty states.
  Colour comes from CSS `color`: ink `#111` on paper, paper `#fff` on cobalt `#0A1FCA`.
- Keep the 9×9 pixel `Icon` (shared/brand.ts) for brand marks. Dither icons are for UI affordances.
  Don't mix the two styles in one row.
- Give a standalone icon a `title`. Decorative icons stay `aria-hidden` (the default).
- The taste canvas `taste/dither-icons/index.html` shows the full style: tiles, states, ramp and
  anatomy.
