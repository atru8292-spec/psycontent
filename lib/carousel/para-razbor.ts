// Что на слайде: пара «совет» и ответ или две колонки с метками. Без зависимостей: берут раскладка, рендер, экран и генератор.
// Колонки хранятся в тексте материала двумя строками через пустую: «Простой: ...» и «Проработанный: ...»
export const METKI_KOLONOK: [string, string][] = [['Простой', 'Проработанный'], ['Как говорю', 'Что чувствую']]
const LEV = METKI_KOLONOK.map(m => m[0]).join('|')
export const PARA_RE = new RegExp(`^\\s*(?:«[^\\n]+»[.,!?…]?|(?:${LEV}):[^\\n]+)\\s*\\n\\s*\\n\\s*\\S`, 'u')
const KAV = /^«[^\n]+»[.,!?…]?$/u

type Chasti = { big: string; small: string }
export function kolonkiOf(s: Chasti): { l: string; r: string; tl: string; tr: string } | null {
  for (const [l, r] of METKI_KOLONOK) {
    const a = s.big.trim(), b = s.small.trim()
    if (a.startsWith(`${l}:`) && b.startsWith(`${r}:`)) return { l, r, tl: a.slice(l.length + 1).trim(), tr: b.slice(r.length + 1).trim() }
  }
  return null
}
export const estPara = (s: Chasti): boolean => !!s.small.trim() && (KAV.test(s.big.trim()) || !!kolonkiOf(s))
export const paraOf = (s: Chasti): { sovet: string; otvet: string } | null => (s.small.trim() && KAV.test(s.big.trim()) ? { sovet: s.big.trim(), otvet: s.small.trim() } : null)
