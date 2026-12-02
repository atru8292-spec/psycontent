/** @jsxRuntime automatic */
/** @jsxImportSource react */
// Сторис «Актуального» 1080x1920 и обложки кругов 1080x1080 (упаковка профиля, 02.12; спецификация designer-psycont).
// Свой холст, движок каруселей не трогаем (там 1080x1440 зашит повсюду): берем у него палитру, шрифтовую пару и
// подгонку текста по TTF (fit.ts), поэтому профиль выглядит одним стилем с каруселями психолога.
// Зоны: сверху 250 и снизу 340 закрывает интерфейс Instagram, по бокам 90; текст только в 900x1330 (y 250..1580).
// Кегли: основной от 44, заголовок 84-120, служебное от 34. Три вида: Редакция (номер и линия), Заметки (чек-лист,
// дата, курсор), Воздух (текст в верхней половине, много воздуха). Satori: у div с несколькими детьми display flex.
import { fitBlock, lineText, measure, type BlockStyle, type Block } from '../carousel/fit'
import { PAIRS, type FontRef } from '../carousel/pairs'
import { resolvePalette, type Palette, type TemplateStyle } from '../carousel/styles'

export const SW = 1080, SH = 1920
export const ZONA = { x: 90, y: 250, w: 900, h: 1330 }
export const COVER = 1080

export type Rol = 'oblozhka' | 'spisok' | 'shagi' | 'fakt' | 'pravila' | 'cena' | 'deystvie' | 'foto' | 'tekst'
export type Story = {
  rol: Rol
  zag?: string        // заголовок
  punkty?: string[]   // список, шаги, правила
  tekst?: string      // абзац
  plashka?: string    // отдельная плашка («Запрос формулировать не нужно»)
  cifra?: string      // крупно: «10-20», «5000 ₽»
  podpis?: string     // под цифрой или под заголовком обложки
}
export type Look = 'redakciya' | 'zametki' | 'vozduh'
export function lookIz(style: TemplateStyle): Look {
  if (style === 't_zametki' || style === 't_perepiska') return 'zametki'
  if (['t_vozduh', 't_citata', 't_zapiska', 't_slovar', 't_premium'].includes(style)) return 'vozduh'
  return 'redakciya'
}

type Args = { story: Story; nomer: number; vsego: number; krug: string; style: TemplateStyle; colors?: Partial<Palette> | null; fontPair?: number; foto?: string | null; imya?: string; data?: string }

const fam = (f: FontRef) => ({ fontFamily: f.family, fontWeight: f.weight as 400 | 600 | 700 })
const st = (f: FontRef, lh: number, paraGap = 0.35, balance = false): BlockStyle => ({ family: f.family, weight: f.weight, upper: f.upper, lh, paraGap, balance })
// подмешать цвет к фону: тихие плашки и линии без новых цветов (только из палитры психолога)
function mix(a: string, b: string, k: number): string {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return '#' + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join('')
}

function Stroki({ b, f, color, align = 'left', upper }: { b: Block; f: FontRef; color: string; align?: 'left' | 'center'; upper?: boolean }) {
  const gap = Math.round(b.size * 0.35)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: ZONA.w, alignItems: align === 'center' ? 'center' : 'flex-start' }}>
      {b.paras.map((p, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', width: ZONA.w, alignItems: align === 'center' ? 'center' : 'flex-start', marginTop: i ? gap : 0 }}>
          {p.map((l, j) => <div key={j} style={{ display: 'flex', ...fam(f), fontSize: b.size, lineHeight: `${Math.round(b.size * (upper ? 1.12 : 1.25))}px`, color, textTransform: upper ? 'uppercase' : 'none', whiteSpace: 'nowrap' }}>{lineText(l)}</div>)}
        </div>
      ))}
    </div>
  )
}

