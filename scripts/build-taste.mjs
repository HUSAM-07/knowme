// Writes taste/knowme/index.html, the knowme brand canvas, from the marks in
// shared/brand.ts and the painter in shared/scene.ts, so the canvas and the app
// never drift. Run: node scripts/build-taste.mjs  (needs esbuild, a dev dependency)
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { BRAND as B, wordmark, appIcon, mark, icon, ICONS, pixelEdge, glyphArt, TONES, cells, K } from '../shared/brand.ts'

const out = new URL('../taste/knowme/index.html', import.meta.url)
// The scene painter, bundled inline so the canvas has no other files.
const sceneJs = execFileSync('npx', ['esbuild', new URL('../shared/scene.ts', import.meta.url).pathname, '--bundle', '--format=iife', '--global-name=KnowmeScene', '--minify', '--log-level=warning']).toString()
const lime = { field: B.lime, pale: '#E7F6BE', glyph: B.ink }

// A big "k" drawn in glyph cells: paper rings on pale cobalt squares, one lime cell come loose.
const glyphK = (() => {
  let s = ''
  K.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== '#') return
    s += `<rect x="${x + 0.05}" y="${y + 0.05}" width=".9" height=".9" fill="#2A3DD6"/><rect x="${x + 0.3}" y="${y + 0.3}" width=".4" height=".4" fill="none" stroke="${B.paper}" stroke-width=".07"/>`
  }))
  s += `<rect x="5.05" y=".05" width=".9" height=".9" fill="${B.lime}"/><circle cx="5.5" cy=".5" r=".18" fill="none" stroke="${B.ink}" stroke-width=".07"/>`
  return `<svg viewBox="0 0 6 5" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`
})()

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Taste · knowme brand</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Inter+Tight:wght@300;400;500&family=Newsreader:opsz,wght@6..72,300;6..72,400&display=swap">
<style>
  :root {
    --taste-ground: ${B.ground};
    --taste-paper: ${B.paper};
    --taste-cream: ${B.cream};
    --taste-ink: ${B.ink};
    --taste-ink-soft: ${B.inkSoft};
    --taste-line: ${B.line};
    --taste-accent: ${B.cobalt};
    --taste-field: ${B.sky};
    --taste-serif: 'Newsreader', 'Times New Roman', serif;
    --taste-sans: 'Inter Tight', 'Helvetica Neue', Arial, sans-serif;
    --taste-body: 'Inter', 'Helvetica Neue', Arial, sans-serif;
    --taste-ease: cubic-bezier(.2,.7,.1,1);
  }
</style>
<script>${sceneJs}</script>
<script src="canvas.js"></script>
</head>
<body>
<!--
TASTE · knowme brand
Source:   nine references supplied by the user (pixel-edged recruiting posters, stamp cards over woodblock prints, a pixel-art garden
          hero, a train-window hero, a classical seascape, glyph-dithered flower and billboard), rebuilt as knowme · captured 2026-12-07
          source.png is the reference: not committed, remove it before sharing
Feels:    editorial calm on white paper; one colour field per frame that crumbles into square cells; every picture is made of pixels
Rules:    - Paper #FFFFFF on ground #F2F2F0; ink #111111 / #686868; cobalt #0A1FCA is the one loud colour, sky #B7DCF7 the field
          - Display serif Newsreader 300 at 92/0.95, -0.02em, centred; poster grotesk Inter Tight 400 at 44/0.96, -0.045em, set left
          - A field's edge crumbles over 3 rows of square cells, each 1/24 of the frame width; 82%, 42%, 16% of cells survive per row
          - Pictures are pixel art shown with crisp pixels, or glyph cells (×, ring, dot, o) in 2 tints of one colour; never smooth
          - Corners 0 on cells, fields, cards and buttons (radius 22 only on the app icon); buttons 40 tall, caps 12/500 +0.04em with →
          - One field colour per frame: sky, blue #5888CC, violet #9C74CF or cobalt; lime #B5E62E only as a single loose cell
Swaps:    the posters' light serif → Newsreader 300; their tight grotesk → Inter Tight; UI sans → Inter (all OFL). The mark, icons,
          garden and glyph art are drawn new in shared/brand.ts and shared/scene.ts. Sizes read off screenshots of posters: ≈ by eye.
