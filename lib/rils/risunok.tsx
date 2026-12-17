/** @jsxRuntime automatic */
/** @jsxImportSource react */
// Слои ролика 1080x1920 для Satori: фон с мягкими пятнами (больше кадра, он медленно плывет) и надписи на прозрачном.
// Зона текста как у сторис: сверху 250 и снизу 420 закрывает Instagram, справа внизу кнопки.
import { fitBlock, lineText, type Block } from '../carousel/fit'
import { contrast, isDark, mix, type Palette } from '../carousel/styles'
import type { Fon, Scena } from './sceny'

export const RW = 1080, RH = 1920, FW = 1200, FH = 2140
const ZX = 100, ZW = 880, ZY = 270, ZH = 1180
export type Cveta = { bg: string; text: string; pyatna: string[]; akcent: string }
export const CVETA: Record<Exclude<Fon, 'svoy'>, Cveta> = {
  siren: { bg: '#EDE4F7', text: '#3B2A22', pyatna: ['#C3A6E6', '#F8F2E8', '#D9C4F0'], akcent: '#33472B' },
  krem: { bg: '#F5EFE4', text: '#3B2A22', pyatna: ['#E8D3BC', '#EDE4F7', '#FBF7EF'], akcent: '#33472B' },
  shalfey: { bg: '#DDE2CC', text: '#2F2A20', pyatna: ['#B6BF9D', '#F5EFE4', '#C9D1B2'], akcent: '#33472B' },
  noch: { bg: '#2A211C', text: '#F5EFE4', pyatna: ['#3E5234', '#4A3B5C', '#3B2A22'], akcent: '#C3A6E6' },
}
// цвета ее каруселей; нечитаемую пару не берем
export function svoiCveta(p: Partial<Palette> | null | undefined): Cveta | null {
  if (!p?.bg || !p.text || contrast(p.bg, p.text) < 4.5) return null
  const a = p.accent || p.text, t = isDark(p.bg) ? '#FFFFFF' : '#000000'
  return { bg: p.bg, text: p.text, pyatna: [mix(p.bg, a, 0.3), mix(p.bg, t, 0.06), mix(p.bg, a, 0.16)], akcent: contrast(p.bg, a) >= 3 ? a : p.text }
}

export function fonSvg(c: Cveta): string {
  const p = [[180, 360, 820, c.pyatna[0], 0.9], [1080, 900, 760, c.pyatna[1], 0.95], [200, 1640, 900, c.pyatna[2], 0.9], [1100, 2000, 640, c.pyatna[0], 0.7]] as const
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FW}" height="${FH}"><defs>${p.map(([, , , col, o], i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${col}" stop-opacity="${o}"/><stop offset="0.45" stop-color="${col}" stop-opacity="${o * 0.5}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`).join('')}</defs><rect width="${FW}" height="${FH}" fill="${c.bg}"/>${p.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g${i})"/>`).join('')}</svg>`
}
const url = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
export const fonSloy = (c: Cveta) => <div style={{ display: 'flex', width: FW, height: FH }}><img src={url(fonSvg(c))} width={FW} height={FH} /></div>

const O = (w: 400 | 700) => ({ fontFamily: 'Onest', fontWeight: w })
function Stroki({ b, w, color, lh }: { b: Block; w: 400 | 700; color: string; lh: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: ZW, alignItems: 'center' }}>
      {b.paras.flat().map((l, j) => <div key={j} style={{ display: 'flex', ...O(w), fontSize: b.size, lineHeight: `${Math.round(b.size * lh)}px`, color, whiteSpace: 'nowrap' }}>{lineText(l)}</div>)}
    </div>
  )
}
const podognat = (t: string, w: number, h: number, min: number, max: number, shirina = ZW) => fitBlock(t, { family: 'Onest', weight: w, lh: 1.24, paraGap: 0.3, balance: true }, shirina, h, min, max)

// то, что стоит весь ролик: заголовок сверху и ник внизу
export function postoyannyy(c: Cveta, shapka: string, nik: string) {
  const b = shapka ? podognat(shapka, 700, 150, 40, 54, 760) : null
  return (
    <div style={{ display: 'flex', position: 'relative', width: RW, height: RH }}>
      {b && <div style={{ display: 'flex', position: 'absolute', left: 0, top: ZY, width: RW, justifyContent: 'center' }}>
        <div style={{ display: 'flex', padding: '22px 44px', borderRadius: 44, background: c.text }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {b.paras.flat().map((l, j) => <div key={j} style={{ display: 'flex', ...O(700), fontSize: b.size, lineHeight: `${Math.round(b.size * 1.24)}px`, color: c.bg, whiteSpace: 'nowrap' }}>{lineText(l)}</div>)}
          </div>
        </div>
      </div>}
      {nik && <div style={{ display: 'flex', position: 'absolute', left: 0, top: 1452, width: RW, justifyContent: 'center', ...O(400), fontSize: 34, color: c.text, opacity: 0.7 }}>{`@${nik}`}</div>}
    </div>
  )
}

export function scenaSloy(c: Cveta, s: Scena, sShapkoy: boolean) {
  const krup = s.krupno ? podognat(s.krupno, 700, 300, 90, 190) : null
  const bez = !s.krupno && !s.metka
  const b = podognat(s.tekst, s.krupno ? 400 : 700, s.krupno ? 420 : 820, 52, s.krupno ? 76 : bez && s.tekst.length < 60 ? 124 : 104)
  return (
    <div style={{ display: 'flex', width: RW, height: RH }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginLeft: ZX, marginTop: ZY + (sShapkoy ? 130 : 0), width: ZW, height: ZH - (sShapkoy ? 130 : 0) }}>
        {s.metka && <div style={{ display: 'flex', ...O(400), fontSize: 52, color: c.text, opacity: 0.75, marginBottom: 36 }}>{s.metka}</div>}
        {krup && <div style={{ display: 'flex', marginBottom: 28 }}><Stroki b={krup} w={700} color={c.akcent} lh={1.1} /></div>}
        <Stroki b={b} w={s.krupno ? 400 : 700} color={c.text} lh={1.24} />
        {s.strelka && <div style={{ display: 'flex', marginTop: 56 }}><img width={120} height={150} src={url(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="150" viewBox="0 0 120 150"><path d="M60 8v126M14 92l46 46 46-46" fill="none" stroke="${c.akcent}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>`)} /></div>}
      </div>
    </div>
  )
}
// превью выбора фона: первый кадр целиком
export function prevyu(c: Cveta, s: Scena, shapka: string, nik: string) {
  return (
    <div style={{ display: 'flex', position: 'relative', width: RW, height: RH }}>
      <img src={url(fonSvg(c))} width={FW} height={FH} style={{ position: 'absolute', left: -60, top: -110 }} />
      <div style={{ display: 'flex', position: 'absolute', left: 0, top: 0 }}>{postoyannyy(c, shapka, nik)}</div>
      <div style={{ display: 'flex', position: 'absolute', left: 0, top: 0 }}>{scenaSloy(c, s, !!shapka)}</div>
    </div>
  )
}
