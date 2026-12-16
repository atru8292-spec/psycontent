/** @jsxRuntime automatic */
// Семейство «Фраза и ответ» (15.12; образцы Арины: карусель «совет, кадр, ответ», английские «A2 / C1», victoriia, «8 ошибок»).
// Сам понимает, что на слайде: пара «совет» и ответ, две колонки («Простой: ...» и «Проработанный: ...») или обычный текст.
// Рисованных человечков нет (Арина: «они у всех будут»): без фото слайд держат текст, цвет и один прием, со своим фото фото в середине.
// Десять шаблонов (c.style): галочка, сообщение, половины, блокнот, ярлык, карточка, пятна, волна, рамка, фото (на весь слайд). Ответ не мельче совета, палитра одна на карусель,
// цвета и шрифт меняет психолог. variant: 0 и 2 слева с подсветкой последней строки, 1 по центру (рамка: 0 и 1 по центру, 2 слева; галочка и сообщение всегда слева).
// Геометрия тут целиком своя: spec.ts нужен только для диалога и пометки «длинноват».
import type { ReactElement } from 'react'
import { greedy, paragraphs, measure, type Block } from './fit'
import { contrast, mix, type Palette, type TemplateStyle } from './styles'
import { pairOf } from './pairs'
import { kolonkiOf, paraOf, tozheOf } from './para-razbor'
import type { SlideLayout } from './layout'

const W = 1080, H = 1440, X = 76, CW = W - X * 2, VERH = 150, NIZ = H - 84
export type Kartinki = { l?: string | null; r?: string | null }
export type KartinkaCtx = {
  style: TemplateStyle; fontPair?: number; slide: SlideLayout; total: number; pal: Palette; handle: string; name: string; about?: string; avatar: string | null
  variant?: number; all?: SlideLayout[]; kartinki?: Kartinki | null; photos?: string[]; opts?: { accentKind?: string }
}