Avoid:    soft shadows, rounded cards, gradients outside the painted sky, two field colours touching, smooth illustration or photos
-->

<template id="source" data-name="Source · nine references, the reference (not ours)" data-w="560">
  <style>
    :host { display: block; background: #fff; font: 12px/16px var(--taste-body); color: var(--taste-ink-soft); }
    img { display: block; width: 100%; height: auto; }
    p { margin: 0; padding: 10px 14px 12px; }
  </style>
  <img src="source.png" alt="Contact sheet of the nine references: pixel-edged posters, stamp cards, pixel-art garden, seascape, glyph art">
  <p>source.png · 1200 × 900 contact sheet · nine images supplied by the user</p>
</template>

<template id="palette" data-name="Palette · paper and ink, one cobalt, four fields" data-w="640">
  <style>
    :host { display: block; background: var(--taste-paper); color: var(--taste-ink); font: 12px/17px var(--taste-body); }
    .wrap { padding: 28px; }
    .strip { display: flex; height: 120px; box-shadow: inset 0 0 0 1px var(--taste-line); }
    .keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 16px; margin-top: 22px; }
    .keys i { display: block; height: 30px; margin-bottom: 8px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .08); }
    b { font: 500 12px/17px var(--taste-body); }
    .role { color: var(--taste-ink-soft); }
  </style>
  <div class="wrap">
    <div class="strip">
      <i style="flex:40;background:${B.paper}"></i><i style="flex:20;background:${B.ground}"></i><i style="flex:5;background:${B.cream}"></i>
      <i style="flex:12;background:${B.sky}"></i><i style="flex:6;background:${B.blue}"></i><i style="flex:5;background:${B.violet}"></i>
      <i style="flex:5;background:${B.cobalt}"></i><i style="flex:6;background:${B.ink}"></i><i style="flex:1;background:${B.lime}"></i>
    </div>
    <div class="keys">
      <div><i style="background:${B.paper}"></i><b>${B.paper}</b><div class="role">Paper: page and poster ground</div></div>
      <div><i style="background:${B.ground}"></i><b>${B.ground}</b><div class="role">Ground: around paper, wells</div></div>
      <div><i style="background:${B.cream}"></i><b>${B.cream}</b><div class="role">Cream: stamp cards, notes</div></div>
      <div><i style="background:${B.ink}"></i><b>${B.ink} · ${B.inkSoft}</b><div class="role">Ink and soft ink: type, buttons</div></div>
      <div><i style="background:${B.sky}"></i><b>${B.sky}</b><div class="role">Sky: the field, pixel edges</div></div>
      <div><i style="background:${B.blue}"></i><b>${B.blue}</b><div class="role">Blue: second field</div></div>
      <div><i style="background:${B.violet}"></i><b>${B.violet}</b><div class="role">Violet: alternate field, glyph art</div></div>
      <div><i style="background:${B.cobalt}"></i><b>${B.cobalt}</b><div class="role">Cobalt: mark, links, focus, one loud field</div></div>
      <div><i style="background:${B.lime}"></i><b>${B.lime}</b><div class="role">Lime: one loose cell, never a field</div></div>
      <div><i style="background:${B.line}"></i><b>${B.line}</b><div class="role">Line: hairlines, 1px</div></div>
      <div><i style="background:${B.skyPale}"></i><b>${B.skyPale}</b><div class="role">Sky pale: glyph cells</div></div>
      <div><i style="background:${B.violetPale}"></i><b>${B.violetPale}</b><div class="role">Violet pale: glyph cells</div></div>
    </div>
  </div>
</template>

