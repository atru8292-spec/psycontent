/** @jsxRuntime automatic */
// Три шаблона и две схемы по слайдам, которые прислала Арина 16.12: «Плашка», «Переводчик», «Подборка», «круг» и «да / нет».
// Взято устройство, не чужой вид: без логотипа и названия переводчика, без чужих картинок и рисованных героев.
// Возвращает null, если слайд рисует общее семейство (kartinka.tsx).
import type { ReactElement } from 'react'
import { contrast, mix } from './styles'
import { measure } from './fit'
import { daNetOf, kolonkiOf, krugOf, paraOf, tozheOf, chastiKartochki } from './para-razbor'
import { Bumaga, CvetFoto, Kadr } from './kartinka-foto'
import { W, H, X, CW, VERH, NIZ, List, Foto, Tekst, nabor, shrift, cveta, slovoOf, podlozhka, centrOf, tiho, ton, naCvete, odnaFraza, bezKav, type Cveta, type KartinkaCtx, type Nabor, type Sh } from './kartinka'

const ITAL: Sh = { family: 'Playfair Italic', weight: 400 }
const posledniy = (c: KartinkaCtx) => c.slide.n === c.total && c.total > 1
const cel = (c: KartinkaCtx) => [c.slide.big, c.slide.small].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
const kto = (c: KartinkaCtx) => c.name || (c.handle ? `@${c.handle}` : '')
// стрелка: линия и два уса на конце, угол берем по последнему отрезку
function strelka(t: [number, number][], us = 26): string {
  const [x, y] = t[t.length - 1], [px, py] = t[t.length - 2], a = Math.atan2(y - py, x - px)
  const u = (d: number) => `${(x - us * Math.cos(a + d)).toFixed(1)} ${(y - us * Math.sin(a + d)).toFixed(1)}`
  return `M${t.map(q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' L')} M${u(0.5)} L${x.toFixed(1)} ${y.toFixed(1)} L${u(-0.5)}`
}

