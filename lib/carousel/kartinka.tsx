/** @jsxRuntime automatic */
// Семейство «Фраза и ответ» (15.12; образцы Арины: карусель «совет, кадр, ответ», английские «A2 / C1», victoriia, «8 ошибок»).
// Сам понимает, что на слайде: пара «совет» и ответ, две колонки («Простой: ...» и «Проработанный: ...») или обычный текст.
// Рисованных человечков нет (Арина: «они у всех будут»): без фото слайд держат текст, цвет и один прием, со своим фото фото в середине.
// Одиннадцать шаблонов (c.style): галочка, сообщение, половины, блокнот, ярлык, карточка, пятна, волна, рамка, фото (на весь слайд), фестоны. Ответ не мельче совета, палитра одна на карусель,
// цвета и шрифт меняет психолог. variant: 0 и 2 слева с подсветкой последней строки, 1 по центру (рамка: 0 и 1 по центру, 2 слева; галочка и сообщение всегда слева).
// Геометрия тут целиком своя: spec.ts нужен только для диалога и пометки «длинноват».
import type { ReactElement } from 'react'
import { greedy, paragraphs, measure, type Block } from './fit'
import { contrast, mix, type Palette, type TemplateStyle } from './styles'
import { pairOf } from './pairs'
import { kolonkiOf, paraOf, tozheOf } from './para-razbor'
import type { SlideLayout } from './layout'

export const W = 1080, H = 1440, X = 76, CW = W - X * 2, VERH = 150, NIZ = H - 84
export type Kartinki = { l?: string | null; r?: string | null }
export type KartinkaCtx = {
  style: TemplateStyle; fontPair?: number; slide: SlideLayout; total: number; pal: Palette; handle: string; name: string; about?: string; avatar: string | null
  variant?: number; all?: SlideLayout[]; kartinki?: Kartinki | null; photos?: string[]; fs?: TemplateStyle; opts?: { accentKind?: string; mesto?: string; yazL?: string; yazR?: string }
}

