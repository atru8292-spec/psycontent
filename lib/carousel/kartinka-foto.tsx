/** @jsxRuntime automatic */
// «Кадр» и «Цвет и фото» по слайдам, которые прислала Арина 16.12 (вторая пачка). Взято устройство, не чужой вид.
// Кадр: свое фото на весь слайд, темнеет только там, где лежат слова; крупный счет «2/6» у заголовка, внизу о блоге и ник.
// Цвет и фото: плотный цвет с крупным текстом и свое фото полосой; без фото весь слайд цветом.
import type { ReactElement } from 'react'
import { contrast, mix } from './styles'
import { measure } from './fit'
import { kolonkiOf, paraOf, tozheOf } from './para-razbor'
import { W, H, X, CW, Tekst, nabor, shrift, cveta, slovoOf, centrOf, naCvete, odnaFraza, tiho, type Cveta, type KartinkaCtx, type Nabor } from './kartinka'

type Kusok = { t: string; zhir: boolean }
const posledniy = (c: KartinkaCtx) => c.slide.n === c.total && c.total > 1
const fotoOf = (c: KartinkaCtx) => c.kartinki?.l || (c.photos?.length ? c.photos[(c.slide.n - 1) % c.photos.length] : null)
// слайд на заголовок и части: у пары главным идет ответ, у обычного слайда короткое начало; длинное начало остается обычным текстом
function kuskiOf(c: KartinkaCtx): Kusok[] {
  const p = paraOf(c.slide), k = kolonkiOf(c.slide), t = tozheOf(c.slide), { big, small } = c.slide
  if (k) return [...(k.sit ? [{ t: k.sit, zhir: true }] : []), { t: `${k.l}: ${k.tl}`, zhir: false }, { t: `${k.r}: ${k.tr}`, zhir: !k.sit }]
  if (t) return [{ t: `${t.l}: ${t.tl}`, zhir: false }, { t: `${t.r}: ${t.tr}`, zhir: true }]
  if (p) return [{ t: p.sovet, zhir: p.sovet.length <= 70 }, { t: p.otvet, zhir: p.sovet.length > 70 && p.otvet.length < 120 }]
  const a = (big || small).trim(), b = big ? (small || '').trim() : ''
  return [{ t: a, zhir: c.slide.n === 1 || (b ? a.length < 90 : odnaFraza(a)) }, ...(b ? [{ t: b, zhir: false }] : [])]
}
// части по порядку, ужимаем все вместе, пока не влезут: так заголовок не остается огромным над мелким текстом
function ulozhit(c: KartinkaCtx, q: Kusok[], w: (i: number) => number, mest: number, maxZ: number, maxT: number, zazor: number, ct = c): { b: Nabor[]; h: number } {
  for (let k = 1; ; k -= 0.06) {
    const b = q.map((x, i) => nabor(x.t, x.zhir ? shrift(c, true) : shrift(ct, false), w(i), 4000, 26, Math.max(26, Math.round((x.zhir ? maxZ : maxT) * k / 2) * 2)))
    const h = b.reduce((n, x) => n + x.height, 0) + zazor * (b.length - 1)
    if (h <= mest || k < 0.4) return { b, h }
  }
}
const kto = (c: KartinkaCtx) => c.name || (c.handle ? `@${c.handle}` : '')