<template id="fonts" data-name="Fonts · Newsreader, Inter Tight, Inter" data-w="640">
  <style>
    :host { display: block; background: var(--taste-paper); color: var(--taste-ink); }
    .f { display: grid; grid-template-columns: 120px 1fr; gap: 20px; padding: 24px 28px; border-bottom: 1px solid var(--taste-line); }
    .f:last-child { border: 0; }
    .aa { font-size: 92px; line-height: .9; }
    .abc { font-size: 17px; line-height: 24px; letter-spacing: .01em; }
    .w { margin-top: 10px; font: 12px/19px var(--taste-body); color: var(--taste-ink-soft); }
    .w span { color: var(--taste-ink); font-size: 15px; }
    .n { font: 500 12px/16px var(--taste-body); color: var(--taste-ink); margin-bottom: 6px; }
  </style>
  <div class="f" style="font-family:var(--taste-serif)">
    <div class="aa" style="font-weight:300">Aa</div>
    <div><div class="n">Newsreader · display serif · swap for the posters' light serif</div>
      <div class="abc" style="font-weight:300">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789</div>
      <div class="w"><span style="font-family:var(--taste-serif);font-weight:300">300 Light</span> · display headlines, quotes</div></div>
  </div>
  <div class="f" style="font-family:var(--taste-sans)">
    <div class="aa" style="font-weight:400;letter-spacing:-.045em">Aa</div>
    <div><div class="n">Inter Tight · poster grotesk and wordmark</div>
      <div class="abc" style="letter-spacing:-.02em">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789</div>
      <div class="w"><span style="font-family:var(--taste-sans);font-weight:300">300 Light</span> · numerals ·
        <span style="font-family:var(--taste-sans);font-weight:400">400 Regular</span> · poster lines ·
        <span style="font-family:var(--taste-sans);font-weight:500">500 Medium</span> · headings, wordmark</div></div>
  </div>
  <div class="f" style="font-family:var(--taste-body)">
    <div class="aa" style="font-weight:400;letter-spacing:-.03em">Aa</div>
    <div><div class="n">Inter · interface and body</div>
      <div class="abc">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789</div>
      <div class="w"><span style="font-weight:400">400 Regular</span> · body, captions ·
        <span style="font-weight:500">500 Medium</span> · labels, buttons</div></div>
  </div>
</template>

<template id="type-scale" data-name="Type scale · serif display down to the caps label" data-w="680">
  <style>
    :host { display: block; background: var(--taste-paper); color: var(--taste-ink); padding: 26px 28px 30px; }
    .r { display: grid; gap: 6px; padding: 14px 0; border-bottom: 1px solid var(--taste-line); }
    .r:last-child { border: 0; }
    small { font: 11px/14px var(--taste-body); color: var(--taste-ink-soft); }
  </style>
  <div class="r"><div style="font:300 72px/.95 var(--taste-serif);letter-spacing:-.02em">Hand it over once.</div><small>display · Newsreader 300 · 72/68 · −0.02em</small></div>
  <div class="r"><div style="font:400 44px/.96 var(--taste-sans);letter-spacing:-.045em">Meet once.<br>Stay found.</div><small>poster · Inter Tight 400 · 44/42 · −0.045em</small></div>
  <div class="r"><div style="font:300 40px/1 var(--taste-sans);letter-spacing:-.02em">03</div><small>numeral · Inter Tight 300 · 40/40 · −0.02em</small></div>
  <div class="r"><div style="font:500 24px/27px var(--taste-sans);letter-spacing:-.02em">Your card, kept current.</div><small>heading · Inter Tight 500 · 24/27 · −0.02em</small></div>
  <div class="r"><div style="font:400 15px/22px var(--taste-body);letter-spacing:-.005em">Change a title or a link and every copy updates, the ones in Wallets included.</div><small>body · Inter 400 · 15/22 · −0.005em</small></div>
  <div class="r"><div style="font:400 13px/18px var(--taste-body);color:var(--taste-ink-soft)">Seen 41 times this week, mostly in Lisbon.</div><small>caption · Inter 400 · 13/18 · #686868</small></div>
  <div class="r"><div style="font:500 12px/16px var(--taste-body);letter-spacing:.04em">SEE THE CARDS →</div><small>label · Inter 500 · 12/16 · +0.04em · caps</small></div>
</template>

