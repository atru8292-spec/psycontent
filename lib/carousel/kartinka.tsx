/** @jsxRuntime automatic */
// Стиль «С картинкой» (15.12, по образцам Арины: карусель «совет, кадр, ответ» и английские «A2 / C1»). Сам понимает, что на слайде:
// пара «совет» и ответ (фраза, картинка, ответ), две колонки («Простой: ...» и «Проработанный: ...») или обычный текст.
// Порядок чтения один: сверху вниз, ответ не мельче совета, одна спокойная палитра на всю карусель. На месте картинки наш
// человечек, психолог может поставить свою (slide.pic). Геометрия тут целиком своя: spec.ts нужен только для диалога и пометки «длинноват».
import type { ReactElement } from 'react'
import { fitBlock, greedy, lineText, paragraphs, measure, type Block } from './fit'
import { contrast, mix, type Palette } from './styles'
import { poseFor, geroyUrl, type Geroy, type Pose } from './dialog'
import { kolonkiOf, paraOf } from './para-razbor'
import type { SlideLayout } from './layout'

const W = 1080, H = 1440, X = 70, CW = W - X * 2
export type Kartinki = { l?: string | null; r?: string | null }
export type KartinkaCtx = {
  slide: SlideLayout; total: number; pal: Palette; handle: string; name: string; about?: string; avatar: string | null
  variant?: number; all?: SlideLayout[]; kartinki?: Kartinki | null
}

const st = (weight: number, lh = 1.14) => ({ family: 'Onest', weight, lh, paraGap: 0.35 })
const tx = (t: string, weight: number, w: number, h: number, min: number, max: number) => fitBlock(t, st(weight), w, h, min, max)
// В узкой карточке склейка коротких слов («он так не смеется» одной строкой) держала текст мелким: там переносим по словам
function uzkiy(t: string, w: number, h: number, min: number, max: number): Block {
  const f = st(700)
  for (let size = max; ; size -= 2) {
    const ws = paragraphs(t).map(p => p.split(/\s+/))
    // «я», «в», «не» в конце строки уводим на следующую, если там есть место
    const paras = ws.map(x => greedy(x, f, size, w)).map(ls => { for (let i = 0; i < ls.length - 1; i++) { const z = ls[i][ls[i].length - 1]; if (ls[i].length > 1 && /^[а-яё]{1,2}$/iu.test(z) && measure([z, ...ls[i + 1]].join(' '), f, size) <= w) { ls[i].pop(); ls[i + 1].unshift(z) } } return ls }), lines = paras.reduce((n, p) => n + p.length, 0)
    const height = lines * size * f.lh + Math.max(0, paras.length - 1) * Math.round(size * f.paraGap)
    const vlezlo = height <= h && ws.flat().every(x => measure(x, f, size) <= w)
    if (vlezlo || size <= min) return { paras, size, height, width: w, lines, longWord: false }
  }
}
function Tekst({ b, x, y, color, weight, lh = 1.14, accent }: { b: Block; x: number; y: number; color: string; weight: number; lh?: number; accent?: string }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, display: 'flex', flexDirection: 'column', fontFamily: 'Onest', fontWeight: weight as 400 | 700, fontSize: b.size, lineHeight: lh, color }}>
      {b.paras.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', marginTop: i ? Math.round(b.size * 0.35) : 0, color: accent && i === 0 ? accent : color }}>
          {p.map((l, k) => <div key={k} style={{ display: 'flex', whiteSpace: 'pre' }}>{lineText(l)}</div>)}
        </div>
      ))}
    </div>
  )
}

