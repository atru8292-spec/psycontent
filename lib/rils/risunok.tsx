/** @jsxRuntime automatic */
/** @jsxImportSource react */
// Слои ролика для Satori. Рисуем мелко и только нужный кусок (ревью 17.12): картинка 1080x1920 занимала процесс сайта больше
// секунды, а их в ролике до шестнадцати. Фон это размытые пятна, его рисуем в треть размера и растягивает ffmpeg.
// Зона текста как у сторис: сверху 250 и снизу 420 закрывает Instagram.
import type { ReactElement } from 'react'
import { fitBlock, lineText, type Block } from '../carousel/fit'
import type { Cveta } from './cveta'
import type { Scena } from './sceny'

export const RW = 1080, RH = 1920
export const FW = 1200, FH = 2140, MELKO = 3
const ZW = 880, ZY = 270, ZH = 1180, SHAPKA_H = 130
export type Sloy = { el: ReactElement; w: number; h: number; x: number; y: number }

export function fonSvg(c: Cveta, w: number, h: number): string {
  const p = [[180, 360, 820, c.pyatna[0], 0.9], [1080, 900, 760, c.pyatna[1], 0.95], [200, 1640, 900, c.pyatna[2], 0.9], [1100, 2000, 640, c.pyatna[0], 0.7]] as const
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${FW} ${FH}"><defs>${p.map(([, , , col, o], i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${col}" stop-opacity="${o}"/><stop offset="0.45" stop-color="${col}" stop-opacity="${o * 0.5}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`).join('')}</defs><rect width="${FW}" height="${FH}" fill="${c.bg}"/>${p.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g${i})"/>`).join('')}</svg>`
}
const url = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
export function fonSloy(c: Cveta): Sloy {
  const w = Math.round(FW / MELKO), h = Math.round(FH / MELKO)
  return { w, h, x: 0, y: 0, el: <div style={{ display: 'flex', width: w, height: h }}><img src={url(fonSvg(c, w, h))} width={w} height={h} /></div> }
}

const O = (w: 400 | 700) => ({ fontFamily: 'Onest', fontWeight: w })
const TEN = '0px 2px 14px rgba(0,0,0,0.55)'
const podognat = (t: string, w: number, h: number, min: number, max: number, shirina = ZW) => fitBlock(t, { family: 'Onest', weight: w, lh: 1.24, paraGap: 0, balance: true }, shirina, h, min, max)
const vysota = (b: Block, lh: number) => b.paras.flat().length * Math.round(b.size * lh)
function Stroki({ b, w, color, lh, ten }: { b: Block; w: 400 | 700; color: string; lh: number; ten?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {b.paras.flat().map((l, j) => <div key={j} style={{ display: 'flex', ...O(w), fontSize: b.size, lineHeight: `${Math.round(b.size * lh)}px`, color, whiteSpace: 'nowrap', ...(ten ? { textShadow: TEN } : {}) }}>{lineText(l)}</div>)}
    </div>
  )
}

// заголовок, который держится сверху весь ролик
export function shapkaSloy(c: Cveta, t: string): Sloy {
  const b = podognat(t, 700, 150, 40, 54, 760), w = 900, h = vysota(b, 1.24) + 44
  return { w, h, x: (RW - w) / 2, y: ZY, el: (
    <div style={{ display: 'flex', width: w, height: h, justifyContent: 'center' }}>
      <div style={{ display: 'flex', padding: '22px 44px', borderRadius: 44, background: c.ten ? 'rgba(255,255,255,0.92)' : c.text }}><Stroki b={b} w={700} color={c.ten ? '#3B2A22' : c.bg} lh={1.24} /></div>
    </div>
  ) }
}
export const nikSloy = (c: Cveta, nik: string): Sloy => ({ w: 800, h: 48, x: 140, y: 1452, el: <div style={{ display: 'flex', width: 800, height: 48, justifyContent: 'center', ...O(400), fontSize: 34, color: c.text, opacity: c.ten ? 0.85 : 0.7, ...(c.ten ? { textShadow: TEN } : {}) }}>{`@${nik}`}</div> })

export function scenaSloy(c: Cveta, s: Scena, sShapkoy: boolean): Sloy {
  const krup = s.krupno ? podognat(s.krupno, 700, 300, 80, 190) : null
  const krupnoOdno = !!s.krupno && !s.tekst
  const krup2 = krupnoOdno ? podognat(s.krupno!, 700, 420, 110, 230) : krup
  const b = podognat(s.tekst || ' ', s.krupno ? 400 : 700, s.krupno ? 420 : 820, 44, s.krupno ? 76 : !s.metka && s.tekst.length < 60 ? 124 : 104)
  const metka = s.metka ? podognat(s.metka, 400, 150, 40, 52) : null
  const w = ZW + 40
  const h = Math.min(ZH, (metka ? vysota(metka, 1.3) + 36 : 0) + (krup2 ? vysota(krup2, 1.1) + 28 : 0) + (s.tekst ? vysota(b, 1.24) : 0) + (s.strelka ? 206 : 0) + 24)
  const verh = ZY + (sShapkoy ? SHAPKA_H : 0), zona = ZH - (sShapkoy ? SHAPKA_H : 0)
  return { w, h, x: (RW - w) / 2, y: Math.round(verh + Math.max(0, (zona - h) / 2)), el: (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: w, height: h }}>
      {metka && <div style={{ display: 'flex', opacity: c.ten ? 0.9 : 0.75, marginBottom: 36 }}><Stroki b={metka} w={400} color={c.text} lh={1.3} ten={c.ten} /></div>}
      {krup2 && <div style={{ display: 'flex', marginBottom: s.tekst ? 28 : 0 }}><Stroki b={krup2} w={700} color={c.ten ? c.text : c.akcent} lh={1.1} ten={c.ten} /></div>}
      {s.tekst && <Stroki b={b} w={s.krupno ? 400 : 700} color={c.text} lh={1.24} ten={c.ten} />}
      {s.strelka && <div style={{ display: 'flex', marginTop: 56 }}><img width={120} height={150} src={url(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="150" viewBox="0 0 120 150"><path d="M60 8v126M14 92l46 46 46-46" fill="none" stroke="${c.akcent}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>`)} /></div>}
    </div>
  ) }
}