<template id="signature" data-name="Signature · the garden: a card on a plinth, under the serif" data-w="960">
  <style>
    :host { display: block; background: var(--taste-paper); color: var(--taste-ink); }
    .top { text-align: center; padding: 34px 40px 30px; }
    .top .wm { width: 30px; margin: 0 auto 34px; }
    @media (prefers-reduced-motion: reduce) { button { transition: none } }
    h1 { margin: 0; font: 300 92px/.95 var(--taste-serif); letter-spacing: -.02em; }
    .top p { margin: 18px 0 0; font: 400 15px/22px var(--taste-body); }
    .band { position: relative; height: 430px; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; display: block; }
    .edge { position: absolute; left: 0; right: 0; display: block; }
    .edge svg { display: block; width: 100%; height: auto; }
    .edge.t { top: -1px; } .edge.b { bottom: -1px; }
    .foot { display: grid; grid-template-columns: 1fr 1fr auto; gap: 40px; align-items: end; padding: 30px 40px 36px; }
    .foot .l { font: 400 22px/1.05 var(--taste-sans); letter-spacing: -.035em; }
    .foot .m { font: 400 13px/18px var(--taste-body); color: var(--taste-ink-soft); }
    button { all: unset; cursor: pointer; height: 40px; padding: 0 18px; display: inline-flex; align-items: center; background: var(--taste-ink); color: var(--taste-paper); font: 500 12px/1 var(--taste-body); letter-spacing: .04em; transition: background 120ms var(--taste-ease); }
    button:hover { background: var(--taste-accent); }
    button:active { transform: translateY(1px); }
    button:focus-visible { outline: 2px solid var(--taste-accent); outline-offset: 2px; }
    .pause { position: absolute; right: 14px; top: 56px; height: 26px; padding: 0 10px; font-size: 11px; background: var(--taste-paper); color: var(--taste-ink); }
    .pause:hover { background: var(--taste-paper); text-decoration: underline; }
  </style>
  <div class="top">
    <div class="wm">${mark()}</div>
    <h1>Be easy to know.</h1>
    <p>Your card, your links and a QR code. In their Wallet, always current.</p>
  </div>
  <div class="band">
    <canvas aria-label="Pixel garden: cypresses, a column, clouds over a rose mountain and the sea, a business card standing on a stone plinth"></canvas>
    <span class="edge t">${pixelEdge({ cols: 24, rows: 3, color: B.paper, seed: 11, side: 'bottom' })}</span>
    <span class="edge b">${pixelEdge({ cols: 24, rows: 3, color: B.paper, seed: 4, side: 'top' })}</span>
    <button class="pause" type="button">PAUSE</button>
  </div>
  <div class="foot">
    <div class="l">Meet once.<br>Stay found.</div>
    <div class="m">One card with your name, your links and a QR on our domain. Point it anywhere, change it any time; the printed code keeps working.</div>
    <button type="button">MAKE YOUR CARD →</button>
  </div>
</template>
<script>
taste.setup('signature', (root) => {
  const cv = root.querySelector('canvas'), btn = root.querySelector('.pause')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let paused = still, t = 3, raf = 0, last = 0
  const draw = () => {
    const b = KnowmeScene.sceneBuffer(cv.clientWidth / Math.max(1, cv.clientHeight), 150)
    if (cv.width !== b.width || cv.height !== b.height) { cv.width = b.width; cv.height = b.height }
    const g = cv.getContext('2d'), im = g.createImageData(b.width, b.height)
    KnowmeScene.paintScene(im, t); g.putImageData(im, 0, 0)
  }
  const tick = (now) => { raf = requestAnimationFrame(tick); if (paused || now - last < 160) return; last = now; t += 0.16; draw() }
  const ro = new ResizeObserver(draw); ro.observe(cv); draw(); raf = requestAnimationFrame(tick)
  btn.textContent = paused ? 'PLAY' : 'PAUSE'
  btn.onclick = () => { paused = !paused; btn.textContent = paused ? 'PLAY' : 'PAUSE' }
  return () => { cancelAnimationFrame(raf); ro.disconnect() }
})
</script>

<template id="wordmark" data-name="Wordmark · the pixel k and knowme, three grounds" data-w="560">
  <style>
    :host { display: grid; grid-template-columns: 1fr 1fr; background: var(--taste-ground); gap: 1px; }
    .t { display: grid; place-items: center; height: 150px; background: var(--taste-paper); }
    .t.big { grid-column: span 2; height: 190px; }
    .t.big svg { width: 300px; }
    .t svg { width: 190px; height: auto; }
    .icons { display: flex; gap: 22px; align-items: end; }
    .icons svg { width: 64px; } .icons .s svg { width: 40px; }
    .mk svg { width: 60px; }
  </style>
  <div class="t big">${wordmark({ title: 'knowme wordmark in ink with the cobalt mark' })}</div>
  <div class="t" style="background:${B.cobalt}">${wordmark({ color: B.paper, markColor: B.paper, title: 'knowme wordmark on cobalt' })}</div>
  <div class="t" style="background:${B.ink}">${wordmark({ color: B.paper, markColor: B.sky, title: 'knowme wordmark on ink' })}</div>
  <div class="t"><div class="icons">${appIcon({ radius: 22, title: 'app icon' })}<span class="s">${appIcon({ radius: 22 })}</span></div></div>
  <div class="t" style="background:${B.sky}"><span class="mk">${mark({ color: B.cobalt, loose: B.paper, title: 'the mark alone' })}</span></div>