// Герой один на всю карусель: женщины по компоновке, мужчина, если о себе в ответах в мужском роде
const ZHEN: Geroy[] = ['dlinnye', 'kare', 'kudri']
const GL_Z = /(?<![а-яё])[а-яё]{2,}(?:ла|лась)(?![а-яё])/giu, GL_M = /(?<![а-яё])(?:[а-яё]{2,}(?:[аеиоуыя]л|лся)|лег|смог|сел|пошел|нашел)(?![а-яё])/giu
export function geroyOf(all: SlideLayout[], variant: number): Geroy {
  const t = all.map(s => paraOf(s)?.otvet || '').join(' ')
  const z = (t.match(GL_Z) || []).length, m = (t.match(GL_M) || []).length
  return m > z && m > 1 ? 'paren' : ZHEN[variant % 3]
}
const KRUG: Pose[] = ['razvodit_rukami', 'dumaet', 'grustit', 'somnevaetsya', 'trevozhitsya']
// поза по словам ответа; две одинаковые подряд не ставим, улыбку рядом с болью тоже
function pozy(all: SlideLayout[]): Pose[] {
  const out: Pose[] = []
  all.forEach((s, i) => {
    const t = paraOf(s)?.otvet || `${s.big} ${s.small}`
    let p = /страниц|переписк|телефон|сообщени|написал|мем(?![а-яё])|чат/iu.test(t) ? 'chitaet' as Pose : poseFor(t, 'a', true, i)
    if (p === 'ulybaetsya' || p === 'sidit' || p === 'obyasnyaet' || p === out[i - 1]) p = KRUG.find((k, j) => j >= i % KRUG.length && k !== out[i - 1]) || 'dumaet'
    out.push(p)
  })
  return out
}

// Поле с картинкой: своя картинка на все поле или человечек, срезанный нижним краем
function Pole({ x, y, w, h, bg, src, figs, ink }: { x: number; y: number; w: number; h: number; bg: string; src?: string | null; figs: { g: Geroy; p: Pose; flip?: boolean }[]; ink: string }) {
  const n = figs.length
  const fh = Math.min(h * 1.12, (w / n) * (n > 1 ? 1.5 : 1.25)), fw = fh * 1170 / 1280
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 32, overflow: 'hidden', display: 'flex', background: bg }}>
      {src
        ? <img src={src} width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, objectFit: 'cover' }} />
        : figs.map((f, i) => {
          // центр человека в рисунке на 585 из 1170: ставим его на середину своей доли поля
          const cx = (w / n) * (i + 0.5)
          const top = Math.max(h * 0.05, h - fh * 0.96)
          return <img key={i} src={geroyUrl(f.g, f.p, ink, '#FFFFFF', f.flip)} width={fw} height={fh} style={{ position: 'absolute', left: cx - fw * (f.flip ? 0.5 : 0.5), top, width: fw, height: fh }} />
        })}
    </div>
  )
}

const naCvete = (bg: string, ink: string) => (contrast('#FFFFFF', bg) >= 4.5 ? '#FFFFFF' : contrast(ink, bg) >= 4.5 ? ink : '#111111')
const tiho = (p: Palette) => { for (const k of [0.35, 0.25, 0.15, 0]) { const c = mix(p.text, p.bg, k); if (contrast(c, p.bg) >= 4.5) return c } return p.text }

function Ramka({ c, children }: { c: KartinkaCtx; children: ReactElement[] }) {
  const t = tiho(c.pal)
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: c.pal.bg, fontFamily: 'Onest' }}>
      <div style={{ position: 'absolute', left: X, right: X, top: 58, display: 'flex', justifyContent: 'space-between', fontSize: 34, color: t }}>
        <span>{c.handle ? `@${c.handle}` : c.name || ''}</span>
        <span>{`${c.slide.n}/${c.total}`}</span>
      </div>
      {children}
    </div>
  )
}

const VERH = 136, NIZ = H - 76