// маркер пункта по виду: номер (Редакция), серый кружок чек-листа (Заметки, первый отмечен), тонкое тире-точка (Воздух)
function Marker({ look, i, pal, size, rol, f }: { look: Look; i: number; pal: Palette; size: number; rol: Rol; f: FontRef }) {
  const d = Math.round(size * 0.72)
  if (look === 'redakciya' || rol === 'shagi') {
    // номер шрифтом пары стиля (ревью 02.12: Onest 700 есть не во всех стилях, номера выходили запасным шрифтом)
    return <div style={{ display: 'flex', width: Math.round(size * 1.5), flexShrink: 0, ...fam(f), fontSize: Math.round(size * 0.9), color: pal.accent, lineHeight: `${Math.round(size * 1.25)}px` }}>{String(i + 1).padStart(2, '0')}</div>
  }
  if (look === 'zametki') {
    const on = rol === 'pravila' || i === 0
    return (
      <div style={{ display: 'flex', width: Math.round(size * 1.4), flexShrink: 0, height: Math.round(size * 1.25), alignItems: 'center' }}>
        <div style={{ display: 'flex', width: d, height: d, borderRadius: d, border: `${Math.max(3, Math.round(size / 14))}px solid ${on ? pal.accent : mix(pal.text, pal.bg, 0.6)}`, background: on ? pal.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {on && <svg width={Math.round(d * 0.6)} height={Math.round(d * 0.6)} viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={pal.bg} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </div>
      </div>
    )
  }
  return <div style={{ display: 'flex', width: Math.round(size * 1.2), flexShrink: 0, height: Math.round(size * 1.25), alignItems: 'center' }}><div style={{ display: 'flex', width: Math.round(size * 0.5), height: 3, background: pal.accent }} /></div>
}

// верх зоны: служебная строка вида
function Shapka({ look, pal, nomer, vsego, krug, small, big, data }: { look: Look; pal: Palette; nomer: number; vsego: number; krug: string; small: FontRef; big: FontRef; data?: string }) {
  const tiho = mix(pal.text, pal.bg, 0.45)
  if (look === 'zametki') {
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...fam(small), fontSize: 36, color: pal.accent }}>
        <div style={{ display: 'flex' }}>{'‹ ' + krug}</div>
        <div style={{ display: 'flex', color: tiho }}>{data || ''}</div>
      </div>
    )
  }
  if (look === 'redakciya') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', ...fam(big), fontSize: 64, color: pal.accent, lineHeight: '64px' }}>{String(nomer).padStart(2, '0')}</div>
          <div style={{ display: 'flex', ...fam(small), fontSize: 34, color: tiho, textTransform: 'uppercase', letterSpacing: 3 }}>{krug}</div>
        </div>
        <div style={{ display: 'flex', height: 4, background: pal.text, marginTop: 18 }} />
      </div>
    )
  }
  return <div style={{ display: 'flex', justifyContent: 'center', ...fam(small), fontSize: 34, color: tiho, letterSpacing: 4, textTransform: 'uppercase' }}>{`${krug} · ${nomer}/${vsego}`}</div>
}