</template>

<template id="pixel-edge" data-name="Pixel edge · a field crumbling into paper" data-w="640">
  <style>
    :host { display: block; background: var(--taste-paper); padding: 28px 0 30px; }
    .f { height: 70px; } .e svg { display: block; width: 100%; height: auto; }
    .gap { height: 34px; }
  </style>
  <div class="e">${pixelEdge({ cols: 24, rows: 3, color: B.sky, seed: 3 })}</div><div class="f" style="background:${B.sky}"></div>
  <div class="gap"></div>
  <div class="f" style="background:${B.violet}"></div><div class="e">${pixelEdge({ cols: 24, rows: 3, color: B.violet, seed: 21, side: 'bottom' })}</div>
  <div class="gap"></div>
  <div class="e">${pixelEdge({ cols: 24, rows: 2, color: B.cobalt, seed: 8 })}</div><div class="f" style="background:${B.cobalt};height:46px"></div>
</template>

<template id="glyph-art" data-name="Glyph art · a card and a garden in glyph cells" data-w="640">
  <style>
    :host { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--taste-ground); }
    .t { background: ${B.paper}; padding: 14px; }
    .t svg { display: block; width: 100%; height: auto; }
  </style>
  <div class="t">${glyphArt('card', { cols: 30, rows: 24, tones: [TONES.sky, TONES.ink, TONES.cobalt], title: 'A tilted business card drawn in glyph cells' })}</div>
  <div class="t" style="background:#FFF9F4">${glyphArt('cypress', { cols: 30, rows: 24, tones: [TONES.ink, TONES.violet, lime], title: 'Cypresses, a column and a low sun in glyph cells' })}</div>
</template>