function ParaSlide(c: KartinkaCtx, sovet: string, otvet: string): ReactElement {
  const ink = c.pal.text, pole = mix(c.pal.bg, c.pal.accent, 0.24), k = c.kartinki
  const all = c.all?.length ? c.all : [c.slide]
  const i = Math.max(0, all.findIndex(s => s.n === c.slide.n))
  const g = geroyOf(all, c.variant || 0), p = pozy(all)[i] || 'dumaet'
  let o = tx(otvet, 700, CW, 420, 54, 86)
  const s = tx(sovet, 700, CW, 190, 48, Math.min(72, o.size))
  if (o.size < s.size) o = tx(otvet, 700, CW, 480, 48, s.size)
  const yo = NIZ - o.height, yp = VERH + s.height + 34
  const hp = yo - 46 - yp
  // каждый третий слайд вдвоем: тот, кто советует, и герой. Так карусель не стоит на одной картинке
  const sovetchik: Geroy = /мам|матер|бабуш/iu.test(sovet) || c.slide.n % 2 ? 'mama' : g === 'kare' ? 'kudri' : 'kare'
  const figs = c.slide.n % 3 === 0 ? [{ g: sovetchik, p: 'obyasnyaet' as Pose }, { g, p, flip: true }] : [{ g, p }]
  return Ramka({ c, children: [
    <Tekst key="s" b={s} x={X} y={VERH} color={tiho(c.pal)} weight={700} />,
    // ответ очень длинный: места под картинку нет, показываем один текст, он важнее
    hp >= 260 ? <Pole key="p" x={X} y={yp} w={CW} h={hp} bg={pole} src={k?.l} figs={figs} ink={ink} /> : <div key="p" style={{ display: 'flex' }} />,
    <Tekst key="o" b={o} x={X} y={hp >= 260 ? yo : yp + 20} color={ink} weight={700} />,
  ] })
}

function KolonkiSlide(c: KartinkaCtx, k: NonNullable<ReturnType<typeof kolonkiOf>>): ReactElement {
  const ink = c.pal.text, pole = mix(c.pal.bg, c.pal.accent, 0.24), w = (CW - 30) / 2, pad = 34
  const g = ZHEN[(c.variant || 0) % 3]
  const zl = tx(k.l, 700, w, 80, 34, 64), zr = tx(k.r, 700, w, 80, 34, 64), zs = Math.min(zl.size, zr.size)
  const yz = VERH, yp = yz + zs * 1.14 + 26, hk = 520, yk = NIZ - hk, hp = yk - 30 - yp
  const chuvstvo = /чувств/iu.test(k.r)
  const n = c.slide.n
  const pl: Pose = chuvstvo ? (['zlitsya', 'razvodit_rukami', 'zlitsya', 'somnevaetsya'] as const)[n % 4] : (['trevozhitsya', 'somnevaetsya', 'razvodit_rukami', 'grustit'] as const)[n % 4]
  const pr: Pose = chuvstvo ? (['grustit', 'dumaet'] as const)[n % 2] : (['sidit', 'ulybaetsya', 'dumaet'] as const)[n % 3]
  const karta = (x: number, t: string, bg: string, col: string, key: string) => {
    const b = uzkiy(t, w - pad * 2, hk - pad * 2, 34, t.length < 30 ? 84 : 62)
    return (
      <div key={key} style={{ position: 'absolute', left: x, top: yk, width: w, height: hk, borderRadius: 32, background: bg, display: 'flex' }}>
        <Tekst b={b} x={pad} y={Math.max(pad, (hk - b.height) / 2)} color={col} weight={700} />
      </div>
    )
  }
  const svetl = mix(c.pal.bg, '#FFFFFF', 0.85)
  const z = (t: string, x: number, key: string) => <Tekst key={key} b={tx(t, 700, w, 80, Math.min(34, zs), zs)} x={x} y={yz} color={ink} weight={700} />
  return Ramka({ c, children: [
    z(k.l, X, 'zl'), z(k.r, X + w + 30, 'zr'),
    <Pole key="pl" x={X} y={yp} w={w} h={hp} bg={pole} src={c.kartinki?.l} figs={[{ g, p: pl }]} ink={ink} />,
    <Pole key="pr" x={X + w + 30} y={yp} w={w} h={hp} bg={pole} src={c.kartinki?.r} figs={[{ g, p: pr }]} ink={ink} />,
    karta(X, k.tl, svetl, naCvete(svetl, ink), 'kl'),
    karta(X + w + 30, k.tr, c.pal.accent, naCvete(c.pal.accent, ink), 'kr'),
  ] })
}