// Шрифт: пара стиля (кнопка «Другой шрифт»). Перенос по словам, короткое слово в конце строки уводим вниз
export type Sh = { family: string; weight: number }
export const shrift = (c: KartinkaCtx, zhirnyy: boolean): Sh => { const p = pairOf(c.fs || c.style, c.fontPair); return zhirnyy ? { family: p.big.family, weight: p.big.weight } : { family: p.small.family, weight: p.small.weight } }
export type Nabor = Block & { sh: Sh; pg: number; lh: number }
// длинный текст живые разбивают на куски по смыслу с пустой строкой (слайды Арины 16.12): по 1-3 фразы, до 120 знаков
const abzacy = (t: string): string => {
  if (t.length < 170 || /\n/.test(t)) return t
  const out: string[] = []
  for (const f of t.split(/(?<=[.!?…][»)]?[.,]?)\s+/u)) { const k = out.length - 1; if (k >= 0 && out[k].length + f.length < 120) out[k] += ` ${f}`; else out.push(f) }
  return out.map(x => x.trim()).filter(Boolean).join('\n')
}
const LH = 1.14
export function nabor(t0: string, sh: Sh, w: number, h: number, min: number, max: number): Nabor {
  // с абзацами просторнее, но текст не должен от этого мельчать или вылезать за край (ревью 16.12): тогда набираем плотно, как раньше
  const t = abzacy(t0), a = naborT(t, t !== t0, sh, w, h, min, max)
  if (t === t0 || (a.height <= h && a.size >= 40)) return a
  const p = naborT(t0, false, sh, w, h, min, max)
  return a.height <= h && p.size < a.size * 1.12 ? a : p
}
function naborT(t: string, prostorno: boolean, sh: Sh, w: number, h: number, min: number, max: number): Nabor {
  const pg = prostorno ? 0.75 : 0.35, lh = prostorno && sh.weight < 600 ? 1.34 : LH, f = { ...sh, lh, paraGap: pg }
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
    const height = lines * size * lh + Math.max(0, paras.length - 1) * Math.round(size * pg)
    const shir = Math.max(0, ...paras.flat().map(l => measure(l.join(' '), f, size)))
    const vlez = (height <= h && shir <= w) || size <= min
    if (luchshiy && (!vlez || size < pervyy * 0.85)) return luchshiy.b
    if (!vlez) continue
    const n = paras.reduce((q, ls) => q + ls.slice(0, -1).filter(l => measure(l.join(' '), f, size) < w * 0.4).length + (ls.length > 1 && korotkoe(ls[ls.length - 1].join(' ')) ? 1 : 0)
      // «Ты правда устала. Я / бы тоже легла»: начало новой фразы висит в конце строки
      + ls.slice(0, -1).filter(l => l.length > 1 && korotkoe(l[l.length - 1]) && /[.!?…]»?$/.test(l[l.length - 2])).length, 0)
    const b: Nabor = { paras, size, height, width: Math.min(w, shir), lines, longWord: false, sh, pg, lh }
    if (!n) return b
    pervyy = pervyy || size
    if (!luchshiy || n < luchshiy.n) luchshiy = { b, n }
    if (size <= min) return luchshiy.b
  }
}
// обводка слова от руки: овал чуть не сходится концами, как ручкой
function Obvodka({ w, size, cvet }: { w: number; size: number; cvet: string }) {
  const px = Math.round(size * 0.32), ww = Math.round(w + px * 2), hh = Math.round(size * 1.42), p: string[] = []
  for (let i = 0; i <= 48; i++) { const a = -2.5 + (i / 48) * (Math.PI * 2 + 0.35), r = 0.94 + 0.05 * (i / 48); p.push(`${(ww / 2 + (ww / 2 - 4) * r * Math.cos(a)).toFixed(1)} ${(hh / 2 + (hh / 2 - 4) * r * Math.sin(a)).toFixed(1)}`) }
  return <svg width={ww} height={hh} viewBox={`0 0 ${ww} ${hh}`} style={{ position: 'absolute', left: -px, top: Math.round(size * -0.1) }}><path d={`M${p.join(' L')}`} fill="none" stroke={cvet} strokeWidth={Math.max(4, Math.round(size * 0.05))} strokeLinecap="round" /></svg>
}
// волна под словом от руки (16.12): ровный гребень, чуть выходит за слово
function Volna1({ w, size, cvet }: { w: number; size: number; cvet: string }) {
  const n = Math.max(2, Math.round(w / (size * 0.42))), s = w / n, a = Math.max(5, size * 0.07), hh = Math.round(a * 4)
  const d = Array.from({ length: n }, (_, i) => `Q${(i * s + s / 2 + 6).toFixed(1)} ${(i % 2 ? a * 3.4 : a * 0.6).toFixed(1)} ${((i + 1) * s + 6).toFixed(1)} ${(a * 2).toFixed(1)}`).join(' ')
  return <svg width={Math.round(w + 12)} height={hh} viewBox={`0 0 ${Math.round(w + 12)} ${hh}`} style={{ position: 'absolute', left: -6, top: Math.round(size * 0.98) }}><path d={`M6 ${(a * 2).toFixed(1)} ${d}`} fill="none" stroke={cvet} strokeWidth={Math.max(4, Math.round(size * 0.055))} strokeLinecap="round" strokeLinejoin="round" /></svg>
}
// курсив с засечками рядом с жирным (16.12): чуть крупнее, но не шире самого слова, чтобы строка не выросла
function kursiv(t: string, b: Nabor) {
  const sh: Sh = { family: 'Playfair Italic', weight: 400 }, k = Math.min(1.1, measure(t.trim(), b.sh, b.size) / Math.max(1, measure(t.trim(), sh, b.size)))
  return { fontFamily: sh.family, fontWeight: 400 as const, fontSize: Math.round(b.size * k), lineHeight: b.lh / k }
}
// slovo: главные слова слайда цветом, маркером или чертой (кнопка «Выделение»)
export type Slovo = { t: string; cvet?: string; fon?: string; cherta?: boolean; zhir?: Sh; krug?: string; volna?: string; ital?: boolean }
// marker: последняя строка подсвечена полосой, там обычно и стоит удар. polosa: каждая строка на своей полоске (ярлык)
export function Tekst({ b, x, y, w, color, marker, polosa, centr, slovo }: { b: Nabor; x: number; y: number; w?: number; color: string; marker?: string; polosa?: string; centr?: boolean; slovo?: Slovo | null }) {
  // главные слова: какие по счету слова подряд совпали с выделением слайда (раскладка его уже прислала)
  const chist = (t: string) => t.toLowerCase().replace(/[^а-яёa-z0-9]/giu, '')
  const vse = b.paras.flat().flat(), isk = slovo ? slovo.t.split(/\s+/).map(chist).filter(Boolean) : [], est = new Set<number>()
  if (isk.length) for (let i = 0; i + isk.length <= vse.length; i++) if (isk.every((q, j) => chist(vse[i + j]) === q)) { isk.forEach((_, j) => est.add(i + j)); break }
  let nomer = 0
  if (est.size) marker = undefined
  return (
    <div style={{ position: 'absolute', left: x, top: y, ...(w ? { width: w } : {}), display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start', fontFamily: b.sh.family, fontWeight: b.sh.weight as 400 | 700, fontSize: b.size, lineHeight: b.lh, color }}>
      {b.paras.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start', marginTop: i ? Math.round(b.size * b.pg) : 0 }}>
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
                    {q.da && slovo?.volna ? <Volna1 w={measure(q.t.trim(), b.sh, b.size)} size={b.size} cvet={slovo.volna} /> : null}
                    {q.da && slovo?.krug ? <Obvodka w={measure(q.t.trim(), b.sh, b.size)} size={b.size} cvet={slovo.krug} /> : null}
                    <span style={{ position: 'relative', whiteSpace: 'pre', ...(q.da && slovo?.ital ? kursiv(q.t, b) : {}), ...(q.da && slovo?.cvet ? { color: slovo.cvet, ...(slovo.zhir ? { fontFamily: slovo.zhir.family, fontWeight: slovo.zhir.weight as 400 | 700 } : {}) } : {}) }}>{q.t}</span>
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

export const naCvete = (bg: string, ink: string) => (contrast('#FFFFFF', bg) >= 4.5 ? '#FFFFFF' : contrast(ink, bg) >= 4.5 ? ink : '#111111')
export const tiho = (ink: string, bg: string) => { for (const k of [0.35, 0.25, 0.15, 0]) { const c = mix(ink, bg, k); if (contrast(c, bg) >= 4.5) return c } return ink }
// цвета слайда: обычный, подкрашенный (через один, чтобы листалось не одинаково) и залитый акцентом
// list: на чем лежит текст (у блокнота и карточки белый лист), ink и tih читаются именно на нем
export type Cveta = { bg: string; list: string; ink: string; tih: string; mark: string; akc: string; naAkc: string; svet: string; uzor: [string, string] }
const FOTO_AKC = '#F2C14E'
// фото этого слайда фоном: свое, из общих по кругу или соседнего слайда (его уже подставил сервер)
const fonFoto = (c: KartinkaCtx): string | null => (c.style !== 't_foto' ? null : c.kartinki?.l || (c.photos?.length ? c.photos[(c.slide.n - 1) % c.photos.length] : null))
export function cveta(c: KartinkaCtx, vid: 'svetlyy' | 'ton' | 'akcent'): Cveta {
  if (c.style === 't_foto') {
    // поверх фото текст всегда белый, фото затемнено; без фото обычные цвета палитры
    const f = fonFoto(c), bg = f ? '#262321' : c.pal.bg, ink = f ? '#FFFFFF' : c.pal.text, akc = contrast(c.pal.accent, bg) >= 4.5 ? c.pal.accent : f ? FOTO_AKC : c.pal.accent
    return { bg, list: bg, ink, tih: f ? '#E9E4DD' : tiho(ink, bg), mark: mix(bg, akc, 0.45), akc, naAkc: naCvete(akc, '#262321'), svet: '#FFFFFF', uzor: [bg, bg] }
  }
  const p = c.pal, naAkc = naCvete(p.accent, p.text), naListe = c.style === 't_bloknot' || c.style === 't_kartochka'
  const bg = vid === 'akcent' ? p.accent : vid === 'ton' && !naListe && !['t_yarlyk', 't_pyatna', 't_volna', 't_ramka', 't_festony'].includes(c.style) ? mix(p.bg, p.accent, 0.16) : p.bg
  const list = naListe ? mix(p.bg, '#FFFFFF', contrast(p.text, '#FFFFFF') >= 4.5 ? 0.9 : 0.1) : bg
  const ink = vid === 'akcent' && !naListe ? naAkc : contrast(p.text, list) >= 4.5 ? p.text : naCvete(list, p.text)
  // узор слайда: тихий тон, самый темный из тонов держит контраст с текстом, по нему же считаем приглушенный текст
  const k2 = vid === 'akcent' ? (naAkc === '#FFFFFF' ? '#000000' : '#FFFFFF') : p.accent, uzor: [string, string] = vid === 'akcent' ? [ton(bg, k2, 0.16, ink), ton(bg, k2, 0.08, ink)] : [ton(bg, k2, 0.24, ink), ton(bg, k2, 0.12, ink)]
  if (c.style === 't_festony') uzor[0] = vid === 'akcent' ? p.bg : p.accent // край: второй цвет, на обложке наоборот
  const pod = c.style === 't_pyatna' || c.style === 't_volna' ? uzor[0] : list
  return { uzor, bg, list, ink, tih: tiho(ink, pod), mark: vid === 'akcent' && !naListe ? mix(p.accent, naAkc, 0.24) : mix(list, p.accent, 0.32), akc: p.accent, naAkc, svet: mix(p.bg, '#FFFFFF', 0.88) }
}

// Выделение главных слов: цветом, а где цвет на этом фоне не читается, полосой
export function slovoOf(c: KartinkaCtx, k: Cveta, gde: string): Slovo | null {
  const t = (c.slide.accent || '').trim()
  if (!t || !gde.includes(t)) return null
  const vid = c.opts?.accentKind, naFone = k.bg === k.akc && k.list === k.bg
  if (vid === 'underline') return { t, fon: naFone ? k.ink : k.akc, cherta: true }
  // рядом с рукописным шрифтом курсив с засечками чужой: слово просто цветом
  if (vid === 'ital' && !/Caveat|Bad Script/.test(shrift(c, true).family)) return { t, ital: true, ...(naFone || contrast(k.akc, k.list) < 3 ? {} : { cvet: k.akc }) }
  if (vid === 'wave') return { t, volna: naFone || contrast(k.akc, k.list) < 3 ? k.ink : k.akc }
  if (vid === 'circle') return contrast(k.akc, k.list) >= 3 && !naFone ? { t, krug: k.akc, cvet: k.akc } : { t, krug: k.ink }
  if (vid === 'marker' || naFone || contrast(k.akc, k.list) < 3) return { t, fon: k.mark }
  return { t, cvet: k.akc }
}

// Поле текста и то, на чем он лежит: чистый фон, лист блокнота или карточка
type Pole = { x: number; y: number; w: number; h: number }
export function podlozhka(style: TemplateStyle): Pole {
  if (style === 't_bloknot') return { x: 124, y: 270, w: 832, h: H - 270 - 130 }
  if (style === 't_kartochka') return { x: 126, y: 220, w: 828, h: H - 220 - 150 }
  if (style === 't_festony') return { x: 92, y: 210, w: 896, h: H - 210 - 270 }
  if (style === 't_ramka') return { x: 112, y: 200, w: 856, h: H - 200 - 130 }
  return { x: X, y: VERH, w: CW, h: NIZ - VERH }
}
export const centrOf = (c: KartinkaCtx) => (c.style === 't_ramka' ? c.variant !== 2 : c.variant === 1 && c.style !== 't_galochka' && c.style !== 't_soobshchenie')
// тон подложки под текстом: ослабляем, пока текст на нем не читается от 4.5
export const ton = (bg: string, k2: string, sila: number, ink: string) => { for (let k = sila; k > 0.02; k -= 0.03) { const q = mix(bg, k2, k); if (contrast(ink, q) >= 4.5) return q } return bg }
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
export function List({ c, k, children, shapka, yv, plotno, ten = 0.5, bezFoto }: { c: KartinkaCtx; k: Cveta; children: (ReactElement | null)[]; shapka?: string; yv?: Volna; plotno?: boolean; ten?: number; bezFoto?: boolean }) {
  const t = shapka || k.tih, foto = bezFoto ? null : fonFoto(c)
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: k.bg, fontFamily: 'Onest' }}>
      {foto ? <img src={foto} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, objectFit: 'cover' }} /> : null}
      {foto ? <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', background: `rgba(16,14,12,${plotno ? Math.max(ten, 0.6) : ten})` }} /> : null}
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
      {c.style === 't_festony' ? (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
          <rect x={0} y={0} width={W} height={44} fill={k.uzor[0]} /><rect x={0} y={H - 44} width={W} height={44} fill={k.uzor[0]} />
          {[0, 1, 2, 3, 4, 5].flatMap(i => [<circle key={`v${i}`} cx={90 + i * 180} cy={44} r={90} fill={k.uzor[0]} />, <circle key={`n${i}`} cx={90 + i * 180} cy={H - 44} r={90} fill={k.uzor[0]} />])}
        </svg>
      ) : null}
      {c.style === 't_ramka' ? <div style={{ position: 'absolute', left: 36, top: 36, width: W - 72, height: H - 72, border: `3px solid ${mix(k.bg, k.ink, 0.55)}`, borderRadius: 6, display: 'flex' }} /> : null}
      {c.style === 't_pyatna' || (c.style === 't_volna' && yv) ? (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>
          {c.style === 't_volna' ? <path d={volna(c.slide.n, yv as Volna)} fill={k.uzor[0]} /> : pyatna(c.slide.n).map((q, i) => <path key={i} d={q.d} fill={k.uzor[q.k]} />)}
        </svg>
      ) : null}
      {children}
      {c.style === 't_festony' ? (c.slide.n === c.total && c.total > 1 ? null : <div style={{ position: 'absolute', left: 0, width: W, top: H - 212, display: 'flex', justifyContent: 'center', fontSize: 32, color: t }}>{c.handle ? `@${c.handle}` : c.name || ''}</div>) : <div style={{ position: 'absolute', left: X, right: X, top: 62, display: 'flex', justifyContent: 'space-between', fontSize: 34, color: t }}>
        <span>{c.handle ? `@${c.handle}` : c.name || ''}</span>
        <span>{c.total > 1 ? `${c.slide.n}/${c.total}` : ''}</span>
      </div>}
    </div>
  )
}
export const Foto = ({ src, x, y, w, h, r = 32 }: { src: string; x: number; y: number; w: number; h: number; r?: number }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: r, overflow: 'hidden', display: 'flex' }}>
    <img src={src} width={w} height={h} style={{ width: w, height: h, objectFit: 'cover' }} />
  </div>
)
export const bezKav = (t: string) => t.replace(/^«/, '').replace(/»[.,]?$/, '')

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
    const kv = 84, s = nabor(bezKav(sovet), T, P.w - kv - 34, foto ? 190 : 280, foto ? 36 : 48, 68); hs = Math.max(kv, s.height)
    verh = [
      <div key="k" style={{ position: 'absolute', left: P.x, top: P.y + Math.max(0, (s.size * LH - kv) / 2), width: kv, height: kv, borderRadius: 20, background: k.akc, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width={52} height={52} viewBox="0 0 52 52"><path d="M10 28 L22 39 L43 14" fill="none" stroke={k.naAkc} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>,
      <Tekst key="s" b={s} x={P.x + kv + 34} y={P.y} color={k.ink} />,
    ]
  } else if (c.style === 't_soobshchenie') {
    const s = nabor(bezKav(sovet), T, 700, foto ? 130 : 300, foto ? 36 : 46, 62), pw = Math.min(P.w, s.width + 96); hs = s.height + 76
    verh = [
      <div key="p" style={{ position: 'absolute', left: P.x, top: P.y, width: pw, height: hs, background: k.svet, borderRadius: 44, borderBottomLeftRadius: 8, display: 'flex' }} />,
      <Tekst key="s" b={s} x={P.x + 46} y={P.y + 38} color={naCvete(k.svet, c.pal.text)} />,
    ]
  } else if (c.style === 't_yarlyk') {
    const s = nabor(sovet, G, P.w - 60, foto ? 190 : 300, foto ? 36 : 46, 68); hs = s.height + s.lines * Math.round(s.size * 0.26)
    verh = [<Tekst key="s" b={s} x={P.x} w={P.w} y={P.y} color={k.naAkc} polosa={k.akc} centr={centr} />]
  } else {
    const s = nabor(sovet, T, P.w, foto ? 190 : 260, foto ? 36 : 46, 62); hs = s.height
    verh = [
      <Tekst key="s" b={s} x={P.x} w={P.w} centr={centr} y={P.y} color={k.tih} />,
    ]
  }
  if (foto) {
    const yf = P.y + 235, nab = (hf: number) => nabor(otvet, otvet.length > 200 ? T : G, P.w, P.y + P.h - yf - hf - 46, 24, 66)
    // длинный ответ: уступает снимок, а не буквы
    let hf = Math.round(P.h * 0.5), ob = nab(hf)
    while ((ob.size < 44 || ob.height > P.y + P.h - yf - hf - 46) && hf > 260) { hf -= 40; ob = nab(hf) }
    const yt = yf + hf + 46
    return <List c={c} k={k} shapka={naBg}>{[...verh, <Foto key="f" src={foto} x={P.x} y={yf} w={P.w} h={hf} r={20} />, <Tekst key="o" b={ob} x={P.x} w={P.w} centr={centr} y={yt} color={k.ink} slovo={slovoOf(c, k, otvet)} />]}</List>
  }
  const o = nabor(otvet, G, P.w, P.h - hs - (c.style === 't_volna' ? 200 : 80) - (foto ? 400 : 0), 28, foto ? 78 : 116 + krupnee), yo = P.y + P.h - o.height, yf = P.y + hs + 40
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
  // имя колонки просто жирным словом: таблетка с рамкой выглядела кнопкой из программы (16.12)
  const plashka = (t: string, x: number, zal: boolean, key: string) => (
    <div key={key} style={{ position: 'absolute', left: x, top: yt + 8, display: 'flex', fontSize: 40, lineHeight: 1.2, fontWeight: 700, color: zal ? (contrast(k.akc, fr0) >= 3 ? k.akc : inkR) : tiho(inkL, fl0) }}>{t}</div>)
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

// одна фраза на слайде («Тебе проще считать себя ленивой, чем признать: сил нет»); рассказ из нескольких фраз набираем спокойно
export const odnaFraza = (t: string) => t.length <= 120 && !/\n|[.!?…]»?\s+\S/u.test(t.trim())
function TekstSlide(c: KartinkaCtx): ReactElement {
  const cover = c.slide.n === 1, foto = c.kartinki?.l, G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style)
  // одна короткая мысль без заголовка и есть главный слайд: крупно, а не текстом помельче
  const big = c.slide.big || (cover || c.slide.role === 'stop' || odnaFraza(c.slide.small) ? c.slide.small : ''), small = c.slide.big ? c.slide.small : big ? '' : c.slide.small
  // обложка и короткая фраза на цвете (у ярлыка строки на полосках), остальные через один подкрашены
  const yarkiy = cover || c.slide.role === 'stop' || (!small && c.slide.n % 3 === 0), yarlyk = c.style === 't_yarlyk' && yarkiy
  const k = cveta(c, yarkiy && c.style !== 't_yarlyk' ? 'akcent' : c.slide.n % 2 ? 'svetlyy' : 'ton'), naBg = tiho(naCvete(k.bg, c.pal.text), k.bg)
  // длинный рассказ: заголовок скромнее, тексту больше места, и читать его удобно только от левого края
  const dolgo = !cover && small.length > 300, centr = centrOf(c) && !dolgo, b = nabor(big, G, yarlyk ? P.w - 110 : P.w, (small ? (cover ? 620 : dolgo ? 180 : 400) : P.h) * (foto ? 0.55 : 1) * (yarlyk ? 0.78 : 1), 50, cover || !small ? 148 : dolgo ? 72 : 112)
  const hb = b.height + (yarlyk ? b.lines * Math.round(b.size * 0.26) : 0)
  const m = small ? nabor(small, T, P.w, P.h - hb - 60 - (foto ? 420 : 0), 26, cover ? 66 : big ? 74 : 86) : null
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
  const list = c.style === 't_bloknot' || c.style === 't_kartochka' || c.style === 't_ramka' || c.style === 't_festony', karty = c.style === 't_soobshchenie' || c.style === 't_pyatna' || c.style === 't_foto'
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
// Фото на весь слайд (по живым каруселям, которые прислала Арина 16.12): главное тут снимок, текст скромный.
// 0: белый текст по центру, мысль выше середины, пояснение ниже; 1: светлая карточка поверх почти нетронутого фото; 2: снимок только на обложке и в конце, внутри темный лист, как личная заметка
// mesto: куда поставить текст, чтобы не закрыть лицо (Арина 16.12); без выбора каждая компоновка ставит сама
const naMeste = (m: string | undefined, hT: number, sam: number, verh = VERH + 30, niz = NIZ) => Math.round(m === 'verh' ? verh : m === 'niz' ? Math.max(verh, niz - hT) : m === 'seredina' ? Math.max(verh, (H - hT) / 2) : sam)
type Kusok = { t: string; krupno: boolean; tiho?: boolean }
function FotoSlide(c: KartinkaCtx, kuski: Kusok[], podpis = false): ReactElement {
  const k = cveta(c, 'svetlyy'), f = fonFoto(c), est = kuski.filter(q => q.t.trim()), v = c.variant || 0, cover = c.slide.n === 1, temn = '#3A3633', B = shrift(c, true)
  const about = (c.about || '').trim(), kto = c.name || (c.handle ? `@${c.handle}` : ''), hp = podpis ? 54 + (about ? 46 : 0) : 0
  const Podpis = ({ x, y, w, col, centr }: { x: number; y: number; w: number; col: string; centr: boolean }) => (
    <div style={{ position: 'absolute', left: x, top: y, width: w, display: 'flex', flexDirection: 'column', alignItems: centr ? 'center' : 'flex-start', color: col }}>
      <div style={{ display: 'flex', fontSize: 42, fontWeight: 700, lineHeight: 1.25 }}>{kto}</div>
      {about ? <div style={{ display: 'flex', fontSize: about.length > 40 ? 30 : 36, lineHeight: 1.3 }}>{about}</div> : null}
    </div>)
  if (v === 1) {
    const list = '#F8F3EE', pad = 58, w = CW - pad * 2, kk: Cveta = { ...k, bg: list, list, ink: temn, tih: tiho(temn, list), akc: contrast(c.pal.accent, list) >= 3 ? c.pal.accent : mix(c.pal.accent, '#000000', 0.42), mark: mix(list, k.akc, 0.5) }
    const b = est.map(q => nabor(q.t, shrift(c, q.krupno), w, q.krupno && est.length > 1 ? 420 : 860 - hp, 34, q.krupno ? (cover ? 88 : 66) : 50))
    const hT = b.reduce((n, x) => n + x.height, 0) + 36 * Math.max(0, b.length - 1) + (hp ? hp + 44 : 0)
    let y = naMeste(c.opts?.mesto, hT, Math.max(VERH + pad, Math.min(NIZ - pad - hT, (H - hT) / 2)), VERH + pad, NIZ - pad), bylo = false
    const deti: (ReactElement | null)[] = [<div key="karta" style={{ position: 'absolute', left: X, top: y - pad, width: CW, height: hT + pad * 2, background: list, borderRadius: 24, display: 'flex' }} />]
    b.forEach((x, i) => { const sl = bylo ? null : slovoOf(c, kk, est[i].t); if (sl) bylo = true; deti.push(<Tekst key={i} b={x} x={X + pad} y={y} color={est[i].tiho ? kk.tih : kk.ink} slovo={sl && !est[i].krupno ? { ...sl, zhir: B } : sl} />); y += x.height + 36 })
    if (podpis) deti.push(<Podpis key="p" x={X + pad} y={y + 8} w={w} col={kk.ink} centr={false} />)
    return <List c={c} k={k} ten={0.22} shapka={f ? '#FFFFFF' : undefined}>{deti}</List>
  }
  if (v === 2 && !cover && !podpis && !c.slide.pic?.l) {
    const list = '#171513', ink = '#E9E5DF', kk: Cveta = { ...k, bg: list, list, ink, tih: '#A8A199', akc: contrast(c.pal.accent, list) >= 4.5 ? c.pal.accent : FOTO_AKC, mark: mix(list, k.akc, 0.4) }
    const b = est.map(q => nabor(q.t, shrift(c, q.krupno), CW, q.krupno && est.length > 1 ? 340 : 980, 36, q.krupno ? (est.length === 1 ? 92 : 72) : 52))
    const hT = b.reduce((n, x) => n + x.height, 0) + 44 * Math.max(0, b.length - 1)
    let y = Math.round(hT > 620 ? VERH + 60 : Math.max(VERH + 60, (H - hT) / 2 - 40)), bylo = false
    const deti: (ReactElement | null)[] = []
    b.forEach((x, i) => { const sl = bylo ? null : slovoOf(c, kk, est[i].t); if (sl) bylo = true; deti.push(<Tekst key={i} b={x} x={X} y={y} color={est[i].tiho ? kk.tih : ink} slovo={sl} />); y += x.height + 44 })
    return <List c={c} k={kk} shapka={kk.tih} bezFoto>{deti}</List>
  }
  if (v === 2) {
    const b = est.map(q => nabor(q.t, shrift(c, q.krupno), CW, est.length === 1 ? 900 - hp : q.krupno ? 640 : 420, 36, q.krupno ? (cover ? 112 : 92) : 54))
    const hV = b.reduce((n, x) => n + x.height, 0) + 30 * Math.max(0, b.length - 1) + (hp ? hp + 44 : 0)
    let y = naMeste(c.opts?.mesto, hV, NIZ - hV), bylo = false
    const deti: (ReactElement | null)[] = []
    b.forEach((x, i) => { const sl = bylo ? null : slovoOf(c, k, est[i].t); if (sl) bylo = true; deti.push(<Tekst key={i} b={x} x={X} y={y} color={est[i].tiho ? k.tih : k.ink} slovo={sl} />); y += x.height + 30 })
    if (podpis) deti.push(<Podpis key="p" x={X} y={y + 14} w={CW} col={k.ink} centr={false} />)
    return <List c={c} k={k} shapka={f ? k.tih : undefined} ten={0.52}>{deti}</List>
  }
  const x = 120, w = W - x * 2, dolgo = est.reduce((n, q) => n + q.t.length, 0) > 260
  const b = est.map(q => nabor(q.t, shrift(c, q.krupno), w, est.length === 1 ? 900 : q.krupno ? 360 : 640, 36, q.krupno ? (cover ? 82 : 72) : est.length === 1 ? 58 : 50))
  const deti: (ReactElement | null)[] = []
  // одна мысль чуть ниже середины; мысль и пояснение разведены, чтобы между ними было видно снимок
  const m = c.opts?.mesto, hG = b.reduce((n, q) => n + q.height, 0) + 56 * (b.length - 1), yG = naMeste(m, hG, 0, VERH + 30, NIZ - 40 - (hp ? hp + 60 : 0))
  const y1 = m ? yG : b.length === 1 ? Math.min(H * 0.56 - b[0].height / 2, NIZ - hp - 90 - b[0].height) : cover ? H * 0.46 - b[0].height / 2 : Math.max(VERH + 60, H * 0.27 - b[0].height / 2)
  const y2 = m && b.length > 1 ? yG + b[0].height + 56 : b.length > 1 ? Math.max(y1 + b[0].height + 56, Math.min(H * 0.7 - b[1].height / 2, NIZ - 50 - b[1].height)) : 0
  let bylo = false
  b.forEach((q, i) => { const sl = bylo ? null : slovoOf(c, k, est[i].t); if (sl) bylo = true; deti.push(<Tekst key={i} b={q} x={x} w={w} centr={!dolgo} y={Math.round(Math.max(VERH, i ? y2 : y1))} color={k.ink} slovo={sl} />) })
  if (podpis) deti.push(<Podpis key="p" x={x} y={NIZ - hp - 20} w={w} col={k.ink} centr />)
  return <List c={c} k={k} shapka={f ? k.tih : undefined} ten={dolgo ? 0.62 : 0.5}>{deti}</List>
}
function Foto1(c: KartinkaCtx): ReactElement {
  const cel = [c.slide.big, c.slide.small].filter(Boolean).join(' ').trim(), p = paraOf(c.slide)
  if (c.slide.n === c.total && c.total > 1) return FotoSlide(c, [{ t: cel, krupno: true }], true)
  if (p) return FotoSlide(c, [{ t: p.sovet, krupno: c.variant === 0 || !c.variant, tiho: c.variant === 2 }, { t: p.otvet, krupno: !!c.variant && p.otvet.length < 170 }])
  // одно начало на слайдах тут одной фразой: она и так короткая, делить ее незачем
  if (c.slide.n > 1 && c.slide.big && c.slide.small && c.slide.big.length < 60) return FotoSlide(c, [{ t: c.slide.big, krupno: true }, { t: c.slide.small, krupno: false }])
  if (cel.length < 150) return FotoSlide(c, c.slide.n === 1 && c.slide.small ? [{ t: c.slide.big, krupno: true }, { t: c.slide.small, krupno: false }] : [{ t: cel, krupno: c.slide.n === 1 || odnaFraza(cel) }])
  return FotoSlide(c, c.slide.big.length < 60 && c.variant !== 1 ? [{ t: c.slide.big, krupno: true }, { t: c.slide.small, krupno: false }] : [{ t: cel, krupno: false }])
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