export function renderStory(a: Args) {
  const { pal } = resolvePalette(a.style, a.colors)
  const pair = PAIRS[a.style][a.fontPair || 0] || PAIRS[a.style][0]
  const big = pair.big, small = pair.small
  const look = lookIz(a.style)
  const s = a.story
  const center = look === 'vozduh'
  const align = center ? 'center' : 'left'
  const W = ZONA.w
  // заголовок: 84-120, обложка до 150; капс только до 6 слов (как phrasePolicy каруселей)
  const capsOk = !!big.upper && (s.zag || '').split(/\s+/).length <= 6
  const bigF: FontRef = { ...big, upper: capsOk }
  // крупно (просмотр 02.12: при 44-58 нижняя половина сторис пустела, на телефоне выглядело недоделанным)
  const zagMax = s.rol === 'oblozhka' ? 170 : 150
  const zagSt = st(bigF, capsOk ? 1.12 : 1.2, 0.3, true)
  let zag = s.zag ? fitBlock(s.zag, zagSt, W, s.rol === 'oblozhka' ? 680 : 480, 96, zagMax) : null
  // заголовок уступает место списку, пока список не станет читаемым (просмотр 02.12: шаги с плашкой падали до 48)
  const spisokH = (zh: number) => Math.max(300, ZONA.h - 140 - zh - 120 - (s.plashka ? 320 : 0) - (s.cifra ? 300 : 0))
  const spisokFit = (zh: number) => fitBlock((s.punkty || []).join('\n'), st(small, 1.25, 0.55), W - 130, spisokH(zh), 48, 76)
  if (s.zag && s.punkty?.length) {
    for (let m = zagMax - 10; m >= 96 && spisokFit(zag!.height).size < 56; m -= 10) zag = fitBlock(s.zag, zagSt, W, 480, 96, m)
  }
  const body = (t: string, h: number, max = 80) => fitBlock(t, st(small, 1.3), W, h, 48, max)

  const kids: any[] = []
  if (s.rol === 'oblozhka') {
    kids.push(<div key="z" style={{ display: 'flex', marginTop: look === 'vozduh' ? 260 : 160 }}>{zag && <Stroki b={zag} f={bigF} color={pal.text} align={align} upper={capsOk} />}</div>)
    if (s.podpis) kids.push(<div key="p" style={{ display: 'flex', marginTop: 56 }}><Stroki b={body(s.podpis, 420, 68)} f={small} color={mix(pal.text, pal.bg, 0.25)} align={align} /></div>)
  } else if (s.rol === 'foto') {
    if (a.foto) kids.push(<div key="f" style={{ display: 'flex', marginTop: 40, width: W, height: 860, borderRadius: look === 'redakciya' ? 0 : 36, overflow: 'hidden' }}><img src={a.foto} width={W} height={860} style={{ objectFit: 'cover' }} /></div>)
    // без фото первая сторис «Обо мне» набрана как обложка: имя крупно (просмотр 02.12: одна буква выглядела бедно)
    const imyaB = !a.foto && s.zag ? fitBlock(s.zag, zagSt, W, 680, 96, 190) : zag
    if (imyaB) kids.push(<div key="z" style={{ display: 'flex', marginTop: a.foto ? 48 : 260 }}><Stroki b={imyaB} f={bigF} color={pal.text} align={align} upper={capsOk} /></div>)
    if (s.podpis) kids.push(<div key="p" style={{ display: 'flex', marginTop: 20 }}><Stroki b={body(s.podpis, 200)} f={small} color={mix(pal.text, pal.bg, 0.3)} align={align} /></div>)
  } else {
    if (zag) kids.push(<div key="z" style={{ display: 'flex', marginTop: look === 'vozduh' ? 140 : 72 }}><Stroki b={zag} f={bigF} color={pal.text} align={align} upper={capsOk} /></div>)
    const ost = ZONA.h - 140 - (zag?.height || 0) - 120
    if (s.cifra) {
      // цифра в одну строку по ширине зоны (просмотр 02.12: «4 000 ₽» переносил рубль на новую строку)
      const cSize = Math.min(280, Math.floor(W / Math.max(0.01, measure(s.cifra, { family: big.family, weight: big.weight }, 1))))
      kids.push(<div key="c" style={{ display: 'flex', width: W, marginTop: 56, ...fam(big), fontSize: cSize, color: pal.accent, lineHeight: '1', whiteSpace: 'nowrap', justifyContent: center ? 'center' : 'flex-start' }}>{s.cifra}</div>)
      if (s.podpis) kids.push(<div key="cp" style={{ display: 'flex', marginTop: 28 }}><Stroki b={body(s.podpis, 260)} f={small} color={pal.text} align={align} /></div>)
    }
    if (s.punkty?.length) {
      // один кегль на весь список: подгоняем все пункты вместе, потом рисуем каждый со своим маркером
      const vse = spisokFit(zag?.height || 0)
      kids.push(
        <div key="l" style={{ display: 'flex', flexDirection: 'column', marginTop: 56 }}>
          {vse.paras.map((p, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'row', marginTop: i ? Math.round(vse.size * 0.55) : 0 }}>
              <Marker look={look} i={i} pal={pal} size={vse.size} rol={s.rol} f={big} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {p.map((l, j) => <div key={j} style={{ display: 'flex', ...fam(small), fontSize: vse.size, lineHeight: `${Math.round(vse.size * 1.25)}px`, color: pal.text, whiteSpace: 'nowrap' }}>{lineText(l)}</div>)}
              </div>
            </div>
          ))}
        </div>,
      )
    }
    if (s.tekst) kids.push(<div key="t" style={{ display: 'flex', marginTop: 48 }}><Stroki b={body(s.tekst, Math.max(300, ost - (s.plashka ? 260 : 0)))} f={small} color={pal.text} align={align} /></div>)
    if (s.plashka) {
      const pb = fitBlock(s.plashka, st(small, 1.25), W - 96, 260, 48, 60)
      kids.push(
        <div key="pl" style={{ display: 'flex', marginTop: 56, padding: '36px 48px', borderRadius: 28, background: mix(pal.accent, pal.bg, 0.86), border: `3px solid ${mix(pal.accent, pal.bg, 0.5)}`, justifyContent: center ? 'center' : 'flex-start' }}>
          <Stroki b={pb} f={small} color={pal.text} align={align} />
        </div>,
      )
    }
  }
  // курсор Заметок в конце последней сторис
  const kursor = look === 'zametki' && a.nomer === a.vsego

  return (
    <div style={{ display: 'flex', width: SW, height: SH, background: pal.bg, position: 'relative' }}>
      {look === 'redakciya' && <div style={{ display: 'flex', position: 'absolute', left: 0, top: 0, width: 24, height: SH, background: pal.accent }} />}
      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: ZONA.x, top: ZONA.y, width: ZONA.w, height: ZONA.h }}>
        <Shapka look={look} pal={pal} nomer={a.nomer} vsego={a.vsego} krug={a.krug} small={small} big={big} data={a.data} />
        {kids}
        {kursor && <div style={{ display: 'flex', width: 8, height: 64, background: '#E2B100', marginTop: 24, borderRadius: 4 }} />}
      </div>
    </div>
  )
}