<template id="button" data-name="Button · ink, notched cobalt and line; rest, hover, press, focus" data-w="600">
  <style>
    :host { display: block; background: var(--taste-paper); padding: 24px 28px 28px; font: 11px/14px var(--taste-body); color: var(--taste-ink-soft); }
    .g { display: grid; grid-template-columns: 64px repeat(3, 1fr); gap: 16px 18px; align-items: center; }
    .b { all: unset; box-sizing: border-box; cursor: pointer; height: 40px; padding: 0 18px; display: inline-flex; align-items: center; gap: 8px; white-space: nowrap;
      font: 500 12px/1 var(--taste-body); letter-spacing: .04em; transition: background 120ms var(--taste-ease), color 120ms var(--taste-ease); }
    .ink { background: var(--taste-ink); color: var(--taste-paper); }
    .ink:hover, .ink.h { background: var(--taste-accent); }
    /* Notched: one paper cell knocked out of each corner, so the button reads as built from cells. */
    .notch { --c: var(--taste-paper); color: var(--taste-paper); background-color: var(--taste-accent);
      background-image: linear-gradient(var(--c), var(--c)), linear-gradient(var(--c), var(--c)), linear-gradient(var(--c), var(--c)), linear-gradient(var(--c), var(--c));
      background-size: 4px 4px; background-repeat: no-repeat; background-position: 0 0, 100% 0, 0 100%, 100% 100%; }
    .notch:hover, .notch.h { background: ${B.blue}; }
    .line { background: var(--taste-paper); color: var(--taste-ink); box-shadow: inset 0 0 0 1px var(--taste-ink); }
    .line:hover, .line.h { background: var(--taste-ink); color: var(--taste-paper); }
    .b:active, .b.p { transform: translateY(1px); }
    .ink:active, .ink.p { background: #000; } .notch:active, .notch.p { background: #0817A0; }
    .b:focus-visible, .b.f { outline: 2px solid var(--taste-accent); outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) { .b { transition: none } }
  </style>
  <div class="g">
    <span>rest</span><span><button class="b ink">MAKE YOUR CARD →</button></span><span><button class="b notch">ADD TO WALLET →</button></span><span><button class="b line">SIGN IN</button></span>
    <span>hover</span><span><button class="b ink h">MAKE YOUR CARD →</button></span><span><button class="b notch h">ADD TO WALLET →</button></span><span><button class="b line h">SIGN IN</button></span>
    <span>press</span><span><button class="b ink h p">MAKE YOUR CARD →</button></span><span><button class="b notch p">ADD TO WALLET →</button></span><span><button class="b line h p">SIGN IN</button></span>
    <span>focus</span><span><button class="b ink f">MAKE YOUR CARD →</button></span><span><button class="b notch f">ADD TO WALLET →</button></span><span><button class="b line f">SIGN IN</button></span>
  </div>
</template>

<template id="stamp" data-name="Stamp card · perforated cream note with a numbered line" data-w="340">
  <style>
    :host { display: grid; place-items: center; background: #151716; padding: 30px 0; }
    .stamp { width: 270px; padding: 5px; background: radial-gradient(circle at 5px 5px, #151716 2.6px, var(--taste-cream) 3px) -5px -5px / 10px 10px; }
    .in { background: var(--taste-cream); color: var(--taste-ink); }
    .head { display: flex; justify-content: space-between; align-items: start; padding: 18px 18px 0; }
    .head .mk { width: 34px; }
    .num { font: 300 40px/1 var(--taste-sans); letter-spacing: -.02em; }
    h3 { margin: 62px 18px 6px; font: 500 22px/1.1 var(--taste-sans); letter-spacing: -.02em; }
    p { margin: 0 18px 18px; font: 400 12.5px/17px var(--taste-body); color: var(--taste-ink-soft); }
    .art { background: #FFF9F4; padding: 8px 6px 4px; }
    .art svg { display: block; width: 100%; height: auto; }
  </style>
  <div class="stamp"><div class="in">
    <div class="head"><span class="mk">${mark({ color: B.ink, loose: 'none' })}</span><span class="num">01</span></div>
    <h3>Your card,<br>kept current.</h3>
    <p>Change a line once and every copy updates, the ones in Wallets included.</p>
    <div class="art">${glyphArt('bloom', { cols: 26, rows: 20, title: 'A five-petal bloom in violet glyph cells' })}</div>
  </div></div>
</template>

<template id="icons" data-name="Icons · 9 by 9 pixel set, drawn at whole cells" data-w="520">
  <style>
    :host { display: block; background: var(--taste-paper); padding: 24px 26px; color: var(--taste-ink); }
    .g { display: grid; grid-template-columns: repeat(6, 1fr); gap: 18px 10px; }
    .i { display: grid; justify-items: center; gap: 8px; font: 11px/14px var(--taste-body); color: var(--taste-ink-soft); }
    .i svg { display: block; }
    .row { display: flex; gap: 18px; align-items: end; margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--taste-line); color: var(--taste-accent); }
  </style>
  <div class="g">${ICONS.map((n) => `<div class="i">${icon(n, { size: 36 })}<span>${n}</span></div>`).join('')}</div>
  <div class="row">${icon('wallet', { size: 72 })}${icon('wallet', { size: 36 })}${icon('wallet', { size: 18 })}</div>
</template>

<template id="motion" data-name="Motion · the pixel dissolve between two states" data-w="420">
  <style>
    :host { display: grid; place-items: center; background: var(--taste-ground); padding: 28px 0; }
    .tile { position: relative; width: 340px; height: 170px; background: var(--taste-paper); overflow: hidden; }
    .face { position: absolute; inset: 0; padding: 20px 22px; display: grid; align-content: space-between; color: var(--taste-ink); transition: opacity 200ms var(--taste-ease); }
    .face small { font: 11px/14px var(--taste-body); color: var(--taste-ink-soft); letter-spacing: .04em; }
    .face b { font: 400 44px/1 var(--taste-sans); letter-spacing: -.045em; }
    .face span { font: 400 13px/18px var(--taste-body); }
    .face .live { color: var(--taste-accent); }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; }
    button { position: absolute; right: 8px; bottom: 8px; all: unset; font: 500 10px/1 var(--taste-body); letter-spacing: .04em; cursor: pointer; color: var(--taste-ink-soft); }
    button:focus-visible { outline: 2px solid var(--taste-accent); }
    @media (prefers-reduced-motion: reduce) { canvas { display: none } }
  </style>
  <div class="tile">
    <div class="face a"><small>PUBLISH CARD</small><b>c/ana</b><span>Ready. QR opens your page.</span></div>
    <div class="face b" style="opacity:0"><small class="live">■ LIVE ON KNOWME</small><b>24 scans</b><span>Seen in Lisbon, Porto and Madrid.</span></div>
    <canvas width="68" height="34"></canvas>
  </div>
  <button type="button" style="position:relative;margin-top:10px">PAUSE</button>
</template>
<script>
taste.setup('motion', (root) => {
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), a = root.querySelector('.a'), b = root.querySelector('.b'), btn = root.querySelector('button')
  const cols = ['${B.cobalt}', '${B.sky}', '${B.violet}', '${B.blue}', '${B.lime}']
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let showB = still, start = performance.now(), raf = 0, paused = false
  a.style.opacity = showB ? 0 : 1; b.style.opacity = showB ? 1 : 0
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    if (still || paused) return
    const t = (now - start) / 1100
    g.clearRect(0, 0, 68, 34)
    if (t > 3.2) { start = now; return }
    if (t > 1) return
    if (t > 0.45) { a.style.opacity = showB ? 1 : 0; b.style.opacity = showB ? 0 : 1 }
    if (t > 0.99) showB = !showB
    for (let y = 0; y < 34; y++) for (let x = 0; x < 68; x++) {
      const n = hash(x, y), sweep = x / 68 * 0.35
      const on = t > sweep + n * 0.2 && t < sweep + 0.4 + n * 0.25
      if (!on) continue
      g.fillStyle = cols[Math.floor(hash(y, x) * (n > 0.97 ? 5 : 4))]
      g.fillRect(x, y, 1, 1)
    }
  }
  raf = requestAnimationFrame(frame)
  btn.onclick = () => { paused = !paused; btn.textContent = paused ? 'PLAY' : 'PAUSE' }
  return () => cancelAnimationFrame(raf)
})
</script>

<template id="application" data-name="Application · social post, 4:5 on cobalt" data-w="480">
  <style>
    :host { display: block; background: var(--taste-ground); }
    .post { aspect-ratio: 4 / 5; background: var(--taste-accent); color: var(--taste-paper); position: relative; overflow: hidden; }
    .wm { position: absolute; left: 34px; top: 32px; width: 28px; }
    .no { position: absolute; right: 34px; top: 26px; font: 300 32px/1 var(--taste-sans); letter-spacing: -.02em; }
    h2 { position: absolute; left: 34px; right: 34px; top: 92px; margin: 0; font: 300 50px/.95 var(--taste-serif); letter-spacing: -.02em; }
    .k { position: absolute; left: 34px; width: 228px; bottom: 112px; }
    .edge { position: absolute; left: 0; right: 0; bottom: 70px; } .edge svg { display: block; width: 100%; height: auto; }
    .foot { position: absolute; left: 0; right: 0; bottom: 0; height: 71px; background: var(--taste-paper); color: var(--taste-ink); display: flex; justify-content: space-between; align-items: center; padding: 0 34px; font: 400 12px/16px var(--taste-body); }
    .foot b { font: 500 11px/1 var(--taste-body); letter-spacing: .04em; background: var(--taste-ink); color: var(--taste-paper); padding: 10px 12px; }
  </style>
  <div class="post">
    <div class="wm">${mark({ color: B.paper, loose: B.lime })}</div>
    <div class="no">04</div>
    <h2>A card that lives in their Wallet.</h2>
    <div class="k">${glyphK}</div>
    <div class="edge">${pixelEdge({ cols: 20, rows: 3, color: B.paper, seed: 31 })}</div>
    <div class="foot"><span>knowme.shipwith.si</span><b>MAKE YOURS →</b></div>
  </div>
</template>
</body>
</html>
`
writeFileSync(out, html)
console.log('wrote', out.pathname)