// 0: текст сверху, счет слева от заголовка; 1: текст внизу, счет над заголовком; 2: внизу, пояснение сдвинуто вправо, без счета
export function Kadr(c: KartinkaCtx): ReactElement {
  const f = fotoOf(c), v = c.variant || 0, cover = c.slide.n === 1, fin = posledniy(c), bg = f ? '#1D1916' : c.pal.bg
  const ink = contrast(c.pal.text, bg) >= 7 ? c.pal.text : f ? '#FFFFFF' : naCvete(bg, '#1D1916'), akc = contrast(c.pal.accent, bg) >= 4.5 ? c.pal.accent : ink
  const k: Cveta = { ...cveta({ ...c, style: 't_galochka' }, 'svetlyy'), bg, list: bg, ink, akc, mark: mix(bg, akc, 0.45) }
  const q = fin ? [{ t: [c.slide.big, c.slide.small].filter(Boolean).join(' '), zhir: true }] : kuskiOf(c), m = c.opts?.mesto, about = (c.about || '').trim()
  const B = shrift(c, true), schet = !cover && !fin && v !== 2 && c.total > 3 ? `${c.slide.n - 1}/${c.total - 2}` : '', kg = 116
  const x0 = 84, sw = schet ? Math.round(measure(schet, B, kg)) : 0, ryadom = !!schet && v === 0, xT = ryadom ? x0 + sw + 34 : x0, xP = ryadom ? xT : v === 2 && !cover ? x0 + 84 : x0
  const verh = 128, niz = H - 190 - (fin ? 70 : 0), hS = schet && v === 1 ? kg + 18 : 0, x = (i: number) => (i ? xP : xT)
  const { b, h } = ulozhit(c, q, i => W - x0 - x(i), niz - verh - 40 - hS, cover ? 112 : q.length === 1 ? 84 : ryadom ? 66 : 72, q.length === 1 ? 62 : f || ryadom ? 50 : 60, 44)
  const hV = h + hS, sam = !f && v !== 0 ? Math.max(verh, (H - hV) / 2 - 30) : cover || fin ? niz - hV - (cover ? 60 : 20) : v === 0 ? verh + 20 : niz - hV
  const y0 = Math.round(Math.max(verh, m === 'verh' ? verh + 20 : m === 'seredina' ? (H - hV) / 2 : m === 'niz' ? niz - hV : sam))
  // темнее ровно под словами и мягко сходит на нет, остальной снимок почти живой
  const t1 = Math.max(0, (y0 - 260) / H * 100), t2 = y0 / H * 100, t3 = Math.min(100, (y0 + hV) / H * 100), t4 = Math.min(100, (y0 + hV + 260) / H * 100), tm = (a: number) => `rgba(20,16,13,${a})`
  let y = y0 + hS, bylo = false
  const deti: (ReactElement | null)[] = []
  if (schet) deti.push(<div key="s" style={{ position: 'absolute', left: x0, top: ryadom ? y0 - Math.round(kg * 0.12) : y0 - 12, display: 'flex', fontFamily: B.family, fontWeight: B.weight as 700, fontSize: kg, lineHeight: 1, color: ink }}>{schet}</div>)
  b.forEach((n, i) => { const sl = bylo ? null : slovoOf(c, k, q[i].t); if (sl) bylo = true; deti.push(<Tekst key={i} b={n} x={x(i)} y={y} color={ink} slovo={sl} />); y += n.height + 44 })
  if (fin) deti.push(<div key="k" style={{ position: 'absolute', left: x0, top: H - 226, display: 'flex', fontSize: 46, fontWeight: 700, color: ink }}>{kto(c)}</div>)
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', overflow: 'hidden', background: f ? bg : `linear-gradient(160deg, ${bg}, ${mix(bg, c.pal.accent, 0.22)})`, fontFamily: 'Onest' }}>
      {f ? <img src={f} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, objectFit: 'cover' }} /> : null}
      {f ? <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex', background: `linear-gradient(180deg, ${tm(0.1)} ${t1}%, ${tm(0.66)} ${t2}%, ${tm(0.66)} ${t3}%, ${tm(0.1)} ${t4}%)` }} /> : null}
      {f ? <div style={{ position: 'absolute', left: 0, top: H - 260, width: W, height: 260, display: 'flex', background: `linear-gradient(180deg, ${tm(0)}, ${tm(0.6)})` }} /> : null}
      {deti}
      <div style={{ position: 'absolute', left: x0, right: x0, bottom: 64, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 30, lineHeight: 1.25, color: ink }}>
        <div style={{ display: 'flex', width: 520 }}>{about}</div><div style={{ display: 'flex' }}>{c.handle ? `@${c.handle}` : c.name && !fin ? c.name : ''}</div>
      </div>
    </div>
  )
}