// ---------------------------------------------------------------- Плашка
// Снимок почти не трогаем, текст на прямоугольнике по размеру фразы. 0: по центру, 1: справа, 2: слева; у пары плашки по разные стороны
// Обложка россыпью (третья компоновка, 16.12): каждое слово на своей плашке, взгляд идет сверху вниз зигзагом
function rossyp(t: string): string[] | null {
  const ws = t.split(/\s+/).filter(Boolean), g: string[] = []
  if (ws.length < 3 || ws.length > 9) return null
  for (const w of ws) { const k = g.length - 1; if (k >= 0 && /(?:^|\s)[«(]?(?:[а-яё]{1,3}|\d+)$/iu.test(g[k]) && g[k].length < 12) g[k] += ` ${w}`; else g.push(w) }
  while (g.length > 6) { let i = 0; for (let j = 1; j < g.length - 1; j++) if ((g[j] + g[j + 1]).length < (g[i] + g[i + 1]).length) i = j; g.splice(i, 2, `${g[i]} ${g[i + 1]}`) }
  return g.length > 2 ? g : null
}
function Plashka(c: KartinkaCtx): ReactElement {
  const foto = c.kartinki?.l || (c.photos?.length ? c.photos[(c.slide.n - 1) % c.photos.length] : null), v = c.variant || 0, cover = c.slide.n === 1
  const T = shrift(c, false), G = shrift(c, true), p = paraOf(c.slide), kol = kolonkiOf(c.slide), tz = tozheOf(c.slide), vs = cel(c)
  const fin = posledniy(c), about = (c.about || '').trim()
  const kuski: { t: string; zhir?: boolean }[] = kol ? [...(kol.sit ? [{ t: kol.sit, zhir: true }] : []), { t: `${kol.l}: ${kol.tl}` }, { t: `${kol.r}: ${kol.tr}` }]
    : tz ? [{ t: `${tz.l}: ${tz.tl}` }, { t: `${tz.r}: ${tz.tr}` }]
      : p ? [{ t: p.sovet }, { t: p.otvet }] : c.slide.small && c.slide.big && (cover || c.slide.big.length <= 70) ? [{ t: c.slide.big, zhir: true }, { t: c.slide.small }] : [{ t: vs, zhir: cover || odnaFraza(vs) }]
  const list = c.pal.bg, ink = contrast(c.pal.text, list) >= 4.5 ? c.pal.text : naCvete(list, c.pal.text)
  const bezF = mix(c.pal.accent, '#FFFFFF', 0.35), k: Cveta = { ...cveta({ ...c, style: 't_galochka' }, 'svetlyy'), bg: foto ? '#262321' : bezF, list, ink, akc: contrast(c.pal.accent, list) >= 3 ? c.pal.accent : mix(c.pal.accent, '#000000', 0.45), mark: mix(list, c.pal.accent, 0.36) }
  const px = 36, py = 26, maxW = v ? 620 : 800, vsego = NIZ - VERH - 60 - (fin ? 130 : 0) - kuski.length * (24 + py * 2), dl = kuski.reduce((n, q) => n + q.t.length + 60, 0)
  // место делим по длине: короткому имени мало, длинному тексту больше
  const mestoDlya = (t: string) => Math.floor(vsego * (t.length + 60) / dl)
  // предлог в конце строки на узкой плашке виден сразу: чуть сужаем или расширяем ее, пока он не уйдет
  const visit = (x: Nabor) => x.paras.flat().slice(0, -1).some(l => /^[«(]?[а-яё]{1,3}$/iu.test(l[l.length - 1]))
  const b = kuski.map(q => {
    const n = (d: number) => nabor(q.t, q.zhir ? G : T, (v && q.t.length > 90 ? 800 : maxW) + d - px * 2, Math.min(mestoDlya(q.t), 900), 32, q.t.length < 60 ? 64 : q.t.length < 190 ? 58 : 52)
    const vs = [0, -40, 40, -80, -120, 80].map(n)
    return vs.find(x => !visit(x)) || vs[0]
  })
  // «Мне нужна мама. Только не моя мама.»: у короткой фразы плашка ровно по тексту
  const hP = fin ? 54 + (about ? 46 : 0) + py * 2 : 0, hT = b.reduce((n, x) => n + x.height + py * 2, 0) + 24 * (b.length - 1) + (fin ? hP + 24 : 0)
  const m = c.opts?.mesto, verh = VERH + 10
  let y = Math.round(m === 'verh' ? verh + 20 : m === 'seredina' ? (H - hT) / 2 : Math.min(NIZ - 60 - hT, H * 0.68 - hT / 2)); y = Math.max(verh, y)
  const gde = (w: number, i: number) => (!v ? (W - w) / 2 : (v === 1) === (i % 2 === 0) ? W - X - w : X)
  let bylo = false
  const deti: (ReactElement | null)[] = []
  b.forEach((x, i) => {
    const w = Math.round(x.width + px * 2), h = x.height + py * 2, l = Math.round(gde(w, i)), sl = bylo ? null : slovoOf(c, k, kuski[i].t); if (sl) bylo = true
    deti.push(<div key={`f${i}`} style={{ position: 'absolute', left: l, top: y, width: w, height: h, background: list, display: 'flex' }} />, <Tekst key={`t${i}`} b={x} x={l + px} w={w - px * 2} y={y + py - Math.round(x.size * 0.04)} centr color={ink} slovo={sl} />)
    y += h + 24
  })
  if (fin) {
    const w = Math.min(CW, Math.max(320, Math.round(Math.max(kto(c).length * 25, about.length * (about.length > 40 ? 16 : 20)) + px * 2))), l = Math.round(gde(w, b.length))
    deti.push(<div key="p" style={{ position: 'absolute', left: l, top: y, width: w, height: hP, background: list, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: ink }}>
      <div style={{ display: 'flex', fontSize: 42, fontWeight: 700, lineHeight: 1.25 }}>{kto(c)}</div>
      {about ? <div style={{ display: 'flex', fontSize: about.length > 40 ? 30 : 36, lineHeight: 1.3, color: tiho(ink, list) }}>{about}</div> : null}
    </div>)
  }
  const ros = cover && v === 2 && c.slide.big ? rossyp(c.slide.big) : null
  if (ros) {
    deti.length = 0
    const sdvig = [0.04, 0.78, 0.22, 0.96, 0.4, 0.7], m2 = c.slide.small ? nabor(c.slide.small, T, 700, 200, 34, 48) : null
    const niz = NIZ - 40 - (m2 ? m2.height + 106 : 0)
    let size = Math.min(92, Math.floor((CW - 80) / Math.max(...ros.map(x => x.length)) / 0.6)), hp = 0
    for (;; size -= 4) { hp = Math.round(size * 1.16) + py * 2; if (size <= 40 || (niz - verh - 40 - hp) / (ros.length - 1) >= hp + 10) break }
    const shag = Math.min(hp + 70, (niz - verh - 40 - hp) / (ros.length - 1)), y0 = Math.round(verh + 20 + Math.max(0, (niz - verh - 40 - hp - shag * (ros.length - 1)) * (c.opts?.mesto === 'verh' ? 0 : c.opts?.mesto === 'niz' ? 1 : 0.6)))
    ros.forEach((x, i) => {
      const n = nabor(x, G, CW - px * 2, hp, 32, size), w = Math.round(n.width + px * 2), l = Math.round(X + (CW - w) * sdvig[i]), yy = Math.round(y0 + i * shag)
      deti.push(<div key={`r${i}`} style={{ position: 'absolute', left: l, top: yy, width: w, height: n.height + py * 2, background: list, display: 'flex' }} />, <Tekst key={`s${i}`} b={n} x={l + px} y={yy + py - Math.round(n.size * 0.04)} color={ink} slovo={slovoOf(c, k, x)} />)
    })
    if (m2) { const w = Math.round(m2.width + px * 2), yy = NIZ - 30 - m2.height - py * 2; deti.push(<div key="mf" style={{ position: 'absolute', left: Math.round((W - w) / 2), top: yy, width: w, height: m2.height + py * 2, background: list, display: 'flex' }} />, <Tekst key="mt" b={m2} x={Math.round((W - w) / 2) + px} w={w - px * 2} centr y={yy + py} color={ink} />) }
  }
  const nik = foto ? '#FFFFFF' : naCvete(bezF, '#262321')
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: foto ? '#262321' : `linear-gradient(180deg, ${bezF}, ${mix(c.pal.accent, '#FFFFFF', 0.75)})`, fontFamily: 'Onest' }}>
      {foto ? <img src={foto} width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, objectFit: 'cover' }} /> : null}
      {foto ? <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: 200, display: 'flex', background: 'linear-gradient(180deg, rgba(16,14,12,0.5), rgba(16,14,12,0))' }} /> : null}
      <div style={{ position: 'absolute', left: X, right: X, top: 62, display: 'flex', justifyContent: 'space-between', fontSize: 34, color: nik }}>
        <span>{c.handle ? `@${c.handle}` : c.name || ''}</span><span>{c.total > 1 ? `${c.slide.n}/${c.total}` : ''}</span>
      </div>
      {deti}
    </div>
  )
}

