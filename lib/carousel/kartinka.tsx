/** @jsxRuntime automatic */
// Семейство «Фраза и ответ» (15.12; образцы Арины: карусель «совет, кадр, ответ», английские «A2 / C1», victoriia, «8 ошибок»).
// Сам понимает, что на слайде: пара «совет» и ответ, две колонки («Простой: ...» и «Проработанный: ...») или обычный текст.
// Рисованных человечков нет (Арина: «они у всех будут»): без фото слайд держат текст, цвет и один прием, со своим фото фото в середине.
// Девять шаблонов (c.style): галочка, сообщение, половины, блокнот, ярлык, карточка, пятна, волна, рамка. Ответ не мельче совета, палитра одна на карусель,
// цвета и шрифт меняет психолог. variant: 0 и 2 слева с подсветкой последней строки, 1 по центру (рамка: 0 и 1 по центру, 2 слева; галочка и сообщение всегда слева).
// Геометрия тут целиком своя: spec.ts нужен только для диалога и пометки «длинноват».
import type { ReactElement } from 'react'
import { greedy, paragraphs, measure, type Block } from './fit'
import { contrast, mix, type Palette, type TemplateStyle } from './styles'
import { pairOf } from './pairs'
import { kolonkiOf, paraOf } from './para-razbor'
import type { SlideLayout } from './layout'