// ---------- обложки кругов: только рисунок линией 52 px в круге диаметром 600, без слова (дизайнер 02.12) ----------
export type Ikona = 'terapiya' | 'obomne' | 'cena' | 'zapis' | 'vstrecha'
export const IKONY: { kod: Ikona; imya: string }[] = [
  { kod: 'terapiya', imya: 'Терапия' }, { kod: 'obomne', imya: 'Обо мне' }, { kod: 'cena', imya: 'Цена' }, { kod: 'zapis', imya: 'Запись' }, { kod: 'vstrecha', imya: 'Встреча' },
]
// рисунки в поле 600x600, крупно в круге 600 (просмотр 02.12: два кресла читались как «Ш», рисунки были мелкие)
const PUTI: Record<Exclude<Ikona, 'obomne'>, string[]> = {
  // кресло: спинка, подлокотники, сиденье, ножки
  terapiya: ['M170 300 v-110 a70 70 0 0 1 70 -70 h120 a70 70 0 0 1 70 70 v110', 'M110 300 a40 40 0 0 1 80 0 v80 h220 v-80 a40 40 0 0 1 80 0 v130 a30 30 0 0 1 -30 30 h-320 a30 30 0 0 1 -30 -30 z', 'M170 460 v50 M430 460 v50'],
  // бирка на нитке
  cena: ['M200 150 h170 l130 150 l-130 150 h-170 a30 30 0 0 1 -30 -30 v-240 a30 30 0 0 1 30 -30 z', 'M380 300 m-22 0 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0', 'M402 300 C 460 300, 500 260, 520 200'],
  // листок календаря с галочкой
  zapis: ['M150 160 h300 a40 40 0 0 1 40 40 v260 a40 40 0 0 1 -40 40 h-300 a40 40 0 0 1 -40 -40 v-260 a40 40 0 0 1 40 -40 z', 'M110 260 h380', 'M220 110 v90 M380 110 v90', 'M210 380 l60 60 l120 -120'],
  // два облачка разговора: первая встреча
  vstrecha: ['M110 150 h230 a40 40 0 0 1 40 40 v120 a40 40 0 0 1 -40 40 h-150 l-70 60 v-60 h-10 a40 40 0 0 1 -40 -40 v-120 a40 40 0 0 1 40 -40 z', 'M430 270 h30 a40 40 0 0 1 40 40 v110 a40 40 0 0 1 -40 40 h-10 v60 l-70 -60 h-110 a40 40 0 0 1 -40 -40 v-30'],
}
export function renderCover(a: { ikona: Ikona; style: TemplateStyle; colors?: Partial<Palette> | null; bukva?: string; fontPair?: number }) {
  const { pal } = resolvePalette(a.style, a.colors)
  const pair = PAIRS[a.style][a.fontPair || 0] || PAIRS[a.style][0]
  // фон обложки акцентом, рисунок фоном палитры
  const fon = pal.accent, linia = pal.bg
  return (
    <div style={{ display: 'flex', width: COVER, height: COVER, background: fon, alignItems: 'center', justifyContent: 'center' }}>
      {a.ikona === 'obomne'
        ? <div style={{ display: 'flex', ...fam(pair.big), fontSize: 460, color: linia, lineHeight: '1' }}>{(a.bukva || 'Я').slice(0, 1).toUpperCase()}</div>
        : (
          <svg width={600} height={600} viewBox="0 0 600 600">
            {PUTI[a.ikona].map((d, i) => <path key={i} d={d} fill="none" stroke={linia} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />)}
          </svg>
        )}
    </div>
  )
}