// ---------------------------------------------------------------- Переводчик
const ikonka = (vid: string, x: number, y: number, col: string) => {
  const d: Record<string, string> = {
    mik: 'M24 6 a8 8 0 0 1 8 8 v10 a8 8 0 0 1 -16 0 v-10 a8 8 0 0 1 8 -8 Z M10 24 a14 14 0 0 0 28 0 M24 38 v7',
    zvuk: 'M8 18 h8 l12 -10 v32 l-12 -10 h-8 Z M34 17 a10 10 0 0 1 0 14 M39 11 a18 18 0 0 1 0 26',
    kopiya: 'M16 16 h24 v26 h-24 Z M10 32 v-24 h22', krest: 'M10 10 L38 38 M38 10 L10 38',
    kartinka: 'M6 9 h36 v30 h-36 Z M11 33 l9 -11 l7 8 l4 -4 l7 7',
    zvezda: 'M24 6 l5.5 11.6 l12.7 1.7 l-9.3 8.8 l2.4 12.6 l-11.3 -6.2 l-11.3 6.2 l2.4 -12.6 l-9.3 -8.8 l12.7 -1.7 Z',
  }
  return <svg key={`${vid}${x}${y}`} width={52} height={52} viewBox="0 0 48 48" style={{ position: 'absolute', left: x, top: y }}><path d={d[vid]} fill="none" stroke={col} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" /></svg>
}
// Обложка (Арина 16.12: «не переводчиком, а хуком»): крупная фраза на цвете, от переводчика только строка языков внизу
function OblozhkaPerevoda(c: KartinkaCtx, yaz: string[] | null, vTekste: boolean): ReactElement {
  const G = shrift(c, true), T = shrift(c, false), c2 = { ...c, style: 't_galochka' as const }, k = cveta(c2, 'akcent')
  const bezYaz = (t: string) => (vTekste ? t.replace(/(?:^|\s)Перевожу со? [^:.!?]{3,22}? на [а-яё]{4,16}[.!]?$/iu, '').trim() : t)
  // одна строка «Перевожу с ... на ...» без хука сама остается крупной
  const big = bezYaz(c.slide.big) || c.slide.big || c.slide.small, small = big === c.slide.small ? '' : bezYaz(c.slide.small), hY = yaz ? 104 : 0
  const b = nabor(big, G, CW, small ? 640 : 860, 56, 136), m = small ? nabor(small, T, CW, 220, 38, 62) : null, hT = b.height + (m ? m.height + 40 : 0)
  const yN = NIZ - hY, y = Math.max(VERH + 30, Math.round((VERH + yN - 40 - hT) / 2)), fon = k.ink, tx = contrast(k.bg, fon) >= 4.5 ? k.bg : naCvete(fon, '#20242C'), kg = yaz ? Math.min(42, Math.floor(360 / Math.max(...yaz.map(t => t.length)) / 0.58)) : 0
  const yazyk = (t: string, x: number, key: string) => <div key={key} style={{ position: 'absolute', left: x, top: yN, width: CW / 2 - 56, height: hY, borderRadius: 26, background: fon, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: kg, fontWeight: 700, color: tx }}>{t}</div>
  return <List c={c2} k={k} shapka={tiho(k.ink, k.bg)}>{[
    <Tekst key="b" b={b} x={X} y={y} color={k.ink} slovo={slovoOf(c2, k, big)} />, m ? <Tekst key="m" b={m} x={X} y={y + b.height + 40} color={k.ink} /> : null,
    yaz ? yazyk(yaz[0], X, 'l') : null, yaz ? yazyk(yaz[1], X + CW / 2 + 56, 'r') : null,
    yaz ? <svg key="s" width={64} height={40} viewBox="0 0 64 40" style={{ position: 'absolute', left: W / 2 - 32, top: yN + hY / 2 - 20 }}><path d="M8 20 H54 M42 8 L55 20 L42 32" fill="none" stroke={k.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /></svg> : null,
  ]}</List>
}
function Perevod(c: KartinkaCtx): ReactElement {
  const T = shrift(c, false), G = shrift(c, true), k = cveta({ ...c, style: 't_galochka' }, 'svetlyy'), kol = kolonkiOf(c.slide), tz = tozheOf(c.slide), fin = posledniy(c), about = (c.about || '').trim()
  const svet = mix(c.pal.bg, '#FFFFFF', 0.95), verhInk = contrast(c.pal.text, svet) >= 4.5 ? c.pal.text : naCvete(svet, '#20242C'), niz = ton(svet, c.pal.accent, 0.14, verhInk), iz = tiho(verhInk, svet)
  const akc = contrast(c.pal.accent, svet) >= 4.5 ? c.pal.accent : verhInk
  // языки: свои слова психолога, иначе с обложки «Перевожу с маминого на человеческий», у колонок их имена
  const ob = (c.all?.[0] ? [c.all[0].big, c.all[0].small].filter(Boolean).join(' ') : c.slide.n === 1 ? cel(c) : '').match(/(?:^|\s)Перевожу (со? [^:.!?]{3,22}?) (на [а-яё]{4,16})[.!]?$/iu), zagl = (t: string) => t[0].toUpperCase() + t.slice(1)
  const yaz = kol ? [kol.l, kol.r] : [c.opts?.yazL || (ob ? zagl(ob[1]) : 'Фраза'), c.opts?.yazR || (ob ? zagl(ob[2]) : 'Перевод')]
  if (c.slide.n === 1 && c.total > 1) return OblozhkaPerevoda(c, yaz[0] === 'Фраза' && yaz[1] === 'Перевод' ? null : yaz, !!ob)
  const a = fin ? cel(c) : kol ? kol.tl : tz ? `${tz.l}: ${tz.tl}` : c.slide.big || c.slide.small, b = fin ? '' : kol ? kol.tr : tz ? `${tz.r}: ${tz.tr}` : c.slide.big ? c.slide.small : ''
  const sit = kol?.sit || '', yP = 148, hP = 96, y0 = yP + hP + 26, pad = 50, w = CW - pad * 2, hI = 96, vsego = NIZ - y0 - 26
  const s = sit ? nabor(sit, T, w - 60, 110, 30, 42) : null, hs = s ? s.height + 20 : 0
  // без перевода (обложка, короткая фраза) фраза держит слайд, а снизу пустое поле «Перевод», как в настоящем переводчике
  const pusto = !b, maxA = pusto ? 108 : 70
  const na = nabor(a, pusto ? G : T, w - 60, pusto ? vsego * 0.58 - pad - hI - hs : vsego * 0.46 - pad - hI - hs, 34, maxA)
  const h1 = Math.round(Math.max(pusto ? vsego * 0.62 : 340, Math.min(vsego * 0.52, na.height + hs + pad + hI + 40))), y2 = y0 + h1 + 26, h2 = NIZ - y2
  // длинный перевод: обычным, а не жирным, и без нижних значков, все место тексту
  const dolgo = b.length > 200, nb = b ? nabor(b, dolgo ? T : G, w, h2 - pad * (dolgo ? 2 : 1) - (dolgo ? 0 : hI + 10), 24, 82) : null, kn: Cveta = { ...k, bg: niz, list: niz, ink: verhInk, akc, mark: mix(niz, c.pal.accent, 0.3) }
  const sl = b ? slovoOf(c, kn, b) : null, razm = (t: string) => Math.min(38, Math.floor((CW / 2 - 130) / Math.max(1, t.length * 0.58)))
  const yazyk = (t: string, x: number, key: string) => (
    <div key={key} style={{ position: 'absolute', left: x, top: yP, width: CW / 2 - 56, height: hP, borderRadius: 22, background: niz, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: razm(t), fontWeight: 700, color: akc }}>
      <span>{t}</span><svg width={26} height={16} viewBox="0 0 26 16" style={{ marginLeft: 16 }}><path d="M3 3 H23 L13 14 Z" fill={akc} /></svg>
    </div>)
  return <List c={{ ...c, style: 't_galochka' }} k={k}>{[
    yazyk(yaz[0], X, 'yl'), yazyk(yaz[1], X + CW / 2 + 56, 'yr'),
    <svg key="m" width={64} height={48} viewBox="0 0 64 48" style={{ position: 'absolute', left: W / 2 - 32, top: yP + 24 }}><path d="M6 14 H54 M44 5 L55 14 L44 23 M58 34 H10 M20 25 L9 34 L20 43" fill="none" stroke={iz} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /></svg>,
    <div key="k1" style={{ position: 'absolute', left: X, top: y0, width: CW, height: h1, borderRadius: 40, background: svet, display: 'flex' }} />,
    <div key="k2" style={{ position: 'absolute', left: X, top: y2, width: CW, height: h2, borderRadius: 40, background: niz, display: 'flex' }} />,
    s ? <Tekst key="s" b={s} x={X + pad} y={y0 + pad - 6} color={iz} /> : null,
    <Tekst key="a" b={na} x={X + pad} y={y0 + pad + hs} color={verhInk} slovo={pusto && !fin ? slovoOf(c, { ...kn, bg: svet, list: svet, mark: mix(svet, c.pal.accent, 0.3) }, a) : null} />,
    ikonka('krest', X + CW - pad - 40, y0 + pad - 8, iz), ikonka('mik', X + pad - 8, y0 + h1 - 84, iz), ikonka('kartinka', X + pad + 84, y0 + h1 - 84, iz),
    <div key="n" style={{ position: 'absolute', right: X + pad, top: y0 + h1 - 76, display: 'flex', fontSize: 32, color: iz }}>{`${a.length}/5000`}</div>,
    nb ? <Tekst key="b" b={nb} x={X + pad} y={y2 + pad} color={verhInk} slovo={sl} /> : fin ? (
      <div key="kto" style={{ position: 'absolute', left: X + pad, top: y2 + pad - 6, width: w, display: 'flex', flexDirection: 'column', color: verhInk }}>
        <div style={{ display: 'flex', fontSize: 52, fontWeight: 700, lineHeight: 1.2 }}>{kto(c)}</div>
        {about ? <div style={{ display: 'flex', fontSize: about.length > 40 ? 32 : 40, lineHeight: 1.3, color: tiho(verhInk, niz) }}>{about}</div> : null}
        {c.handle && c.name ? <div style={{ display: 'flex', fontSize: 40, lineHeight: 1.3, color: tiho(verhInk, niz) }}>{`@${c.handle}`}</div> : null}
      </div>) : <div key="pu" style={{ position: 'absolute', left: X + pad, top: y2 + pad, display: 'flex', fontSize: 56, color: tiho(verhInk, niz) }}>Перевод</div>,
    ...(dolgo ? [] : [ikonka('zvuk', X + pad - 8, y2 + h2 - 84, tiho(verhInk, niz)), ikonka('kopiya', X + CW - pad - 136, y2 + h2 - 84, tiho(verhInk, niz)), ikonka('zvezda', X + CW - pad - 44, y2 + h2 - 84, tiho(verhInk, niz))]),
  ]}</List>
}

// ---------------------------------------------------------------- Подборка
// Картинка слева, рядом номер и название, ниже короткие части с метками курсивом. Без картинки номер и название на всю ширину
function Podborka(c: KartinkaCtx): ReactElement | null {
  if (posledniy(c) || paraOf(c.slide) || kolonkiOf(c.slide) || tozheOf(c.slide)) return null
  const cover = c.slide.n === 1, foto = c.kartinki?.l, G = shrift(c, true), T = shrift(c, false), c2 = { ...c, style: 't_galochka' as const }, k = cveta(c2, 'svetlyy'), akc = contrast(k.akc, k.bg) >= 3 ? k.akc : k.ink, tih = tiho(k.ink, k.bg)
  if (cover) {
    const b = nabor((c.slide.big || c.slide.small).toUpperCase(), G, CW, foto ? 420 : 640, 54, 128), m = c.slide.big && c.slide.small ? nabor(c.slide.small, ITAL, CW, 300, 48, 92) : null
    const hT = b.height + (m ? m.height + 34 : 0), y = foto ? VERH + 20 : Math.max(VERH + 20, Math.round((H - hT) / 2 - 60)), yf = y + hT + 60
    return <List c={c2} k={k}>{[<Tekst key="b" b={b} x={X} y={y} color={k.ink} />, m ? <Tekst key="m" b={m} x={X} y={y + b.height + 34} color={akc} /> : null, foto ? <Foto key="f" src={foto} x={X} y={yf} w={CW} h={NIZ - yf} r={12} /> : null]}</List>
  }
  const bezZ = !c.slide.big, syr = (c.slide.big || c.slide.small).trim(), nm = syr.match(/^(\d{1,2})[.)]\s+/), imya = syr.replace(/^\d{1,2}[.)]\s+/, ''), nomer = String(nm ? nm[1] : c.slide.n - 1).padStart(2, '0')
  const { tiho: podp, chasti } = chastiKartochki(bezZ ? '' : c.slide.small)
  const y0 = VERH + 20, wf = 390, hf = 530, xt = foto ? X + wf + 52 : X, wt = foto ? CW - wf - 52 : CW, yn = y0 - 18, yi = yn + (foto ? 168 : 196)
  // название длиной в предложение не кричит капсом
  const kaps = imya.length <= 44, im = nabor(kaps ? imya.toUpperCase() : imya, G, wt, foto ? hf - 168 - (podp ? 90 : 0) : chasti.length ? 330 : 760, 20, foto ? 62 : chasti.length ? 92 : 108)
  const pd = podp ? nabor(podp, T, wt, 100, 30, 40) : null, yp = yi + im.height + 20
  const yc = Math.max(foto ? y0 + hf + 64 : 0, (pd ? yp + pd.height : yi + im.height) + 64), mest = NIZ - yc
  let b: { m: boolean; t: Nabor }[] = []
  for (let kg = 54; kg >= 28; kg -= 2) {
    b = chasti.flatMap(q => [...(q.metka ? [{ m: true, t: nabor(q.metka, ITAL, CW, 90, 30, Math.round(kg * 1.2)) }] : []), { m: false, t: nabor(q.t, T, CW, 2000, kg, kg) }])
    if (b.reduce((n, x, i) => n + x.t.height + (i ? (x.m ? 46 : b[i - 1].m ? 14 : 30) : 0), 0) <= mest) break
  }
  let y = yc, bylo = false
  return <List c={c2} k={k}>{[
    foto ? <div key="t" style={{ position: 'absolute', left: X + 10, top: y0 + 14, width: wf, height: hf, background: mix(k.bg, k.ink, 0.14), borderRadius: 8, display: 'flex' }} /> : null,
    foto ? <Foto key="f" src={foto} x={X} y={y0} w={wf} h={hf} r={6} /> : null,
    <div key="n" style={{ position: 'absolute', left: xt - 4, top: yn, display: 'flex', fontFamily: G.family, fontWeight: G.weight as 400 | 700, fontSize: foto ? 140 : 164, lineHeight: 1.1, color: akc }}>{nomer}</div>,
    <Tekst key="i" b={im} x={xt} y={yi} color={k.ink} />, pd ? <Tekst key="p" b={pd} x={xt} y={yp} color={tih} /> : null,
    ...b.map((x, i) => { if (i) y += x.m ? 46 : b[i - 1].m ? 14 : 30; const q = y, sl = x.m || bylo ? null : slovoOf(c2, k, chasti.map(z => z.t).join(' ')); y += x.t.height; return <Tekst key={`c${i}`} b={x.t} x={X} y={q} color={x.m ? akc : k.ink} slovo={sl && !bylo ? sl : null} /> }),
  ]}</List>
}