const W = 1080, H = 1440, X = 76, CW = W - X * 2, VERH = 150, NIZ = H - 84
export type Kartinki = { l?: string | null; r?: string | null }
export type KartinkaCtx = {
  style: TemplateStyle; fontPair?: number; slide: SlideLayout; total: number; pal: Palette; handle: string; name: string; about?: string; avatar: string | null
  variant?: number; all?: SlideLayout[]; kartinki?: Kartinki | null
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
  for (let size = max; ; size -= 2) {
    const paras = ws.map(x => greedy(x, f, size, w)).map(ls => {
      for (let i = 0; i < ls.length - 1; i++) { const z = ls[i][ls[i].length - 1]; if (ls[i].length > 1 && korotkoe(z) && measure([z, ...ls[i + 1]].join(' '), f, size) <= w) { ls[i].pop(); ls[i + 1].unshift(z) } }
      return ls
    })
    const lines = paras.reduce((n, p) => n + p.length, 0)
    const height = lines * size * LH + Math.max(0, paras.length - 1) * Math.round(size * 0.35)
    const shir = Math.max(0, ...paras.flat().map(l => measure(l.join(' '), f, size)))
    if ((height <= h && shir <= w) || size <= min) return { paras, size, height, width: Math.min(w, shir), lines, longWord: false, sh }
  }
}
// marker: последняя строка подсвечена полосой, там обычно и стоит удар. polosa: каждая строка на своей полоске (ярлык)
function Tekst({ b, x, y, w, color, marker, polosa, centr }: { b: Nabor; x: number; y: number; w?: number; color: string; marker?: string; polosa?: string; centr?: boolean }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, ...(w ? { width: w } : {}), display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start', fontFamily: b.sh.family, fontWeight: b.sh.weight as 400 | 700, fontSize: b.size, lineHeight: LH, color }}>
      {b.paras.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start', marginTop: i ? Math.round(b.size * 0.35) : 0 }}>
          {p.map((l, k) => {
            const m = marker && i === b.paras.length - 1 && k === p.length - 1
            return (
              <div key={k} style={{ display: 'flex', position: 'relative', whiteSpace: 'pre', ...(polosa ? { background: polosa, padding: `${Math.round(b.size * 0.1)}px ${Math.round(b.size * 0.34)}px ${Math.round(b.size * 0.16)}px`, marginTop: k ? -2 : 0 } : {}) }}>
                {m ? <div style={{ position: 'absolute', left: -8, right: -10, top: Math.round(b.size * 0.56), height: Math.round(b.size * 0.46), background: marker, display: 'flex' }} /> : null}
                <span style={{ position: 'relative' }}>{l.join(' ')}</span>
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
function cveta(c: KartinkaCtx, vid: 'svetlyy' | 'ton' | 'akcent'): Cveta {
  const p = c.pal, naAkc = naCvete(p.accent, p.text), naListe = c.style === 't_bloknot' || c.style === 't_kartochka'
  const bg = vid === 'akcent' ? p.accent : vid === 'ton' && !naListe && !['t_yarlyk', 't_pyatna', 't_volna', 't_ramka'].includes(c.style) ? mix(p.bg, p.accent, 0.16) : p.bg
  const list = naListe ? mix(p.bg, '#FFFFFF', contrast(p.text, '#FFFFFF') >= 4.5 ? 0.9 : 0.1) : bg
  const ink = vid === 'akcent' && !naListe ? naAkc : contrast(p.text, list) >= 4.5 ? p.text : naCvete(list, p.text)
  // узор слайда: тихий тон, самый темный из тонов держит контраст с текстом, по нему же считаем приглушенный текст
  const k2 = vid === 'akcent' ? (naAkc === '#FFFFFF' ? '#000000' : '#FFFFFF') : p.accent, uzor: [string, string] = vid === 'akcent' ? [ton(bg, k2, 0.16, ink), ton(bg, k2, 0.08, ink)] : [ton(bg, k2, 0.24, ink), ton(bg, k2, 0.12, ink)]
  const pod = c.style === 't_pyatna' || c.style === 't_volna' ? uzor[0] : list
  return { uzor, bg, list, ink, tih: tiho(ink, pod), mark: vid === 'akcent' && !naListe ? mix(p.accent, naAkc, 0.24) : mix(list, p.accent, 0.32), akc: p.accent, naAkc, svet: mix(p.bg, '#FFFFFF', 0.88) }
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
function volna(n: number, y: number): string {
  const p: string[] = []
  for (let x = 0; x <= W; x += 30) { const g = (n - 1) * W + x; p.push(`${x} ${Math.round(y + 46 * Math.sin(g / 265) + 24 * Math.sin(g / 148 + 1.3))}`) }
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
function List({ c, k, children, shapka, yv }: { c: KartinkaCtx; k: Cveta; children: (ReactElement | null)[]; shapka?: string; yv?: number }) {
  const t = shapka || k.tih
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: k.bg, fontFamily: 'Onest' }}>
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
          {c.style === 't_volna' ? <path d={volna(c.slide.n, yv as number)} fill={k.uzor[0]} /> : pyatna(c.slide.n).map((q, i) => <path key={i} d={q.d} fill={k.uzor[q.k]} />)}
        </svg>
      ) : null}
      {children}
      <div style={{ position: 'absolute', left: X, right: X, top: 62, display: 'flex', justifyContent: 'space-between', fontSize: 34, color: t }}>
        <span>{c.handle ? `@${c.handle}` : c.name || ''}</span>
        <span>{`${c.slide.n}/${c.total}`}</span>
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

function ParaSlide(c: KartinkaCtx, sovet: string, otvet: string): ReactElement {
  const foto = c.kartinki?.l, G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style)
  const k = cveta(c, c.slide.n % 2 ? 'svetlyy' : 'ton'), naBg = tiho(naCvete(k.bg, c.pal.text), k.bg)
  const centr = centrOf(c), mark = centr || c.style === 't_volna' ? undefined : k.mark
  if (c.style === 't_poloviny') {
    const s = nabor(sovet, G, CW, 330, 52, 84), hb = Math.max(430, VERH + s.height + 84), svet = cveta(c, 'svetlyy')
    const o = nabor(otvet, G, CW, NIZ - hb - 90 - (foto ? 420 : 0), 50, foto ? 78 : 112)
    return <List c={c} k={svet} shapka={tiho(k.naAkc, k.akc)}>{[
      <div key="b" style={{ position: 'absolute', left: 0, top: 0, width: W, height: hb, background: k.akc, display: 'flex' }} />,
      <Tekst key="s" b={s} x={X} y={hb - 72 - s.height} color={k.naAkc} />,
      foto ? <Foto key="f" src={foto} x={X} y={hb + 60} w={CW} h={Math.max(240, NIZ - hb - 60 - 44 - o.height)} /> : null,
      <Tekst key="o" b={o} x={X} w={CW} centr={centr} y={foto ? NIZ - o.height : hb + Math.max(76, (H - hb - o.height) / 2 - 10)} color={svet.ink} marker={foto ? undefined : svet.mark} />,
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
  const o = nabor(otvet, G, P.w, P.h - hs - (c.style === 't_volna' ? 200 : 80) - (foto ? 400 : 0), 48, foto ? 78 : 116), yo = P.y + P.h - o.height, yf = P.y + hs + 40
  return <List c={c} k={k} shapka={naBg} yv={Math.max(P.y + hs + 90, yo - 130)}>{[
    ...verh,
    foto ? <Foto key="f" src={foto} x={P.x} y={yf} w={P.w} h={Math.max(200, yo - 40 - yf)} r={24} /> : null,
    <Tekst key="o" b={o} x={P.x} w={P.w} centr={centr} y={yo} color={k.ink} marker={foto ? undefined : mark} />,
  ]}</List>
}

// Две реакции: сверху длинное и нервное, снизу короткое и крупное на цвете
function KolonkiSlide(c: KartinkaCtx, q: NonNullable<ReturnType<typeof kolonkiOf>>): ReactElement {
  const G = shrift(c, true), fl = c.kartinki?.l, fr = c.kartinki?.r, korotko = q.tr.length < 34
  const k0 = cveta(c, 'svetlyy'), k = { ...k0, list: k0.bg }, listik = c.style === 't_kartochka' || ['t_soobshchenie', 't_bloknot', 't_pyatna', 't_ramka'].includes(c.style), vol = c.style === 't_volna'
  const naBg = tiho(naCvete(k0.bg, c.pal.text), k0.bg)
  const metka = (t: string, x: number, y: number, col: string, key: string) => <div key={key} style={{ position: 'absolute', left: x, top: y, display: 'flex', fontSize: 46, lineHeight: 1.2, color: col }}>{t}</div>
  // блоки: у карточки, сообщения и блокнота два отдельных листа, у остальных слайд пополам
  const otst = listik ? 56 : 0, verh = listik ? 140 : 0, hv = listik ? (korotko ? 600 : 530) : (korotko ? 760 : 660), yn = listik ? verh + hv + 28 : hv, hn = (listik ? H - 72 : H) - yn
  const px = listik ? 112 : X, pw = W - px * 2, yt = listik ? verh + 50 : VERH, wf = 290
  const fon = listik ? k0.svet : k0.bg, ink = naCvete(fon, c.pal.text) === '#FFFFFF' && contrast(c.pal.text, fon) >= 4.5 ? c.pal.text : contrast(c.pal.text, fon) >= 4.5 ? c.pal.text : naCvete(fon, c.pal.text)
  const a = nabor(q.tl, G, fl ? pw - wf - 36 : pw, yn - yt - 84 - 56, 42, 86), b = nabor(q.tr, G, fr ? pw - wf - 36 : pw, hn - 64 - 84 - 60, 42, korotko ? 164 : 96)
  const r = c.style === 't_soobshchenie' ? 56 : c.style === 't_bloknot' ? 18 : c.style === 't_ramka' ? 6 : 56
  const bez = { ...c, style: (listik && c.style !== 't_pyatna' ? 't_galochka' : c.style) as TemplateStyle }, kv = vol ? { ...k, uzor: [k.akc, k.akc] as [string, string] } : k
  return <List c={bez} k={kv} shapka={naBg} yv={vol ? yn - 20 : undefined}>{[
    listik ? <div key="v" style={{ position: 'absolute', left: otst, top: verh, width: W - otst * 2, height: hv, background: fon, borderRadius: r, ...(c.style === 't_soobshchenie' ? { borderBottomLeftRadius: 10 } : {}), display: 'flex' }} /> : null,
    vol ? null : <div key="n" style={{ position: 'absolute', left: otst, top: yn, width: W - otst * 2, height: hn, background: k.akc, borderRadius: listik ? r : 0, ...(c.style === 't_soobshchenie' ? { borderBottomRightRadius: 10 } : {}), display: 'flex' }} />,
    metka(q.l, px, yt, tiho(ink, fon), 'ml'), metka(q.r, px, yn + 56, tiho(k.naAkc, k.akc), 'mr'),
    <Tekst key="a" b={a} x={px} y={yt + 82} color={ink} />,
    <Tekst key="b" b={b} x={px} y={yn + 56 + 82} color={k.naAkc} />,
    fl ? <Foto key="fl" src={fl} x={W - px - wf} y={yt + 82} w={wf} h={Math.min(390, yn - yt - 82 - 50)} r={24} /> : null,
    fr ? <Foto key="fr" src={fr} x={W - px - wf} y={yn + 138} w={wf} h={Math.min(390, hn - 138 - 60)} r={24} /> : null,
  ]}</List>
}

function TekstSlide(c: KartinkaCtx): ReactElement {
  const cover = c.slide.n === 1, foto = c.kartinki?.l, G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style)
  const big = c.slide.big || (cover || c.slide.role === 'stop' ? c.slide.small : ''), small = c.slide.big ? c.slide.small : big ? '' : c.slide.small
  // обложка и короткая фраза на цвете (у ярлыка строки на полосках), остальные через один подкрашены
  const yarkiy = cover || !small, yarlyk = c.style === 't_yarlyk' && yarkiy
  const k = cveta(c, yarkiy && c.style !== 't_yarlyk' ? 'akcent' : c.slide.n % 2 ? 'svetlyy' : 'ton'), naBg = tiho(naCvete(k.bg, c.pal.text), k.bg)
  const centr = centrOf(c), b = nabor(big, G, yarlyk ? P.w - 110 : P.w, (small ? (cover ? 620 : 400) : P.h) * (foto ? 0.55 : 1) * (yarlyk ? 0.78 : 1), 50, cover || !small ? 148 : 112)
  const hb = b.height + (yarlyk ? b.lines * Math.round(b.size * 0.26) : 0)
  const m = small ? nabor(small, T, P.w, P.h - hb - 60 - (foto ? 420 : 0), 36, cover ? 66 : 74) : null
  // заголовок сверху, текст снизу: слайд занят целиком, а не прижат к верхнему краю
  const ym = m ? (big || foto ? P.y + P.h - m.height : P.y + Math.max(0, (P.h - m.height) / 2)) : 0
  const yb = !small && !foto ? P.y + Math.max(0, (P.h - hb) / 2 - 40) : P.y
  return <List c={c} k={k} shapka={naBg} yv={m && big ? Math.max(P.y + hb + 90, ym - 130) : 1130}>{[
    big ? <Tekst key="b" b={b} x={P.x} w={P.w} centr={centr} y={yb} color={yarlyk ? k.naAkc : k.ink} polosa={yarlyk ? k.akc : undefined} /> : null,
    foto ? <Foto key="f" src={foto} x={P.x} y={P.y + hb + 40} w={P.w} h={Math.max(220, P.h - hb - 80 - (m ? m.height : -40))} r={24} /> : null,
    m ? <Tekst key="m" b={m} x={P.x} w={P.w} centr={centr && !/^\s*\d/m.test(small)} y={ym} color={k.ink} /> : null,
  ]}</List>
}

function Final(c: KartinkaCtx): ReactElement {
  const yarlyk = c.style === 't_yarlyk', k = cveta(c, yarlyk ? 'svetlyy' : 'akcent'), foto = c.kartinki?.l, G = shrift(c, true), P = podlozhka(c.style), centr = centrOf(c)
  const fraza = [c.slide.big, c.slide.small].filter(Boolean).join(' ').trim(), about = (c.about || '').trim()
  const hz = 58 + (about ? 50 : 0) + (c.handle && c.name ? 50 : 0), niz = P.y + P.h, av = c.avatar && !foto && !centr ? 150 : 0, yv = niz - Math.max(hz, av)
  const f = nabor(fraza, G, P.w, yv - P.y - 80 - (foto ? 480 : 0), 48, 124), naBg = tiho(naCvete(k.bg, c.pal.text), k.bg)
  return <List c={c} k={k} shapka={naBg} yv={Math.max(P.y + f.height + 90, yv - 130)}>{[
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

export function Kartinka(c: KartinkaCtx): ReactElement {
  if (c.slide.n === c.total && c.total > 1) return Final(c)
  const k = kolonkiOf(c.slide)
  if (k) return KolonkiSlide(c, k)
  const p = paraOf(c.slide)
  return p ? ParaSlide(c, p.sovet, p.otvet) : TekstSlide(c)
}