// Не влезает ли сторис в безопасную зону при минимальных кеглях (те же расчеты, что у renderStory): экран показывает
// «Сторис длинновата, сократи» (ревью 02.12: overflow от подгонки раньше никто не смотрел)
export function neVlezaet(story: Story, style: TemplateStyle, fontPair = 0): boolean {
  const pair = PAIRS[style][fontPair] || PAIRS[style][0]
  const small = pair.small, s = story
  const capsOk = !!pair.big.upper && (s.zag || '').split(/\s+/).length <= 6
  const zag = s.zag ? fitBlock(s.zag, st({ ...pair.big, upper: capsOk }, capsOk ? 1.12 : 1.2, 0.3, true), ZONA.w, s.rol === 'oblozhka' ? 680 : 480, 96, 96) : null
  if (zag?.overflow) return true
  const ost = ZONA.h - 140 - (zag?.height || 0) - 120
  if (s.punkty?.length && fitBlock(s.punkty.join('\n'), st(small, 1.25, 0.55), ZONA.w - 130, Math.max(300, ost - (s.plashka ? 320 : 0) - (s.cifra ? 300 : 0)), 48, 48).overflow) return true
  if (s.tekst && fitBlock(s.tekst, st(small, 1.3), ZONA.w, Math.max(300, ost - (s.plashka ? 260 : 0)), 48, 48).overflow) return true
  if (s.podpis && fitBlock(s.podpis, st(small, 1.3), ZONA.w, 420, 48, 48).overflow) return true
  if (s.plashka && fitBlock(s.plashka, st(small, 1.25), ZONA.w - 96, 260, 48, 48).overflow) return true
  return false
}