function TekstSlide(c: KartinkaCtx): ReactElement {
  const ink = c.pal.text, pole = mix(c.pal.bg, c.pal.accent, 0.24)
  const all = c.all?.length ? c.all : [c.slide], i = Math.max(0, all.findIndex(s => s.n === c.slide.n))
  const cover = c.slide.n === 1
  const big = c.slide.big || (cover ? c.slide.small : ''), small = c.slide.big ? c.slide.small : cover ? '' : c.slide.small
  const b = tx(big, 700, CW, cover ? 460 : 300, 52, cover ? 112 : 76)
  // длинный текст без картинки, короткий с картинкой внизу
  const m = small ? tx(small, 400, CW, NIZ - VERH - b.height - 40, 38, cover ? 60 : 54) : null
  const ym = VERH + b.height + (big && small ? 40 : 0), niz = ym + (m?.height || 0)
  const hp = NIZ - niz - 44
  return Ramka({ c, children: [
    <Tekst key="b" b={b} x={X} y={VERH} color={ink} weight={700} />,
    m ? <Tekst key="m" b={m} x={X} y={ym} color={ink} weight={400} /> : <div key="m" style={{ display: 'flex' }} />,
    hp >= 300 || c.kartinki?.l
      ? <Pole key="p" x={X} y={niz + 44} w={CW} h={Math.max(200, hp)} bg={pole} src={c.kartinki?.l} figs={[{ g: geroyOf(all, c.variant || 0), p: pozy(all)[i] || 'dumaet' }]} ink={ink} />
      : <div key="p" style={{ display: 'flex' }} />,
  ] })
}

function FinalKartinka(c: KartinkaCtx): ReactElement {
  const ink = c.pal.text, pole = mix(c.pal.bg, c.pal.accent, 0.24), t = tiho(c.pal)
  const fraza = [c.slide.big, c.slide.small].filter(Boolean).join(' ').trim()
  const about = (c.about || '').trim()
  const f = tx(fraza, 700, CW, 440, 46, 88)
  const vizitka = 56 + (about ? 50 : 0) + (c.handle ? 50 : 0)
  const yv = NIZ - vizitka, yf = yv - 46 - f.height, hp = yf - 46 - 70
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: c.pal.bg, fontFamily: 'Onest' }}>
      <Pole x={X} y={70} w={CW} h={Math.max(260, hp)} bg={pole} src={c.kartinki?.l || c.avatar} figs={[{ g: 'psy', p: 'sidit' }]} ink={ink} />
      <Tekst b={f} x={X} y={yf} color={ink} weight={700} />
      <div style={{ position: 'absolute', left: X, top: yv, width: CW, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: 46, lineHeight: 1.2, fontWeight: 700, color: ink }}>{c.name || (c.handle ? `@${c.handle}` : '')}</div>
        {about ? <div style={{ display: 'flex', fontSize: about.length > 48 ? 32 : 38, lineHeight: 1.3, color: t }}>{about}</div> : null}
        {c.handle && c.name ? <div style={{ display: 'flex', fontSize: 38, lineHeight: 1.3, color: t }}>{`@${c.handle}`}</div> : null}
      </div>
    </div>
  )
}

export function Kartinka(c: KartinkaCtx): ReactElement {
  if (c.slide.n === c.total && c.total > 1) return FinalKartinka(c)
  const k = kolonkiOf(c.slide)
  if (k) return KolonkiSlide(c, k)
  const p = paraOf(c.slide)
  return p ? ParaSlide(c, p.sovet, p.otvet) : TekstSlide(c)
}