// Шрифт: пара стиля (кнопка «Другой шрифт»). Перенос по словам, короткое слово в конце строки уводим вниз
type Sh = { family: string; weight: number }
const shrift = (c: KartinkaCtx, zhirnyy: boolean): Sh => { const p = pairOf(c.style, c.fontPair); return zhirnyy ? { family: p.big.family, weight: p.big.weight } : { family: p.small.family, weight: p.small.weight } }
type Nabor = Block & { sh: Sh }
const LH = 1.14
function nabor(t: string, sh: Sh, w: number, h: number, min: number, max: number): Nabor {
  const f = { ...sh, lh: LH, paraGap: 0.35 }
  const ws = paragraphs(t).map(p => p.split(/\s+/))
  const korotkoe = (x: string) => /^[«(]?[а-яёa-z]{1,3}$/iu.test(x)
  // обрубок: строка посередине короче 40% ширины. Если кегль чуть меньше (до 15%) дает их меньше, берем его
  let luchshiy: { b: Nabor; n: number } | null = null, pervyy = 0
  for (let size = max; ; size -= 2) {
    const paras = ws.map(x => greedy(x, f, size, w)).map(ls => {
      for (let i = 0; i < ls.length - 1; i++) for (;;) { const z = ls[i][ls[i].length - 1]; if (!(ls[i].length > 1 && korotkoe(z) && measure([z, ...ls[i + 1]].join(' '), f, size) <= w)) break; ls[i].pop(); ls[i + 1].unshift(z) }
      return ls
    })
    const lines = paras.reduce((n, p) => n + p.length, 0)
    const height = lines * size * LH + Math.max(0, paras.length - 1) * Math.round(size * 0.35)
    const shir = Math.max(0, ...paras.flat().map(l => measure(l.join(' '), f, size)))
    const vlez = (height <= h && shir <= w) || size <= min
    if (luchshiy && (!vlez || size < pervyy * 0.85)) return luchshiy.b
    if (!vlez) continue
    const n = paras.reduce((q, ls) => q + ls.slice(0, -1).filter(l => measure(l.join(' '), f, size) < w * 0.4).length + (ls.length > 1 && korotkoe(ls[ls.length - 1].join(' ')) ? 1 : 0), 0)
    const b: Nabor = { paras, size, height, width: Math.min(w, shir), lines, longWord: false, sh }
    if (!n) return b
    pervyy = pervyy || size
    if (!luchshiy || n < luchshiy.n) luchshiy = { b, n }
    if (size <= min) return luchshiy.b
  }
}
// slovo: главные слова слайда цветом, маркером или чертой (кнопка «Выделение»)
type Slovo = { t: string; cvet?: string; fon?: string; cherta?: boolean }
// marker: последняя строка подсвечена полосой, там обычно и стоит удар. polosa: каждая строка на своей полоске (ярлык)
function Tekst({ b, x, y, w, color, marker, polosa, centr, slovo }: { b: Nabor; x: number; y: number; w?: number; color: string; marker?: string; polosa?: string; centr?: boolean; slovo?: Slovo | null }) {
  // главные слова: какие по счету слова подряд совпали с выделением слайда (раскладка его уже прислала)
  const chist = (t: string) => t.toLowerCase().replace(/[^а-яёa-z0-9]/giu, '')
  const vse = b.paras.flat().flat(), isk = slovo ? slovo.t.split(/\s+/).map(chist).filter(Boolean) : [], est = new Set<number>()
  if (isk.length) for (let i = 0; i + isk.length <= vse.length; i++) if (isk.every((q, j) => chist(vse[i + j]) === q)) { isk.forEach((_, j) => est.add(i + j)); break }
  let nomer = 0
  if (est.size) marker = undefined
  return (
    <div style={{ position: 'absolute', left: x, top: y, ...(w ? { width: w } : {}), display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start', fontFamily: b.sh.family, fontWeight: b.sh.weight as 400 | 700, fontSize: b.size, lineHeight: LH, color }}>
      {b.paras.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start', marginTop: i ? Math.round(b.size * 0.35) : 0 }}>
          {p.map((l, k) => {
            const m = marker && i === b.paras.length - 1 && k === p.length - 1
            const kuski: { t: string; da: boolean }[] = []
            l.forEach((q, j) => { const da = est.has(nomer++), z = kuski[kuski.length - 1], t = j < l.length - 1 ? `${q} ` : q; if (z && z.da === da) z.t += t; else kuski.push({ t, da }) })
            return (
              <div key={k} style={{ display: 'flex', position: 'relative', whiteSpace: 'pre', ...(polosa ? { background: polosa, padding: `${Math.round(b.size * 0.1)}px ${Math.round(b.size * 0.34)}px ${Math.round(b.size * 0.16)}px`, marginTop: k ? -2 : 0 } : {}) }}>
                {m ? <div style={{ position: 'absolute', left: -8, right: -10, top: Math.round(b.size * 0.56), height: Math.round(b.size * 0.46), background: marker, display: 'flex' }} /> : null}
                {kuski.length === 1 && !kuski[0].da ? <span style={{ position: 'relative' }}>{l.join(' ')}</span> : kuski.map((q, j) => (
                  <div key={`q${j}`} style={{ display: 'flex', position: 'relative' }}>
                    {q.da && slovo?.fon ? <div style={{ position: 'absolute', left: -6, right: q.t.endsWith(' ') ? Math.round(b.size * 0.2) : -6, ...(slovo.cherta ? { top: Math.round(b.size * 1.02), height: Math.max(6, Math.round(b.size * 0.08)) } : { top: Math.round(b.size * 0.56), height: Math.round(b.size * 0.46) }), background: slovo.fon, display: 'flex' }} /> : null}
                    <span style={{ position: 'relative', whiteSpace: 'pre', ...(q.da && slovo?.cvet ? { color: slovo.cvet } : {}) }}>{q.t}</span>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

const naCvete = (bg: string, ink: string) => (contrast('#FFFFFF', bg) >= 4.5 ? '#FFFFFF' : contrast(ink, bg) >= 4.5 ? ink : '#111111')
const tiho = (ink: string, bg: string) => { for (const k of [0.35, 0.25, 0.15, 0]) { const c = mix(ink, bg, k); if (contrast(c, bg) >= 4.5) return c } return ink }
// цвета слайда: обычный, подкрашенный (через один, чтобы листалось не одинаково) и залитый акцентом
// list: на чем лежит текст (у блокнота и карточки белый лист), ink и tih читаются именно на нем
type Cveta = { bg: string; list: string; ink: string; tih: string; mark: string; akc: string; naAkc: string; svet: string; uzor: [string, string] }
const FOTO_AKC = '#F2C14E'
// фото этого слайда фоном: свое, из общих по кругу или соседнего слайда (его уже подставил сервер)
const fonFoto = (c: KartinkaCtx): string | null => (c.style !== 't_foto' ? null : c.kartinki?.l || (c.photos?.length ? c.photos[(c.slide.n - 1) % c.photos.length] : null))
function cveta(c: KartinkaCtx, vid: 'svetlyy' | 'ton' | 'akcent'): Cveta {
  if (c.style === 't_foto') {
    // поверх фото текст всегда белый, фото затемнено; без фото обычные цвета палитры
    const f = fonFoto(c), bg = f ? '#262321' : c.pal.bg, ink = f ? '#FFFFFF' : c.pal.text, akc = contrast(c.pal.accent, bg) >= 4.5 ? c.pal.accent : f ? FOTO_AKC : c.pal.accent
    return { bg, list: bg, ink, tih: f ? '#E9E4DD' : tiho(ink, bg), mark: mix(bg, akc, 0.45), akc, naAkc: naCvete(akc, '#262321'), svet: '#FFFFFF', uzor: [bg, bg] }
  }
  const p = c.pal, naAkc = naCvete(p.accent, p.text), naListe = c.style === 't_bloknot' || c.style === 't_kartochka'
  const bg = vid === 'akcent' ? p.accent : vid === 'ton' && !naListe && !['t_yarlyk', 't_pyatna', 't_volna', 't_ramka'].includes(c.style) ? mix(p.bg, p.accent, 0.16) : p.bg
  const list = naListe ? mix(p.bg, '#FFFFFF', contrast(p.text, '#FFFFFF') >= 4.5 ? 0.9 : 0.1) : bg
  const ink = vid === 'akcent' && !naListe ? naAkc : contrast(p.text, list) >= 4.5 ? p.text : naCvete(list, p.text)
  // узор слайда: тихий тон, самый темный из тонов держит контраст с текстом, по нему же считаем приглушенный текст
  const k2 = vid === 'akcent' ? (naAkc === '#FFFFFF' ? '#000000' : '#FFFFFF') : p.accent, uzor: [string, string] = vid === 'akcent' ? [ton(bg, k2, 0.16, ink), ton(bg, k2, 0.08, ink)] : [ton(bg, k2, 0.24, ink), ton(bg, k2, 0.12, ink)]
  const pod = c.style === 't_pyatna' || c.style === 't_volna' ? uzor[0] : list
  return { uzor, bg, list, ink, tih: tiho(ink, pod), mark: vid === 'akcent' && !naListe ? mix(p.accent, naAkc, 0.24) : mix(list, p.accent, 0.32), akc: p.accent, naAkc, svet: mix(p.bg, '#FFFFFF', 0.88) }
}

// Выделение главных слов: цветом, а где цвет на этом фоне не читается, полосой
function slovoOf(c: KartinkaCtx, k: Cveta, gde: string): Slovo | null {
  const t = (c.slide.accent || '').trim()
  if (!t || !gde.includes(t)) return null
  const vid = c.opts?.accentKind, naFone = k.bg === k.akc && k.list === k.bg
  if (vid === 'underline') return { t, fon: naFone ? k.ink : k.akc, cherta: true }
  if (vid === 'marker' || naFone || contrast(k.akc, k.list) < 3) return { t, fon: k.mark }
  return { t, cvet: k.akc }
}

// Поле текста и то, на чем он лежит: чистый фон, лист блокнота или карточка
type Pole = { x: number; y: number; w: number; h: number }
function podlozhka(style: TemplateStyle): Pole {
  if (style === 't_bloknot') return { x: 124, y: 270, w: 832, h: H - 270 - 130 }
  if (style === 't_kartochka') return { x: 126, y: 220, w: 828, h: H - 220 - 150 }
  if (style === 't_ramka') return { x: 112, y: 200, w: 856, h: H - 200 - 130 }
  return { x: X, y: VERH, w: CW, h: NIZ - VERH }
}
const centrOf = (c: KartinkaCtx) => (c.style === 't_ramka' ? c.variant !== 2 : c.variant === 1 && c.style !== 't_galochka' && c.style !== 't_soobshchenie')
// тон подложки под текстом: ослабляем, пока текст на нем не читается от 4.5
const ton = (bg: string, k2: string, sila: number, ink: string) => { for (let k = sila; k > 0.02; k -= 0.03) { const q = mix(bg, k2, k); if (contrast(ink, q) >= 4.5) return q } return bg }
// Волна и пятна считаются на всю ленту карусели: слайд показывает свое окно, поэтому на стыке рисунок не рвется
// gde: середина просвета между текстами, razmah: во сколько раз волна ниже обычной, чтобы в просвет поместиться
type Volna = { gde: number; razmah: number }
const prosvet = (verh: number, niz: number): Volna => ({ gde: (verh + niz) / 2, razmah: Math.max(0.12, Math.min(1, ((niz - verh) / 2 - 22) / 70)) })
function volna(n: number, { gde: y, razmah: m }: Volna): string {
  const p: string[] = []
  for (let x = 0; x <= W; x += 30) { const g = (n - 1) * W + x; p.push(`${x} ${Math.round(y + m * (46 * Math.sin(g / 265) + 24 * Math.sin(g / 148 + 1.3)))}`) }
  return `M${p.join(' L')} L${W} ${H} L0 ${H} Z`
}
function pyatno(cx: number, cy: number, r: number, f: number): string {
  const p: string[] = []
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, q = r * (1 + 0.13 * Math.sin(2 * a + f) + 0.08 * Math.sin(3 * a + f * 2)); p.push(`${Math.round(cx + q * Math.cos(a))} ${Math.round(cy + q * Math.sin(a))}`) }
  return `M${p.join(' L')} Z`
}
// пятна стоят на стыках слайдов и в углах, через один сверху и снизу
function pyatna(n: number): { d: string; k: number }[] {
  const out: { d: string; k: number }[] = []
  for (let i = n - 1; i <= n; i++) { const x = (i - (n - 1)) * W, v = i % 2 === 0; out.push({ d: pyatno(x, v ? 1130 : 300, 400, i * 1.7), k: 0 }, { d: pyatno(x + (v ? 150 : -170), v ? 330 : 1250, 190, i * 2.3 + 1), k: 1 }) }
  return out
}
function List({ c, k, children, shapka, yv, plotno }: { c: KartinkaCtx; k: Cveta; children: (ReactElement | null)[]; shapka?: string; yv?: Volna; plotno?: boolean }) {
  const t = shapka || k.tih, foto = fonFoto(c)
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: k.bg, fontFamily: 'Onest' }}>
      {foto ? <img src={foto} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, objectFit: 'cover' }} /> : null}
      {foto ? <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', background: plotno ? 'rgba(20,17,15,0.62)' : 'linear-gradient(180deg, rgba(20,17,15,0.5) 0%, rgba(20,17,15,0.3) 30%, rgba(20,17,15,0.8) 72%, rgba(20,17,15,0.86) 100%)' }} /> : null}
      {c.style === 't_bloknot' ? (
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex' }}>
          <div style={{ position: 'absolute', left: 74, top: 168, width: 944, height: H - 168 - 56, background: mix(k.bg, c.pal.text, 0.14), borderRadius: 18, display: 'flex' }} />
          <div style={{ position: 'absolute', left: 62, top: 156, width: 944, height: H - 156 - 70, background: k.list, borderRadius: 18, display: 'flex' }} />
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
            {Array.from({ length: 14 }, (_, i) => 118 + i * 64).flatMap(x => [
              <circle key={`c${x}`} cx={x} cy={200} r={12} fill={k.bg} />,
              <rect key={`r${x}`} x={x - 6} y={128} width={12} height={74} rx={6} fill={mix(c.pal.text, '#FFFFFF', 0.25)} />,
            ])}
          </svg>
        </div>
      ) : c.style === 't_kartochka' ? <div style={{ position: 'absolute', left: 62, top: 150, width: 956, height: H - 150 - 76, background: k.list, borderRadius: 64, display: 'flex' }} /> : null}
      {c.style === 't_ramka' ? <div style={{ position: 'absolute', left: 36, top: 36, width: W - 72, height: H - 72, border: `3px solid ${mix(k.bg, k.ink, 0.55)}`, borderRadius: 6, display: 'flex' }} /> : null}
      {c.style === 't_pyatna' || (c.style === 't_volna' && yv) ? (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
          {c.style === 't_volna' ? <path d={volna(c.slide.n, yv as Volna)} fill={k.uzor[0]} /> : pyatna(c.slide.n).map((q, i) => <path key={i} d={q.d} fill={k.uzor[q.k]} />)}
        </svg>
      ) : null}
      {children}
      <div style={{ position: 'absolute', left: X, right: X, top: 62, display: 'flex', justifyContent: 'space-between', fontSize: 34, color: t }}>
        <span>{c.handle ? `@${c.handle}` : c.name || ''}</span>
        <span>{c.total > 1 ? `${c.slide.n}/${c.total}` : ''}</span>
      </div>
    </div>
  )
}
const Foto = ({ src, x, y, w, h, r = 32 }: { src: string; x: number; y: number; w: number; h: number; r?: number }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: r, overflow: 'hidden', display: 'flex' }}>
    <img src={src} width={w} height={h} style={{ width: w, height: h, objectFit: 'cover' }} />
  </div>
)
const bezKav = (t: string) => t.replace(/^«/, '').replace(/»[.,]?$/, '')

function ParaSlide(c: KartinkaCtx, sovet: string, otvet: string, krupnee = 0): ReactElement {
  const foto = c.kartinki?.l, G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style)
  const k = cveta(c, c.slide.n % 2 ? 'svetlyy' : 'ton'), naBg = tiho(naCvete(k.bg, c.pal.text), k.bg)
  const centr = centrOf(c), mark = centr || c.style === 't_volna' ? undefined : k.mark
  if (c.style === 't_poloviny') {
    const s = nabor(sovet, G, CW, 330, 52, 84), hb = Math.max(430, VERH + s.height + 84), svet = cveta(c, 'svetlyy')
    const o = nabor(otvet, G, CW, NIZ - hb - 90 - (foto ? 420 : 0), 50, foto ? 78 : 112 + krupnee)
    return <List c={c} k={svet} shapka={tiho(k.naAkc, k.akc)}>{[
      <div key="b" style={{ position: 'absolute', left: 0, top: 0, width: W, height: hb, background: k.akc, display: 'flex' }} />,
      <Tekst key="s" b={s} x={X} y={hb - 72 - s.height} color={k.naAkc} />,
      foto ? <Foto key="f" src={foto} x={X} y={hb + 60} w={CW} h={Math.max(240, NIZ - hb - 60 - 44 - o.height)} /> : null,
      <Tekst key="o" b={o} x={X} w={CW} centr={centr} y={foto ? NIZ - o.height : hb + Math.max(76, (H - hb - o.height) / 2 - 10)} color={svet.ink} marker={foto ? undefined : svet.mark} slovo={slovoOf(c, svet, otvet)} />,
    ]}</List>
  }
  // верх: совет в своем виде, низ: ответ крупно. Между ними свое фото, если оно есть
  let verh: (ReactElement | null)[] = [], hs = 0
  if (c.style === 't_galochka') {
    const kv = 84, s = nabor(bezKav(sovet), T, P.w - kv - 34, 280, 48, 68); hs = Math.max(kv, s.height)
    verh = [
      <div key="k" style={{ position: 'absolute', left: P.x, top: P.y + Math.max(0, (s.size * LH - kv) / 2), width: kv, height: kv, borderRadius: 20, background: k.akc, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width={52} height={52} viewBox="0 0 52 52"><path d="M10 28 L22 39 L43 14" fill="none" stroke={k.naAkc} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>,
      <Tekst key="s" b={s} x={P.x + kv + 34} y={P.y} color={k.ink} />,
    ]
  } else if (c.style === 't_soobshchenie') {
    const s = nabor(bezKav(sovet), T, 700, 300, 46, 62), pw = Math.min(P.w, s.width + 96); hs = s.height + 76
    verh = [
      <div key="p" style={{ position: 'absolute', left: P.x, top: P.y, width: pw, height: hs, background: k.svet, borderRadius: 44, borderBottomLeftRadius: 8, display: 'flex' }} />,
      <Tekst key="s" b={s} x={P.x + 46} y={P.y + 38} color={naCvete(k.svet, c.pal.text)} />,
    ]
  } else if (c.style === 't_yarlyk') {
    const s = nabor(sovet, G, P.w - 60, 300, 46, 68); hs = s.height + s.lines * Math.round(s.size * 0.26)
    verh = [<Tekst key="s" b={s} x={P.x} w={P.w} y={P.y} color={k.naAkc} polosa={k.akc} centr={centr} />]
  } else {
    const s = nabor(sovet, T, P.w, 260, 46, 62); hs = s.height + 40
    verh = [
      <Tekst key="s" b={s} x={P.x} w={P.w} centr={centr} y={P.y} color={k.tih} />,
      <div key="l" style={{ position: 'absolute', left: centr ? P.x + P.w / 2 - 60 : P.x, top: P.y + s.height + 34, width: 120, height: 6, borderRadius: 3, background: k.akc, display: 'flex' }} />,
    ]
  }
  const o = nabor(otvet, G, P.w, P.h - hs - (c.style === 't_volna' ? 200 : 80) - (foto ? 400 : 0), 48, foto ? 78 : 116 + krupnee), yo = P.y + P.h - o.height, yf = P.y + hs + 40
  return <List c={c} k={k} shapka={naBg} yv={prosvet(Math.max(P.y + hs, yo - 240), yo)}>{[
    ...verh,
    foto ? <Foto key="f" src={foto} x={P.x} y={yf} w={P.w} h={Math.max(200, yo - 40 - yf)} r={24} /> : null,
    <Tekst key="o" b={o} x={P.x} w={P.w} centr={centr} y={yo} color={k.ink} marker={foto ? undefined : mark} slovo={slovoOf(c, k, otvet)} />,
  ]}</List>
}

// Линия вместо картинки: слева клубок или колючая линия, справа ровная. Рисует код, на каждом слайде чуть другая
function liniya(vid: 'klubok' | 'rovno' | 'kolyuchaya' | 'serdce', w: number, h: number, n: number): string {
  const p: string[] = [], f = n * 1.37
  if (vid === 'klubok') for (let i = 0; i <= 260; i++) {
    const t = i / 260, a = t * Math.PI * 2, vn = Math.min(1, Math.min(t, 1 - t) * 7)
    p.push(`${(w * (0.5 + (t - 0.5) * (1 - vn) + vn * (0.27 * Math.sin(5 * a + f) + 0.12 * Math.sin(8 * a + f * 2)))).toFixed(1)} ${(h * (0.5 + vn * (0.3 * Math.cos(4 * a + f) + 0.17 * Math.sin(7 * a)))).toFixed(1)}`)
  }
  else if (vid === 'rovno') for (let i = 0; i <= 60; i++) p.push(`${((i / 60) * w).toFixed(1)} ${(h * (0.5 + 0.1 * Math.sin((i / 60) * Math.PI * 2 + f))).toFixed(1)}`)
  else if (vid === 'kolyuchaya') for (let i = 0; i <= 12; i++) p.push(`${((i / 12) * w).toFixed(1)} ${(h * (0.5 + (i % 2 ? 1 : -1) * (i && i < 12 ? 0.2 + 0.2 * Math.abs(Math.sin(i * 2.1 + f)) : 0.04))).toFixed(1)}`)
  else for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2, r = h / 36; p.push(`${(h / 2 + r * 16 * Math.sin(a) ** 3).toFixed(1)} ${(h * 0.46 - r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))).toFixed(1)}`) }
  return `M${p.join(' L')}`
}

// Одна ситуация, две реакции рядом: сверху ситуация, под ней на светлом две колонки (Арина 15.12: без ситуации «сути не понятно»)
function KolonkiSlide(c: KartinkaCtx, q: NonNullable<ReturnType<typeof kolonkiOf>>): ReactElement {
  const G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style), fl = c.style === 't_foto' ? null : c.kartinki?.l, fr = c.style === 't_foto' ? null : c.kartinki?.r, smeh = q.l === 'Простой'
  const k = cveta(c, 'svetlyy'), karty = c.style === 't_soobshchenie' || c.style === 't_pyatna' || c.style === 't_foto', naFoto = !!fonFoto(c), pol = c.style === 't_poloviny', vol = c.style === 't_volna'
  const s = q.sit ? nabor(q.sit, G, P.w, 250, 54, 92) : null, hs = s ? s.height + 64 : 0, niz = P.y + P.h, yc = P.y + hs
  const temn = '#262321', fl0 = karty ? k.svet : k.list, fr0 = c.style === 't_foto' ? ton('#FFFFFF', k.akc, 0.4, temn) : karty || pol ? ton(k.list, c.pal.accent, 0.26, k.ink) : k.list
  const inkR = c.style === 't_foto' ? temn : k.ink
  const pad = karty ? 36 : 0, zaz = karty ? 24 : 64, cw = (P.w - zaz) / 2, tw = cw - pad * 2, xr = P.x + cw + zaz, yt = yc + (karty ? 40 : pol ? 48 : 0)
  // рисунок внизу колонок на одной высоте; свое фото встает на его место
  const hr = fl || fr ? 320 : 250, yr = niz - hr - (karty ? 40 : 0), hT = yr - yt - 96 - 36
  let a = nabor(q.tl, T, tw, hT, 38, 66), b = nabor(q.tr, G, tw, hT, 38, 80)
  // длинный текст: рисунок уступает ему место; очень длинное слово не упирается в черту
  const bezRisunka = !fl && !fr && (a.height > hT || b.height > hT), hP = bezRisunka ? hT + hr : hT
  if (a.height > hT || a.width >= tw) a = nabor(q.tl, T, tw, hP, 26, 66)
  if (b.height > hT || b.width >= tw) b = nabor(q.tr, G, tw, hP, 26, 80)
  const inkL = contrast(k.ink, fl0) >= 4.5 ? k.ink : naCvete(fl0, c.pal.text)
  const yar = c.style === 't_yarlyk', plashka = (t: string, x: number, zal: boolean, key: string) => (
    <div key={key} style={{ position: 'absolute', left: x, top: yt, height: 62, padding: '0 22px', display: 'flex', alignItems: 'center', borderRadius: yar || c.style === 't_ramka' ? 4 : 31, fontSize: 34, fontWeight: 700, background: zal ? k.akc : 'transparent', color: zal ? k.naAkc : inkL, border: `3px solid ${zal ? k.akc : mix(fl0, inkL, 0.4)}` }}>{t}</div>)
  const risunok = (vid: Parameters<typeof liniya>[0], x: number, col: string, key: string) => (
    <svg key={key} width={tw} height={hr} viewBox={`0 0 ${tw} ${hr}`} style={{ position: 'absolute', left: x, top: yr }}><path d={liniya(vid, tw - 12, hr, c.slide.n)} transform="translate(6 0)" fill="none" stroke={col} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /></svg>)
  const liL = mix(fl0, inkL, 0.55), liR = contrast(c.pal.accent, fr0) >= 2 ? c.pal.accent : inkR
  return <List c={c} k={k} plotno={naFoto} shapka={naFoto ? k.tih : tiho(naCvete(k.bg, c.pal.text), k.bg)} yv={vol ? prosvet(Math.max(yt + 96 + Math.max(a.height, b.height), yr - 200), Math.max(yr + 40, yt + 96 + Math.max(a.height, b.height) + 90)) : undefined}>{[
    pol ? <div key="f" style={{ position: 'absolute', left: W / 2, top: yc, width: W / 2, height: H - yc, background: fr0, display: 'flex' }} /> : null,
    pol ? <div key="g" style={{ position: 'absolute', left: 0, top: yc, width: W, height: 4, background: mix(k.list, k.ink, 0.2), display: 'flex' }} /> : null,
    karty ? <div key="kl" style={{ position: 'absolute', left: P.x, top: yc, width: cw, height: niz - yc, background: fl0, borderRadius: 48, ...(c.style === 't_soobshchenie' ? { borderBottomLeftRadius: 8 } : {}), display: 'flex' }} /> : null,
    karty ? <div key="kr" style={{ position: 'absolute', left: xr, top: yc, width: cw, height: niz - yc, background: fr0, borderRadius: 48, ...(c.style === 't_soobshchenie' ? { borderBottomRightRadius: 8 } : {}), display: 'flex' }} /> : null,
    !karty && !pol ? <div key="d" style={{ position: 'absolute', left: P.x + P.w / 2 - 2, top: yc, width: 3, height: niz - yc, background: mix(k.list, k.ink, 0.22), display: 'flex' }} /> : null,
    s ? <Tekst key="s" b={s} x={P.x} y={P.y} w={P.w} centr={centrOf(c)} color={k.ink} /> : null,
    plashka(q.l, P.x + pad, false, 'ml'), plashka(q.r, xr + pad, true, 'mr'),
    <Tekst key="a" b={a} x={P.x + pad} y={yt + 96} color={inkL} />,
    <Tekst key="b" b={b} x={xr + pad} y={yt + 96} color={inkR} />,
    bezRisunka ? null : fl ? <Foto key="fl" src={fl} x={P.x + pad} y={yr} w={tw} h={hr} r={24} /> : risunok(smeh ? 'klubok' : 'kolyuchaya', P.x + pad, liL, 'rl'),
    bezRisunka ? null : fr ? <Foto key="fr" src={fr} x={xr + pad} y={yr} w={tw} h={hr} r={24} /> : risunok(smeh ? 'rovno' : 'serdce', xr + pad, liR, 'rr'),
  ]}</List>
}

function TekstSlide(c: KartinkaCtx): ReactElement {
  const cover = c.slide.n === 1, foto = c.kartinki?.l, G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style)
  const big = c.slide.big || (cover || c.slide.role === 'stop' ? c.slide.small : ''), small = c.slide.big ? c.slide.small : big ? '' : c.slide.small
  // обложка и короткая фраза на цвете (у ярлыка строки на полосках), остальные через один подкрашены
  const yarkiy = cover || c.slide.role === 'stop' || (!small && c.slide.n % 3 === 0), yarlyk = c.style === 't_yarlyk' && yarkiy
  const k = cveta(c, yarkiy && c.style !== 't_yarlyk' ? 'akcent' : c.slide.n % 2 ? 'svetlyy' : 'ton'), naBg = tiho(naCvete(k.bg, c.pal.text), k.bg)
  // длинный рассказ: заголовок скромнее, тексту больше места, и читать его удобно только от левого края
  const dolgo = !cover && small.length > 300, centr = centrOf(c) && !dolgo, b = nabor(big, G, yarlyk ? P.w - 110 : P.w, (small ? (cover ? 620 : dolgo ? 180 : 400) : P.h) * (foto ? 0.55 : 1) * (yarlyk ? 0.78 : 1), 50, cover || !small ? 148 : dolgo ? 72 : 112)
  const hb = b.height + (yarlyk ? b.lines * Math.round(b.size * 0.26) : 0)
  const m = small ? nabor(small, T, P.w, P.h - hb - 60 - (foto ? 420 : 0), 36, cover ? 66 : 74) : null
  // заголовок сверху, текст снизу: слайд занят целиком, а не прижат к верхнему краю
  const ym = m ? (big || foto ? P.y + P.h - m.height : P.y + Math.max(0, (P.h - m.height) / 2)) : 0
  const yb = !small && !foto ? P.y + Math.max(0, (P.h - hb) / 2 - 40) : P.y
  return <List c={c} k={k} shapka={naBg} yv={m && big ? prosvet(Math.max(P.y + hb, ym - 240), ym) : m ? prosvet(ym + m.height, H - 20) : prosvet(Math.max(yb + hb, 1040), 1300)}>{[
    big ? <Tekst key="b" b={b} x={P.x} w={P.w} centr={centr} y={yb} color={yarlyk ? k.naAkc : k.ink} polosa={yarlyk ? k.akc : undefined} slovo={yarlyk ? null : slovoOf(c, k, big)} /> : null,
    foto ? <Foto key="f" src={foto} x={P.x} y={P.y + hb + 40} w={P.w} h={Math.max(220, P.h - hb - 80 - (m ? m.height : -40))} r={24} /> : null,
    m ? <Tekst key="m" b={m} x={P.x} w={P.w} centr={centr && !/^\s*\d/m.test(small)} y={ym} color={k.ink} slovo={big.includes((c.slide.accent || '').trim()) ? null : slovoOf(c, k, small)} /> : null,
  ]}</List>
}

function Final(c: KartinkaCtx): ReactElement {
  const yarlyk = c.style === 't_yarlyk', k = cveta(c, yarlyk ? 'svetlyy' : 'akcent'), foto = c.kartinki?.l, G = shrift(c, true), P = podlozhka(c.style), centr = centrOf(c)
  const fraza = [c.slide.big, c.slide.small].filter(Boolean).join(' ').trim(), about = (c.about || '').trim()
  const hz = 58 + (about ? 50 : 0) + (c.handle && c.name ? 50 : 0), niz = P.y + P.h, av = c.avatar && !foto && !centr ? 150 : 0, yv = niz - Math.max(hz, av)
  const f = nabor(fraza, G, P.w, yv - P.y - 80 - (foto ? 480 : 0), 48, 124), naBg = tiho(naCvete(k.bg, c.pal.text), k.bg)
  return <List c={c} k={k} shapka={naBg} yv={prosvet(Math.max(P.y + f.height, yv - 240), yv)}>{[
    <Tekst key="f" b={f} x={P.x} w={P.w} centr={centr} y={P.y} color={k.ink} marker={yarlyk ? k.mark : undefined} />,
    foto ? <Foto key="p" src={foto} x={P.x} y={P.y + f.height + 44} w={P.w} h={Math.max(220, yv - P.y - f.height - 100)} r={24} /> : null,
    av ? <Foto key="a" src={c.avatar as string} x={P.x} y={yv} w={av} h={av} r={av / 2} /> : null,
    <div key="v" style={{ position: 'absolute', left: P.x + (av ? av + 34 : 0), top: yv + Math.max(0, (av - hz) / 2), width: P.w - (av ? av + 34 : 0), display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start' }}>
      <div style={{ display: 'flex', fontSize: 48, lineHeight: 1.2, fontWeight: 700, color: k.ink }}>{c.name || (c.handle ? `@${c.handle}` : '')}</div>
      {about ? <div style={{ display: 'flex', fontSize: about.length > 40 ? 30 : 38, lineHeight: 1.3, color: k.tih }}>{about}</div> : null}
      {c.handle && c.name ? <div style={{ display: 'flex', fontSize: 38, lineHeight: 1.3, color: k.tih }}>{`@${c.handle}`}</div> : null}
    </div>,
  ]}</List>
}

// «Это усталость» и ниже «И это тоже усталость»: явное сверху, неочевидное снизу, каждая фраза своей строкой
function TozheSlide(c: KartinkaCtx, q: NonNullable<ReturnType<typeof tozheOf>>): ReactElement {
  const G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style), k = cveta(c, 'svetlyy'), naFoto = !!fonFoto(c), temn = '#262321'
  const strok = (t: string) => (t.match(/[^.!?…]+(?:[.!?…]+|$)/gu) || [t]).map(x => x.trim()).filter(Boolean).join('\n')
  const list = c.style === 't_bloknot' || c.style === 't_kartochka' || c.style === 't_ramka', karty = c.style === 't_soobshchenie' || c.style === 't_pyatna' || c.style === 't_foto'
  const fa = karty ? k.svet : k.list, fb = c.style === 't_foto' ? ton('#FFFFFF', k.akc, 0.4, temn) : ton(k.list, c.pal.accent, 0.26, k.ink)
  const ia = c.style === 't_foto' ? temn : contrast(k.ink, fa) >= 4.5 ? k.ink : naCvete(fa, c.pal.text), ib = c.style === 't_foto' ? temn : k.ink
  // верх короче: там то, что все знают; низу больше места
  const sy = Math.round(P.y + P.h * 0.42), pad = karty ? 48 : 0, x = P.x + pad, w = P.w - pad * 2, ya = P.y + (karty ? 44 : 0), yb = sy + (karty ? 24 + 44 : c.style === 't_volna' ? 84 : 64), niz = P.y + P.h - (karty ? 40 : 0)
  const la = nabor(q.l, G, w, 160, 48, 84), lb = nabor(q.r, G, w, 190, 48, 84)
  const a = nabor(strok(q.tl), T, w, sy - ya - la.height - 28 - (c.style === 't_volna' ? 66 : 36), 30, 60), b = nabor(strok(q.tr), T, w, niz - yb - lb.height - 28, 30, 64)
  const akcB = contrast(k.akc, fb) >= 3 ? { t: 'тоже', cvet: k.akc } : { t: 'тоже', fon: mix(fb, k.akc, 0.5) }
  const cel = !list && !karty && c.style !== 't_volna'
  return <List c={c} k={k} plotno={naFoto} shapka={naFoto ? k.tih : tiho(naCvete(k.bg, c.pal.text), k.bg)} yv={c.style === 't_volna' ? prosvet(sy - 66, yb) : undefined}>{[
    cel ? <div key="n" style={{ position: 'absolute', left: 0, top: sy, width: W, height: H - sy, background: fb, display: 'flex' }} /> : null,
    list ? <div key="c" style={{ position: 'absolute', left: P.x, top: sy + 14, width: P.w, height: 4, background: mix(k.list, k.ink, 0.2), display: 'flex' }} /> : null,
    karty ? <div key="ka" style={{ position: 'absolute', left: P.x, top: P.y, width: P.w, height: sy - P.y, background: fa, borderRadius: 48, display: 'flex' }} /> : null,
    karty ? <div key="kb" style={{ position: 'absolute', left: P.x, top: sy + 24, width: P.w, height: P.y + P.h - sy - 24, background: fb, borderRadius: 48, display: 'flex' }} /> : null,
    <Tekst key="la" b={la} x={x} y={ya} color={ia} />, <Tekst key="a" b={a} x={x} y={ya + la.height + 28} color={ia} />,
    <Tekst key="lb" b={lb} x={x} y={yb} color={ib} slovo={akcB} />, <Tekst key="b" b={b} x={x} y={yb + lb.height + 28} color={ib} />,
  ]}</List>
}

// Одно начало на всех слайдах («Нет, спасибо, ...», «Больше не извиняюсь, что ...»): начало тихо сверху, новое крупно снизу
const slovaOf = (s: SlideLayout) => [s.big, s.small].filter(Boolean).join(' ').split(/\s+/).filter(Boolean)
function zachin(c: KartinkaCtx): string | null {
  const sr = (c.all || []).filter(s => s.n !== 1 && s.n !== c.total && !tozheOf(s) && !kolonkiOf(s) && !paraOf(s) && s.role !== 'list').map(slovaOf)
  if (sr.length < 4) return null
  const norm = (x: string) => x.toLowerCase().replace(/[^а-яёa-z]/giu, '')
  for (let d = 6; d >= 2; d--) {
    const schet = new Map<string, number>()
    for (const w of sr) if (w.length > d) { const kl = w.slice(0, d).map(norm).join(' '); schet.set(kl, (schet.get(kl) || 0) + 1) }
    const [kl, n] = [...schet].sort((x, y) => y[1] - x[1])[0] || ['', 0]
    const w = slovaOf(c.slide)
    if (n >= Math.max(4, sr.length * 0.7)) return w.length > d && w.slice(0, d).map(norm).join(' ') === kl ? w.slice(0, d).join(' ') : null
  }
  return null
}
// Фото на весь слайд: текст одним блоком внизу; компоновка 1 на светлой карточке поверх фото
function FotoSlide(c: KartinkaCtx, kuski: { t: string; krupno: boolean; max: number; min?: number; tiho?: boolean }[], dop?: ReactElement, hDop = 0): ReactElement {
  const k = cveta(c, 'svetlyy'), f = fonFoto(c), karta = c.variant === 1, temn = '#262321', pad = karta ? 56 : 0
  const w = CW - pad * 2, est = kuski.filter(q => q.t.trim()), zaz = 34, hM = NIZ - VERH - pad * 2 - hDop - zaz * Math.max(0, est.length - 1), dlina = est.reduce((n, q) => n + q.t.length, 0)
  const kk: Cveta = karta ? { ...k, bg: '#FFFDFA', list: '#FFFDFA', ink: temn, tih: tiho(temn, '#FFFDFA'), akc: contrast(c.pal.accent, '#FFFDFA') >= 3 ? c.pal.accent : k.akc, mark: mix('#FFFDFA', k.akc, 0.5) } : k
  // место делим по длине текста, крупному строки вдвое дороже
  const ves = est.map(q => q.t.length * (q.krupno ? 2.4 : 1)), vsego = ves.reduce((a, b) => a + b, 0) || 1
  const b = est.map((q, i) => nabor(q.t, shrift(c, q.krupno), w, est.length === 1 ? hM : Math.max(120, (hM * ves[i]) / vsego), q.min || 34, q.max))
  const hT = b.reduce((n, x) => n + x.height, 0) + zaz * Math.max(0, b.length - 1) + (hDop ? hDop + (b.length ? 44 : 0) : 0)
  let y = karta ? Math.max(VERH + pad, Math.min(NIZ - pad - hT, (H - hT) / 2 + 60)) : NIZ - hT
  const verh = y, deti: (ReactElement | null)[] = [karta ? <div key="karta" style={{ position: 'absolute', left: X, top: verh - pad, width: CW, height: hT + pad * 2, background: kk.list, borderRadius: 44, display: 'flex' }} /> : null]
  let bylo = false
  b.forEach((x, i) => { const sl = bylo ? null : slovoOf(c, kk, est[i].t); if (sl) bylo = true; deti.push(<Tekst key={i} b={x} x={X + pad} y={y} color={est[i].tiho ? kk.tih : kk.ink} slovo={sl} />); y += x.height + zaz })
  if (dop) deti.push(<div key="dop" style={{ position: 'absolute', left: X + pad, top: y + (b.length ? 10 : 0), width: w, display: 'flex', color: kk.ink }}>{dop}</div>)
  return <List c={c} k={k} shapka={f ? k.tih : undefined} plotno={!karta && dlina > 260}>{deti}</List>
}
function Foto1(c: KartinkaCtx): ReactElement {
  const cel = [c.slide.big, c.slide.small].filter(Boolean).join(' ').trim()
  if (c.slide.n === c.total && c.total > 1) {
    const about = (c.about || '').trim(), nik = c.handle && c.name ? `@${c.handle}` : ''
    return FotoSlide(c, [{ t: cel, krupno: true, max: 110, min: 44 }], <div style={{ display: 'flex', flexDirection: 'column' }}><div style={{ display: 'flex', fontSize: 46, fontWeight: 700, lineHeight: 1.25 }}>{c.name || (c.handle ? `@${c.handle}` : '')}</div>{about ? <div style={{ display: 'flex', fontSize: about.length > 40 ? 32 : 38, lineHeight: 1.3 }}>{about}</div> : null}{nik ? <div style={{ display: 'flex', fontSize: 38, lineHeight: 1.3 }}>{nik}</div> : null}</div>, 58 + (about ? 50 : 0) + (nik ? 50 : 0))
  }
  const p = paraOf(c.slide), n = zachin(c)
  if (p) return FotoSlide(c, [{ t: p.sovet, krupno: false, max: 62, min: 44, tiho: true }, { t: p.otvet, krupno: true, max: 104, min: 46 }])
  if (n) return FotoSlide(c, [{ t: n, krupno: false, max: 62, min: 44, tiho: true }, { t: slovaOf(c.slide).slice(n.split(' ').length).join(' '), krupno: true, max: 140, min: 46 }])
  const odin = !c.slide.big || !c.slide.small
  return FotoSlide(c, odin ? [{ t: cel, krupno: cel.length < 170, max: cel.length < 170 ? (c.slide.n === 1 ? 132 : 108) : 60 }] : [{ t: c.slide.big, krupno: true, max: c.slide.n === 1 ? 132 : 96, min: 46 }, { t: c.slide.small, krupno: false, max: 60 }])
}

export function Kartinka(c: KartinkaCtx): ReactElement {
  const posledniy = c.slide.n === c.total && c.total > 1, t = posledniy ? null : tozheOf(c.slide), k = posledniy ? null : kolonkiOf(c.slide)
  if (t) return TozheSlide(c, t)
  if (k) return KolonkiSlide(c, k)
  if (c.style === 't_foto') return Foto1(c)
  if (posledniy) return Final(c)
  const p = paraOf(c.slide), n = p || c.slide.n === 1 ? null : zachin(c)
  // то же устройство, что у пары: начало вместо совета, новое вместо ответа
  if (n) return ParaSlide(c, n, slovaOf(c.slide).slice(n.split(' ').length).join(' '), 34)
  return p ? ParaSlide(c, p.sovet, p.otvet) : TekstSlide(c)
}
