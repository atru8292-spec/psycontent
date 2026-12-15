// Что на слайде: пара «совет» и ответ или две колонки с метками. Без зависимостей: берут раскладка, рендер, экран и генератор.
// Колонки в тексте материала: строка ситуации, под ней «Простой: ...» и через пустую строку «Проработанный: ...» (ситуации может не быть)
export const METKI_KOLONOK: [string, string][] = [['Простой', 'Проработанный'], ['Как говорю', 'Что чувствую']]
const LEV = METKI_KOLONOK.map(m => m[0]).join('|')
export const PARA_RE = new RegExp(`^\\s*(?:«[^\\n]+»[.,!?…]?|(?:[^\\n]+\\n)?(?:${LEV}):[^\\n]+)\\s*\\n\\s*\\n\\s*\\S`, 'u')
const KAV = /^«[^\n]+»[.,!?…]?$/u

type Chasti = { big: string; small: string }
export function kolonkiOf(s: Chasti): { l: string; r: string; tl: string; tr: string; sit: string } | null {
  for (const [l, r] of METKI_KOLONOK) {
    const q = s.big.trim(), d = q.indexOf('\n'), est = d > 0 && q.slice(d + 1).trim().startsWith(`${l}:`)
    const sit = est ? q.slice(0, d).trim() : '', a = est ? q.slice(d + 1).trim() : q, b = s.small.trim()
    if (a.startsWith(`${l}:`) && b.startsWith(`${r}:`)) return { l, r, tl: a.slice(l.length + 1).trim(), tr: b.slice(r.length + 1).trim(), sit }
  }
  return null
}
export const estPara = (s: Chasti): boolean => !!s.small.trim() && (KAV.test(s.big.trim()) || !!kolonkiOf(s))
export const paraOf = (s: Chasti): { sovet: string; otvet: string } | null => (s.small.trim() && KAV.test(s.big.trim()) ? { sovet: s.big.trim(), otvet: s.small.trim() } : null)