// 0: цвет сверху, фото снизу; 1: фото сверху, цвет снизу; 2: лесенка на цвете, части по очереди слева и справа, фото только на обложке и в конце
export function CvetFoto(c: KartinkaCtx): ReactElement {
  const v = c.variant || 0, cover = c.slide.n === 1, fin = posledniy(c), f0 = fotoOf(c), q = fin ? [{ t: [c.slide.big, c.slide.small].filter(Boolean).join(' '), zhir: true }] : kuskiOf(c)
  const dlina = q.reduce((n, x) => n + x.t.length, 0), f = f0 && !(v === 2 && !cover && !fin) && dlina < 330 ? f0 : null
  const bg = c.pal.accent, ink = contrast(c.pal.bg, bg) >= 4.5 ? c.pal.bg : naCvete(bg, '#1B1718'), k: Cveta = { ...cveta({ ...c, style: 't_galochka' }, 'akcent'), bg, list: bg, ink, akc: bg, mark: mix(bg, ink, 0.28) }
  const about = (c.about || '').trim(), hF = f ? Math.round(H * (dlina > 190 ? 0.36 : 0.44)) : 0, vniz = v === 1 && !!f, yC = vniz ? hF : 0, hC = H - hF, hP = f && !vniz ? 0 : 130
  const les = v === 2 && q.length > 1 && !cover, w = les ? CW - 120 : CW, m = c.opts?.mesto
  const { b, h } = ulozhit(c, q, () => w, hC - 150 - hP, cover ? 120 : q.length === 1 ? 100 : 80, q.length === 1 ? 70 : 56, les ? 90 : 46)
  const verh = yC + 92, niz = yC + hC - 70 - hP, y0 = Math.round(Math.max(verh, m === 'verh' ? verh : m === 'niz' ? niz - h : verh + (niz - verh - h) / 2))
  let y = y0, bylo = false
  const nik = vniz || !f ? ink : '#FFFFFF', centr = centrOf({ ...c, style: 't_galochka' })
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', overflow: 'hidden', background: bg, fontFamily: 'Onest' }}>
      {f ? <img src={f} width={W} height={hF} style={{ position: 'absolute', left: 0, top: vniz ? 0 : hC, width: W, height: hF, objectFit: 'cover' }} /> : null}
      {f && !vniz ? <div style={{ position: 'absolute', left: 0, top: H - 210, width: W, height: 210, display: 'flex', background: 'linear-gradient(180deg, rgba(16,14,12,0), rgba(16,14,12,0.62))' }} /> : null}
      {b.map((n, i) => {
        const sl = bylo ? null : slovoOf(c, k, q[i].t), l = les && i % 2 === 1 ? W - X - Math.ceil(n.width) : X, yy = y; if (sl) bylo = true; y += n.height + (les ? 90 : 46)
        return <Tekst key={i} b={n} x={l} y={yy} w={centr ? CW : undefined} centr={centr} color={ink} slovo={sl} />
      })}
      <div style={{ position: 'absolute', left: 0, width: W, bottom: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: 32, lineHeight: 1.3, color: nik }}>
        <div style={{ display: 'flex', ...(fin ? { fontSize: 44, fontWeight: 700 } : {}) }}>{fin ? kto(c) : c.handle ? `@${c.handle}` : c.name || ''}</div>
        {about ? <div style={{ display: 'flex', fontSize: about.length > 46 ? 26 : 30, color: f && !vniz ? nik : tiho(ink, bg) }}>{about}</div> : null}
      </div>
    </div>
  )
}