// ---------------------------------------------------------------- Схемы
// Замкнутый круг: 3-5 коротких шагов по кругу, между ними стрелки
function Krug(c: KartinkaCtx, q: NonNullable<ReturnType<typeof krugOf>>): ReactElement {
  const G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style), k = cveta(c, 'svetlyy'), n = q.shagi.length
  const s = q.sverhu ? nabor(q.sverhu, G, P.w, 230, 46, 84) : null, yv = P.y + (s ? s.height + 50 : 0), niz = P.y + P.h
  const col = contrast(k.akc, k.bg) >= 2.6 ? k.akc : k.ink, ry0 = (niz - yv) / 2 - 92, cy = (yv + niz) / 2, cx = P.x + P.w / 2, storona = n === 3 ? 0.84 : 1, dlin = Math.max(...q.shagi.flatMap(t => t.split(' ')).map(t => measure(t, T, 46))), wb = n === 5 ? 270 : Math.round(Math.max(n === 4 ? 330 : 360, Math.min(P.w * 0.42, dlin + 8))), rx = (P.w / 2 - wb / 2) / (n === 3 ? Math.cos(Math.PI / 6) : n === 5 ? Math.cos(0.314) : 1) * (n === 3 ? 1 : storona)
  const ry = Math.min(ry0, rx * 1.3)
  const ug = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2
  const b = q.shagi.map((t, i) => nabor(t, T, Math.abs(Math.cos(ug(i))) < 0.2 ? Math.min(560, P.w * 0.62) : wb, 230, 28, n > 4 ? 48 : 60)), kg = Math.min(...b.map(x => x.size))
  const bl = q.shagi.map((t, i) => nabor(t, T, Math.abs(Math.cos(ug(i))) < 0.2 ? Math.min(560, P.w * 0.62) : wb, 400, kg, kg))
  const mesto = bl.map((x, i) => ({ x: cx + rx * Math.cos(ug(i)), y: cy + ry * Math.sin(ug(i)), w: x.width, h: x.height }))
  const vne = (x: number, y: number) => mesto.every(m => Math.abs(x - m.x) > m.w / 2 + 34 || Math.abs(y - m.y) > m.h / 2 + 30)
  // дуга идет по тому же овалу, но только там, где нет слов
  const dugi = q.shagi.map((_, i) => { const t: [number, number][] = []; for (let j = 0; j <= 60; j++) { const a = ug(i) + (j / 60) * ((Math.PI * 2) / n), x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a); if (vne(x, y)) t.push([x, y]) } if (t.length > 3) return t
    // слова стоят рядом и дуге места нет: короткая прямая стрелка между ними
    const a = mesto[i], z = mesto[(i + 1) % n], d = Math.sign(z.x - a.x) || 1, x1 = a.x + d * (a.w / 2 + 26), x2 = z.x - d * (z.w / 2 + 26), y = (a.y + z.y) / 2; return (x2 - x1) * d > 24 ? [[x1, y], [x2, y]] as [number, number][] : [] }).filter(t => t.length > 1)
  return <List c={c} k={k} plotno shapka={c.style === 't_foto' ? undefined : tiho(naCvete(k.bg, c.pal.text), k.bg)}>{[
    s ? <Tekst key="s" b={s} x={P.x} w={P.w} y={P.y} centr={centrOf(c)} color={k.ink} /> : null,
    <svg key="d" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>{dugi.map((t, i) => <path key={i} d={strelka(t)} fill="none" stroke={col} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />)}</svg>,
    ...bl.map((x, i) => <Tekst key={`t${i}`} b={x} x={Math.round(mesto[i].x - x.width / 2 - 10)} w={Math.round(x.width + 20)} y={Math.round(mesto[i].y - x.height / 2)} centr color={k.ink} />),
  ]}</List>
}
// Развилка: вопрос, две стрелки, «Да» и «Нет», под ними что за этим стоит
function DaNet(c: KartinkaCtx, q: NonNullable<ReturnType<typeof daNetOf>>): ReactElement {
  const G = shrift(c, true), T = shrift(c, false), P = podlozhka(c.style), k = cveta(c, 'svetlyy'), cx = P.x + P.w / 2, zaz = 36, cw = (P.w - zaz) / 2, pad = 34
  const s = nabor(q.vopros, G, P.w, 380, 50, 112), y00 = P.y + s.height + 34, niz = P.y + P.h, mest = niz - y00 - 190 - 92
  const a0 = nabor(q.da, T, cw - pad * 2, mest - pad * 2, 30, 64), b0 = nabor(q.net, T, cw - pad * 2, mest - pad * 2, 30, 64), kg = Math.min(a0.size, b0.size)
  const a = nabor(q.da, T, cw - pad * 2, 3000, kg, kg), b = nabor(q.net, T, cw - pad * 2, 3000, kg, kg), hk = Math.min(mest, Math.max(a.height, b.height) + pad * 2)
  // короткая схема стоит в середине, а не прижата к верху
  const sdv = Math.round(Math.max(0, mest - hk) * 0.42), ys = y00 + sdv, yz = ys + 190, yk = yz + 92
  const col = contrast(k.akc, k.list) >= 2.6 ? k.akc : k.ink, lin = mix(k.list, k.ink, 0.6), x1 = P.x + cw / 2, x2 = P.x + P.w - cw / 2
  const kol = (x: number, imya: string, da: boolean) => {
    const m = measureSlovo(imya), l = x - (74 + 18 + m) / 2
    return [
      <div key={`z${imya}`} style={{ position: 'absolute', left: l, top: yz, width: 74, height: 74, borderRadius: 37, background: da ? col : 'transparent', border: `5px solid ${da ? col : lin}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width={44} height={44} viewBox="0 0 44 44"><path d={da ? 'M9 23 L19 33 L36 12' : 'M12 12 L32 32 M32 12 L12 32'} fill="none" stroke={da ? naCvete(col, '#262321') : lin} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>,
      <div key={`i${imya}`} style={{ position: 'absolute', left: l + 92, top: yz + 4, display: 'flex', fontSize: 54, lineHeight: 1.2, fontWeight: 700, color: k.ink }}>{imya}</div>,
      <div key={`r${imya}`} style={{ position: 'absolute', left: x - cw / 2, top: yk, width: cw, height: hk, borderRadius: 30, border: `5px dashed ${da ? col : lin}`, display: 'flex' }} />,
    ]
  }
  return <List c={c} k={k} plotno shapka={c.style === 't_foto' ? undefined : tiho(naCvete(k.bg, c.pal.text), k.bg)}>{[
    <Tekst key="s" b={s} x={P.x} w={P.w} y={P.y + sdv} centr color={k.ink} />,
    <svg key="d" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0 }}>{([x1, x2]).map((x, i) => {
      const t: [number, number][] = []; for (let j = 0; j <= 20; j++) { const u = j / 20; t.push([cx + (i ? 24 : -24) + (x - cx - (i ? 24 : -24)) * (1 - (1 - u) ** 2), ys + (yz - 22 - ys) * u * u]) }
      return <path key={i} d={strelka(t)} fill="none" stroke={col} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /> })}</svg>,
    ...kol(x1, 'Да', true), ...kol(x2, 'Нет', false),
    <Tekst key="a" b={a} x={P.x + pad} w={cw - pad * 2} y={yk + pad} centr color={k.ink} />, <Tekst key="b" b={b} x={P.x + cw + zaz + pad} w={cw - pad * 2} y={yk + pad} centr color={k.ink} />,
  ]}</List>
}
const measureSlovo = (t: string) => t.length * 32

export function Novaya(c0: KartinkaCtx): ReactElement | null {
  if (!posledniy(c0)) {
    // на «Плашке», «Переводчике» и «Подборке» схема рисуется на чистом листе в их цветах
    const c = c0.style === 't_plashka' || c0.style === 't_kadr' || c0.style === 't_cvet' || c0.style === 't_bumaga' || c0.style === 't_perevod' || c0.style === 't_podborka' ? { ...c0, style: 't_galochka' as const, fs: c0.style } : c0
    const kr = krugOf(c.slide), dn = daNetOf(c.slide)
    if (kr) return Krug(c, kr)
    if (dn) return DaNet(c, dn)
  }
  if (c0.style === 't_plashka') return Plashka(c0)
  if (c0.style === 't_kadr') return Kadr(c0)
  if (c0.style === 't_bumaga') return Bumaga(c0)
  if (c0.style === 't_cvet') return CvetFoto(c0)
  if (c0.style === 't_perevod') return Perevod(c0)
  if (c0.style === 't_podborka') return Podborka(c0)
  return null
}
