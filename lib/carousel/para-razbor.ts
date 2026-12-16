// Что на слайде: пара «совет» и ответ или две колонки с метками. Без зависимостей: берут раскладка, рендер, экран и генератор.
// Колонки в тексте материала: строка ситуации, под ней «Простой: ...» и через пустую строку «Проработанный: ...» (ситуации может не быть)
export const METKI_KOLONOK: [string, string][] = [['Простой', 'Проработанный'], ['Как говорю', 'Что чувствую']]
const LEV = METKI_KOLONOK.map(m => m[0]).join('|')
// «Это усталость: ...» и «И это тоже усталость: ...» (16.12): метки живые, у каждого слайда свое слово
const ETO = /^(Это [^:\n]{2,40}):\s*(\S[^\n]*)$/u, I_ETO = /^(И это тоже [^:\n]{2,40}):\s*(\S[^\n]*)$/u
export const tozheOf = (s: Chasti): { l: string; r: string; tl: string; tr: string } | null => {
  const a = s.big.trim().match(ETO), b = s.small.trim().match(I_ETO)
  return a && b ? { l: a[1], r: b[1], tl: a[2].trim(), tr: b[2].trim() } : null
}
export const PARA_RE = new RegExp(`^\\s*(?:«[^\\n]+»[.,!?…]?|(?:[^\\n]+\\n)?(?:${LEV}|Это [^:\\n]{2,40}):[^\\n]+)\\s*\\n\\s*\\n\\s*\\S`, 'u')
type Chasti = { big: string; small: string }
const KAV = /^«[^\n]+»[.,!?…]?$/u

export function kolonkiOf(s: Chasti): { l: string; r: string; tl: string; tr: string; sit: string } | null {
  for (const [l, r] of METKI_KOLONOK) {
    const q = s.big.trim(), d = q.indexOf('\n'), est = d > 0 && q.slice(d + 1).trim().startsWith(`${l}:`)
    const sit = est ? q.slice(0, d).trim() : '', a = est ? q.slice(d + 1).trim() : q, b = s.small.trim()
    if (a.startsWith(`${l}:`) && b.startsWith(`${r}:`)) return { l, r, tl: a.slice(l.length + 1).trim(), tr: b.slice(r.length + 1).trim(), sit }
  }
  return null
}
export const estPara = (s: Chasti): boolean => !!s.small.trim() && (KAV.test(s.big.trim()) || !!kolonkiOf(s) || !!tozheOf(s))
export const paraOf = (s: Chasti): { sovet: string; otvet: string } | null => (s.small.trim() && KAV.test(s.big.trim()) ? { sovet: s.big.trim(), otvet: s.small.trim() } : null)