// Рваный листок на скотче поверх фото (16.12). 0: посередине, 1: внизу, 2: сверху. Край считает код, у каждого слайда свой
function kray(w: number, h: number, n: number): string {
  const p: string[] = [], sh = (i: number, f: number) => Math.sin(i * 12.9898 + n * 7.3 + f) * 43758.5453 % 1
  const t = (i: number, f: number, a: number) => Math.abs(sh(i, f)) * a
  for (let x = 0, i = 0; x < w; x += 26, i++) p.push(`${x.toFixed(0)} ${(6 + t(i, 1, 9)).toFixed(1)}`)
  for (let y = 0, i = 0; y < h; y += 30, i++) p.push(`${(w - 5 - t(i, 2, 8)).toFixed(1)} ${(10 + y).toFixed(0)}`)
  for (let x = w, i = 0; x > 0; x -= 20, i++) p.push(`${x.toFixed(0)} ${(h - 6 - t(i, 3, 22)).toFixed(1)}`)
  for (let y = h - 16, i = 0; y > 10; y -= 30, i++) p.push(`${(5 + t(i, 4, 8)).toFixed(1)} ${y.toFixed(0)}`)
  return `M${p.join(' L')} Z`
}
export function Bumaga(c: KartinkaCtx): ReactElement {
  const f = fotoOf(c), v = c.variant || 0, cover = c.slide.n === 1, fin = posledniy(c), q = fin ? [{ t: [c.slide.big, c.slide.small].filter(Boolean).join(' '), zhir: true }] : kuskiOf(c)
  const list = c.pal.bg, ink = contrast(c.pal.text, list) >= 4.5 ? c.pal.text : naCvete(list, '#2B211B'), k: Cveta = { ...cveta({ ...c, style: 't_galochka' }, 'svetlyy'), bg: list, list, ink, akc: c.pal.accent, mark: mix(list, c.pal.accent, 0.32) }
  const fon = f ? '#262321' : mix(c.pal.accent, '#FFFFFF', 0.55), px = 78, py = 92, w = 860, about = (c.about || '').trim(), ruka = /Caveat|Bad/.test(shrift(c, true).family), m = c.opts?.mesto
  // длинный текст от руки на телефоне не прочитать: тогда от руки только заголовки, и так на всех слайдах карусели
  const dlinno = ruka && (c.all || [c.slide]).some(x => `${x.big} ${x.small}`.length > 260), tr = ruka && !dlinno
  const hF = fin ? 130 : 0, { b, h } = ulozhit(c, q, () => w - px * 2, 1000 - hF, cover ? (ruka ? 150 : 104) : ruka ? 104 : 72, q.length === 1 ? (tr ? 88 : 60) : tr ? 72 : 50, 40, dlinno ? { ...c, fontPair: 2 } : c)
  const hl = Math.round(Math.max(420, h + py * 2 + hF)), x0 = (W - w) / 2, verh = 190, niz = H - 130
  const yl = Math.round(Math.max(170, m === 'verh' ? verh : m === 'niz' ? niz - hl : m === 'seredina' || v === 0 ? (H - hl) / 2 + 10 : v === 1 ? niz - hl : verh)), ugol = [-1.6, 1.2, -0.9][c.slide.n % 3]
  let y = Math.round((hl - hF - h) / 2), bylo = false
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', overflow: 'hidden', background: fon, fontFamily: 'Onest' }}>
      {f ? <img src={f} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, objectFit: 'cover' }} /> : null}
      {f ? <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: 190, display: 'flex', background: 'linear-gradient(180deg, rgba(16,14,12,0.5), rgba(16,14,12,0))' }} /> : null}
      <div style={{ position: 'absolute', left: X, right: X, top: 62, display: 'flex', justifyContent: 'space-between', fontSize: 34, color: f ? '#FFFFFF' : naCvete(fon, '#262321') }}>
        <span>{c.handle ? `@${c.handle}` : c.name || ''}</span><span>{c.total > 1 ? `${c.slide.n}/${c.total}` : ''}</span>
      </div>
      <div style={{ position: 'absolute', left: x0, top: yl, width: w, height: hl, display: 'flex', transform: `rotate(${ugol}deg)` }}>
        <svg width={w + 20} height={hl + 24} viewBox={`0 0 ${w + 20} ${hl + 24}`} style={{ position: 'absolute', left: 0, top: 0 }}>
          <path d={kray(w, hl, c.slide.n)} transform="translate(9 14)" fill="#000000" fillOpacity={0.22} />
          <path d={kray(w, hl, c.slide.n)} fill={list} />
        </svg>
        <div style={{ position: 'absolute', left: w / 2 - 110, top: -34, width: 220, height: 74, display: 'flex', background: mix(list, '#FFFFFF', 0.35), opacity: 0.82, transform: 'rotate(2deg)' }} />
        {b.map((n, i) => { const sl = bylo ? null : slovoOf(c, k, q[i].t), yy = y; if (sl) bylo = true; y += n.height + 40; return <Tekst key={i} b={n} x={px} y={yy} color={ink} slovo={sl} /> })}
        {fin ? <div style={{ position: 'absolute', left: px, top: hl - hF - 20, display: 'flex', flexDirection: 'column', color: ink }}>
          <div style={{ display: 'flex', fontSize: 42, fontWeight: 700, lineHeight: 1.25 }}>{kto(c)}</div>
          {about ? <div style={{ display: 'flex', fontSize: about.length > 40 ? 28 : 34, lineHeight: 1.3, color: tiho(ink, list) }}>{about}</div> : null}
        </div> : null}
      </div>
    </div>
  )
}
