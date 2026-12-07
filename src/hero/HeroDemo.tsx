import { useEffect, useState } from 'react'
import { Stage, type Act } from '../kit'
import { Morph } from './Morph'
import { CardArt } from '../components/CardArt'
import { qrGroup, SAMPLE, templateById } from '../../shared/card'
import './hero.css'

// Hero: a card gets published and lands in Wallet, told the way the reference
// video tells it. Three dark tiles; each change is the rainbow dot dissolve.
// Beats: Publish is pressed and the publish tile resolves to Live; scans roll
// up; Add to Wallet is pressed and the card tile resolves to the pass; the
// activity pill resolves to a saved contact. Hold, then all three dissolve
// back together (the dissolve is the reset's visible cause).

type S = { a: 0 | 1; b: 0 | 1; c: 0 | 1; press: '' | 'a' | 'b'; scans: number }
const initial: S = { a: 0, b: 0, c: 0, press: '', scans: 0 }
const poster: S = { a: 1, b: 1, c: 1, press: '', scans: 24 }

async function script(x: Act<S>) {
  await x.wait(1300)
  x.mark('publish')
  x.put({ press: 'b' })
  await x.wait(220)
  x.put({ press: '', b: 1 })
  await x.wait(900)
  for (const n of [3, 9, 16, 24]) { x.put({ scans: n }); await x.wait(260) }
  await x.wait(300)
  x.mark('wallet')
  x.put({ press: 'a' })
  await x.wait(220)
  x.put({ press: '', a: 1 })
  await x.wait(1300)
  x.mark('saved')
  x.put({ c: 1 })
  await x.wait(3000)
  x.mark('reset')
  x.put({ a: 0, b: 0, c: 0 })
  await x.wait(700)
  x.put({ scans: 0 })
  await x.wait(900)
}

const CHECK = [
  '..#####..',
  '.#######.',
  '#########',
  '#######.#',
  '#.###.###',
  '##.#.####',
  '###.#####',
  '.#######.',
  '..#####..',
]
function DotCheck() {
  return (
    <svg className="dot-check" viewBox="0 0 9 9" aria-hidden>
      {CHECK.flatMap((r, y) => r.split('').map((ch, x) => ch === '#' ? <rect key={`${x}-${y}`} x={x + 0.1} y={y + 0.1} width={0.8} height={0.8} rx={0.15} /> : null))}
    </svg>
  )
}

function MiniQr() {
  return <svg viewBox="0 0 120 120" className="mini-qr" aria-hidden dangerouslySetInnerHTML={{ __html: qrGroup('https://knowme.shipwith.si/q/ana', 0, 0, 120, '#111111') }} />
}

const Avatar = ({ i, c }: { i: string; c: string }) => <span className="hd-av" style={{ background: c }}>{i}</span>

function TileA({ s }: { s: S }) {
  return (
    <Morph k={s.a} className="hd-tile hd-a">
      {s.a === 0 ? (
        <div className="hd-pad hd-col">
          <div className="hd-head"><span>Your card</span><span className="dim">knowme</span></div>
          <div className="hd-cardart"><CardArt content={SAMPLE} design={templateById('aura').defaults} qrUrl="https://knowme.shipwith.si/q/ana" /></div>
          <div className="hd-who"><b>Ana Ribeiro</b><span>Product Designer</span></div>
          <button className="hd-btn light" data-pressed={s.press === 'a' || undefined}>Add to Wallet</button>
        </div>
      ) : (
        <div className="hd-pad hd-col">
          <DotCheck />
          <div className="hd-sub center">Wallet pass · Ana Ribeiro</div>
          <div className="hd-big center"><span className="doto">09:41</span><small>added</small></div>
          <div className="hd-well hd-grid3">
            <span><small>Role</small>Design</span>
            <span><small>City</small>Lisbon</span>
            <span><small>Scans</small>{s.scans}</span>
          </div>
          <div className="hd-qrrow"><MiniQr /><span>Scan to open<br /><b>/c/ana</b></span></div>
          <button className="hd-btn">Open in Wallet</button>
        </div>
      )}
    </Morph>
  )
}

function TileB({ s }: { s: S }) {
  return (
    <Morph k={s.b} className="hd-tile hd-b" delay={s.b === 0 ? 140 : 0}>
      {s.b === 0 ? (
        <div className="hd-pad hd-col">
          <div className="hd-head"><span>Publish card</span><span className="dim">knowme</span></div>
          <div className="hd-big"><span className="doto">c/ana</span><small>ready</small></div>
          <div className="hd-well">
            <div className="hd-row"><span>Template</span><b>Aura</b></div>
            <div className="hd-row"><span>QR opens</span><b>My page</b></div>
            <div className="hd-row"><span>Apple Wallet</span><b>Pass ready</b></div>
          </div>
          <button className="hd-btn light" data-pressed={s.press === 'b' || undefined}>Publish card</button>
        </div>
      ) : (
        <div className="hd-pad hd-col">
          <div className="hd-head"><span><i className="hd-live" />Live on knowme</span><span className="dim">Took 2 min</span></div>
          <div className="hd-big"><span className="doto">{String(s.scans).padStart(2, '0')}</span><small>scans</small></div>
          <div className="hd-well">
            <div className="hd-row"><span>Page views</span><b>{128 + s.scans * 2}</b></div>
            <div className="hd-row"><span>Wallet adds</span><b>{Math.round(s.scans * 1.3)}</b></div>
            <div className="hd-row"><span>Contacts saved</span><b>{Math.round(s.scans * 0.6)}</b></div>
          </div>
          <button className="hd-btn">Open page</button>
        </div>
      )}
    </Morph>
  )
}

function Pill({ s }: { s: S }) {
  return (
    <Morph k={s.c} className="hd-tile hd-pill" radius={0} delay={s.c === 0 ? 280 : 0}>
      {s.c === 0 ? (
        <div className="hd-pillrow">
          <span className="hd-face"><Avatar i="M" c="#B7DCF7" /><Avatar i="L" c="#DCCBF2" /><Avatar i="B" c="#B5E62E" /></span>
          <span className="hd-pilltext"><b>3 people viewed you</b><small>Mia, Leo and Ben</small></span>
          <button className="hd-btn light sm">View</button>
        </div>
      ) : (
        <div className="hd-pillrow">
          <span className="hd-face"><Avatar i="B" c="#B5E62E" /></span>
          <span className="hd-pilltext"><b>Ben saved your contact</b><small>Just now · Lisbon</small></span>
          <button className="hd-btn sm">Say hi</button>
        </div>
      )}
    </Morph>
  )
}

export function HeroDemo() {
  // Start once the web fonts are in, so no text reflows mid-scene.
  const [ready, setReady] = useState(false)
  useEffect(() => { let on = true; document.fonts.ready.then(() => on && setReady(true)); return () => { on = false } }, [])
  if (!ready) return <div style={{ aspectRatio: '828 / 448', maxWidth: 828, margin: '0 auto' }} />
  return (
    <Stage<S>
      width={828} height={448}
      compact={{ below: 760, width: 358, height: 640 }}
      theme="light" initial={initial} poster={poster} script={script} className="hd" play="loop"
    >
      {(s, _rect, layout) => (
        <div className="hd-scene" data-layout={layout}>
          <TileA s={s} />
          <div className="hd-right">
            <TileB s={s} />
            <Pill s={s} />
          </div>
        </div>
      )}
    </Stage>
  )
}
